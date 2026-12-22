import { test, expect } from "@playwright/test";
import { notebookFixture, storyAction } from "./fixture.mjs";

async function notebook(request) {
  return (await (await request.get("/api/notebook")).json()).data;
}

test.beforeEach(async ({ page, request }) => {
  const { revision } = await (await request.get("/api/notebook")).json();
  const data = notebookFixture();
  data.words = [];
  await request.put("/api/notebook", { data: { data, revision } });
  // The dictionary is not part of this check; answer lookups locally.
  await page.route("**/api/words/lookup", (route) =>
    route.fulfill({ status: 503, json: { error: "Sözlük kapalı." } }),
  );
  await page.goto("/");
  await page.getByRole("tab", { name: /01.*Hikâyeler/ }).click();
  await page
    .getByRole("button", { name: "A quiet morning", exact: true })
    .click();
});

test("quick save adds a story word with its sentence in one click", async ({
  page,
  request,
}) => {
  await storyAction(page, "⚡ Tek tıkla kaydet");
  await page
    .getByRole("button", { name: "garden kelimesini seç", exact: true })
    .click();
  await expect(page.getByLabel("İngilizce kelime veya ifade *")).toHaveCount(0);
  await expect
    .poll(async () => (await notebook(request)).words.map((w) => w.word))
    .toEqual(["garden"]);
  const [saved] = (await notebook(request)).words;
  expect(saved.example).toBe("The garden is quiet.");
});

test("without quick save the form still opens", async ({ page }) => {
  await page
    .getByRole("button", { name: "garden kelimesini seç", exact: true })
    .click();
  await expect(page.getByLabel("İngilizce kelime veya ifade *")).toHaveValue(
    "garden",
  );
});

test("the speaker button reads a word aloud with an English voice", async ({
  page,
}) => {
  await page.evaluate(() => {
    window.__spoken = [];
    window.speechSynthesis.speak = (utterance) =>
      window.__spoken.push([utterance.text, utterance.lang]);
  });
  await storyAction(page, "⚡ Tek tıkla kaydet");
  await page
    .getByRole("button", { name: "garden kelimesini seç", exact: true })
    .click();
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page
    .getByRole("button", { name: /garden/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: "“garden” telaffuzunu dinle" })
    .first()
    .click();
  expect(await page.evaluate(() => window.__spoken)).toEqual([
    ["garden", "en-US"],
  ]);
});
