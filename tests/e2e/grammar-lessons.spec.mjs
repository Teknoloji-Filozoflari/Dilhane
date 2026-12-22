import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

async function saved(request) {
  return (await (await request.get("/api/notebook")).json()).data;
}
async function openLessons(page) {
  await page.goto("/");
  await page.getByRole("tab", { name: /03.*Gramer/ }).click();
  await page
    .getByRole("button", { name: "Gramer başlığı: Konu anlatımları" })
    .click();
}
const lesson = (page, title) =>
  page.getByRole("button", { name: `Konu anlatımı: ${title}`, exact: true });

test.beforeEach(async ({ request }) => {
  const { revision } = await (await request.get("/api/notebook")).json();
  expect(
    (
      await request.put("/api/notebook", {
        data: { data: notebookFixture(), revision },
      })
    ).ok(),
  ).toBeTruthy();
});

test("the five lessons are listed and open one at a time, read only", async ({
  page,
  request,
}) => {
  await openLessons(page);
  await expect(
    page.getByRole("heading", { name: "Konu anlatımları", exact: true }),
  ).toBeVisible();
  const titles = [
    "Koşul cümleleri (Conditionals)",
    "Edilgen çatı (Passive voice)",
    "Dolaylı anlatım (Reported speech)",
    "Edatlar (Prepositions)",
    "Tanımlıklar (a / an / the / tanımlık yok)",
  ];
  for (const title of titles) await expect(lesson(page, title)).toBeVisible();

  await lesson(page, titles[0]).click();
  await expect(page.getByText("If + Past Simple, would + V1")).toBeVisible();
  await expect(
    page.getByText("If I had more time, I would learn Spanish.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Daha fazla zamanım olsaydı İspanyolca öğrenirdim.", {
      exact: true,
    }),
  ).toBeVisible();
  // A wrong sentence is marked as wrong, next to the right one.
  await expect(
    page.getByLabel("Yanlış: If it will rain, we will stay at home."),
  ).toBeVisible();
  await expect(
    page.getByLabel("Doğru: If it rains, we will stay at home."),
  ).toBeVisible();

  // Opening another lesson closes the first one.
  await lesson(page, titles[1]).click();
  await expect(page.getByText("If + Past Simple, would + V1")).toHaveCount(0);
  await expect(page.getByText("am / is / are + V3")).toBeVisible();

  // Reading changes nothing: no note, no edit or delete on lesson text.
  await expect(page.getByRole("button", { name: "Düzenle" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sil" })).toHaveCount(0);
  expect((await saved(request)).grammar).toEqual([]);
});

test("a lesson summary becomes an ordinary note that can be edited", async ({
  page,
  request,
}) => {
  await openLessons(page);
  await lesson(page, "Edatlar (Prepositions)").click();
  await expect(
    page.getByText("interested in — -e ilgi duymak", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Notuma ekle", exact: true }).click();

  // The note editor opens with the summary filled in; closing it saves nothing.
  const title = page.getByLabel("Not başlığı *");
  await expect(title).toHaveValue("Edatlar (Prepositions)");
  await expect(page.getByLabel("Notların *")).toHaveValue(
    /^ZAMAN: at \(saat\/an: at 5, at night\)/,
  );
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  expect((await saved(request)).grammar).toEqual([]);

  await page.getByRole("button", { name: "Notuma ekle", exact: true }).click();
  await page
    .getByLabel("Notların *")
    .fill("Benim notum: for = süre, since = başlangıç.");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();

  await expect.poll(async () => (await saved(request)).grammar.length).toBe(1);
  const note = (await saved(request)).grammar[0];
  expect(note).toMatchObject({
    title: "Edatlar (Prepositions)",
    body: "Benim notum: for = süre, since = başlangıç.",
  });
  expect(note.tense).toBeUndefined();
  expect(note.modality).toBeUndefined();
  expect(note.topicId).toBeUndefined();

  // The reader stays where they were, told that it was saved ...
  await expect(page.getByText("Kaydedildi.", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Konu anlatımları", exact: true }),
  ).toBeVisible();
  // ... and it is an ordinary personal note with the others now.
  await page
    .getByRole("button", { name: "Gramer başlığı: Genel konular" })
    .click();
  await expect(
    page.getByText("Benim notum: for = süre, since = başlangıç.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Düzenle", exact: true }),
  ).toBeVisible();

  // The lesson text itself is unchanged.
  await page
    .getByRole("button", { name: "Gramer başlığı: Konu anlatımları" })
    .click();
  await lesson(page, "Edatlar (Prepositions)").click();
  await expect(
    page.getByText("interested in — -e ilgi duymak", { exact: true }),
  ).toBeVisible();
  expect((await saved(request)).grammar).toHaveLength(1);
});

test("the lessons can also be reached from the grammar menu", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("tab", { name: /03.*Gramer/ }).click();
  await page.getByRole("button", { name: /English Tense/ }).click();
  const entry = page.getByRole("button", {
    name: "Gramer alt başlık: Konu anlatımları",
    exact: true,
  });
  await expect(entry).toBeVisible();
  await entry.click();
  await expect(
    page.getByRole("heading", { name: "Konu anlatımları", exact: true }),
  ).toBeVisible();
});

test("every lesson fits a narrow screen without clipped text or buttons", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openLessons(page);
  const titles = [
    "Koşul cümleleri (Conditionals)",
    "Edilgen çatı (Passive voice)",
    "Dolaylı anlatım (Reported speech)",
    "Edatlar (Prepositions)",
    "Tanımlıklar (a / an / the / tanımlık yok)",
  ];
  for (const title of titles) {
    await lesson(page, title).click();
    await expect(
      page.getByRole("button", { name: "Notuma ekle", exact: true }),
    ).toBeVisible();
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll("*")]
        .filter((node) => {
          if (node.closest('[aria-hidden="true"]')) return false;
          const box = node.getBoundingClientRect();
          return (
            box.width &&
            box.height &&
            (box.left < -1 || box.right > innerWidth + 1)
          );
        })
        .map((node) => (node.textContent || "").slice(0, 60)),
    );
    expect(clipped, title).toEqual([]);
  }
});
