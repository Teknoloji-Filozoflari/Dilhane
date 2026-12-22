import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

const card = (id, word, meaning, extra = {}) => ({
  id,
  word,
  meaning,
  type: "verb",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  level: "A1",
  ...extra,
});

test("a word family is confirmed, shown as a tree and drawn in the graph", async ({
  page,
  request,
}, info) => {
  const data = notebookFixture();
  data.words = [
    card("w1", "place", "yerleştirmek"),
    card("w2", "replace", "yerine koymak"),
    card("w3", "displace", "yerinden etmek"),
    card("w4", "recent", "yakın zamanda olan", { type: "adjective" }),
    card("w5", "cent", "sent", { type: "noun" }),
  ];
  const { revision } = await (await request.get("/api/notebook")).json();
  await request.put("/api/notebook", { data: { data, revision } });
  await page.route("**/api/words/lookup", (route) =>
    route.fulfill({
      json: {
        word: "misplace",
        meaning: "yanlış yere koymak",
        definition: "",
        type: "verb",
        synonyms: "",
        antonyms: "",
        example: "",
        translation: "",
        level: "",
        levelSource: "",
        sources: "",
        warnings: [],
      },
    }),
  );
  const word = async (name) =>
    (await (await request.get("/api/notebook")).json()).data.words.find(
      (w) => w.word === name,
    );
  if (info.project.name.startsWith("mobile"))
    await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  const open = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const close = () =>
    page.getByRole("button", { name: "Kelime kartını kapat" }).click();

  // A chance match is never asked about.
  await open("recent");
  await expect(page.getByText("yakın zamanda olan").last()).toBeVisible();
  await expect(page.getByText(/ailesinden mi\?/)).toHaveCount(0);
  await close();

  await open("place");
  await expect(page.getByText(/ailesinden mi\?/)).toHaveCount(2);
  await page
    .getByRole("button", { name: "Aileye ekle: replace, place" })
    .click();
  await page.getByRole("button", { name: "İlgisiz: displace, place" }).click();
  await expect(page.getByText(/ailesinden mi\?/)).toHaveCount(0);
  await expect.poll(async () => (await word("replace")).rootWord).toBe("place");
  await expect
    .poll(async () => (await word("displace")).notRoots)
    .toEqual(["place"]);

  // A member without a card becomes one, filled in by the dictionary.
  await page.getByRole("button", { name: "Ekle: misplace" }).click();
  await expect(
    page.getByRole("button", { name: "Kartı aç: misplace" }),
  ).toBeVisible();
  await expect(page.getByText("yanlış yere koymak")).toBeVisible();

  await page.getByRole("button", { name: "Kartı aç: replace" }).click();
  await expect(page.getByText("Nasıl oluşmuş?")).toBeVisible();
  await expect(page.getByText(/geri, yeniden/)).toBeVisible();
  await expect(page.getByText("bu kart")).toBeVisible();
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fits).toBe(true);
  await close();

  await page.getByRole("tab", { name: "Bağlantı grafiği" }).click();
  await expect(page.locator('[data-node="n:replacement"]')).toBeVisible();
  await page.getByLabel("Grafikte ara").fill("replacement");
  await page.getByRole("button", { name: /^replacement, kartı yok/ }).click();
  await page
    .getByRole("button", { name: "Kelimelerime ekle", exact: true })
    .click();
  await expect(page.locator('[data-node="n:replacement"]')).toHaveCount(0);
  await expect
    .poll(async () => (await word("replacement"))?.rootWord)
    .toBe("replace");

  // Leaving the family brings the question back.
  await page.getByRole("tab", { name: "Kelimelerim", exact: true }).click();
  await open("replace");
  await page.getByRole("button", { name: /ailesinden çıkar/ }).click();
  await expect(
    page.getByRole("button", { name: "Aileye ekle: replace, place" }),
  ).toBeVisible();
});
