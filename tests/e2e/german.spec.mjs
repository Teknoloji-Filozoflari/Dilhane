import { test, expect } from "@playwright/test";
import { notebookFixture, seedLibrary, stubVoices } from "./fixture.mjs";

const card = (id, word, meaning, more) => ({
  id,
  word,
  meaning,
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...more,
});
const german = {
  version: 1,
  stories: [
    {
      id: "story-de",
      title: "Am Bahnhof",
      text: "Anna geht zum Bahnhof. Viele Häuser sind alt.",
      level: "",
      read: false,
    },
  ],
  words: [
    card("station", "Bahnhof", "istasyon", {
      noun: { article: "der", plural: "Bahnhöfe" },
      forms: ["Bahnhof", "Bahnhöfe", "Bahnhofs", "Bahnhöfen"],
    }),
    card("go", "gehen", "gitmek", {
      type: "verb",
      verbForms: {
        base: "gehen",
        past: "ging",
        participle: "gegangen",
        regularity: "irregular",
        present: "geht",
        auxiliary: "sein",
      },
    }),
  ],
  grammar: [],
};
let lookups;

test.beforeEach(async ({ page, request }) => {
  await seedLibrary(request, { en: notebookFixture(), de: german });
  await page.addInitScript(() =>
    localStorage.setItem("dilhane-language", "de"),
  );
  lookups = [];
  await page.route("**/api/words/lookup", async (route) => {
    lookups.push(route.request().postDataJSON());
    await route.fulfill({
      json: {
        word: "Häuser",
        base: "Haus",
        meaning: "ev",
        definition: "zu einem bestimmten Zweck erbautes Gebäude",
        type: "noun",
        synonyms: "",
        antonyms: "",
        example: "Viele Häuser sind alt.",
        translation: "Birçok ev eski.",
        level: "",
        levelSource: "",
        noun: { article: "das", plural: "Häuser" },
        forms: ["Haus", "Häuser", "Hauses"],
        sources: "Almanca Vikisözlük (CC BY-SA 4.0): Test",
        warnings: [],
      },
    });
  });
});
test.afterEach(({ request }) =>
  seedLibrary(request, { en: notebookFixture() }),
);
const desk = async (request) =>
  (await (await request.get("/api/notebook")).json()).data.desks.de;
const openWords = async (page) => {
  await page.goto("/");
  await page.getByRole("tab", { name: /Kelimelerim/ }).click();
};

test("a card shows article, plural and verb forms and speaks German", async ({
  page,
}) => {
  await stubVoices(page, ["en-US", "de-DE"]);
  await openWords(page);
  await page.getByRole("button", { name: "der Bahnhof", exact: true }).click();
  await expect(page.getByText("die Bahnhöfe", { exact: true })).toBeVisible();
  await page
    .getByRole("button", {
      name: /der Bahnhof.*(oku|dinle)|(oku|dinle).*der Bahnhof/i,
    })
    .first()
    .click();
  expect(await page.evaluate(() => window.__spoken.at(-1))).toMatchObject({
    text: "der Bahnhof",
    lang: "de-DE",
  });
  await page
    .getByRole("button", { name: "Kelime kartını kapat", exact: true })
    .click();
  await page.getByRole("button", { name: "gehen", exact: true }).click();
  await expect(
    page.getByText("er geht · ging · ist gegangen", { exact: true }),
  ).toBeVisible();
});

test("a word typed with its article is completed by the German dictionary", async ({
  page,
  request,
}) => {
  await openWords(page);
  await page
    .getByRole("button", { name: "+ Kelime ekle", exact: true })
    .click();
  await page.getByLabel("Almanca kelime veya ifade *").fill("Häuser");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "das Haus", exact: true }),
  ).toBeVisible();
  expect(lookups[0]).toMatchObject({ word: "Häuser", language: "de" });
  const saved = (await desk(request)).words.at(-1);
  expect(saved).toMatchObject({
    word: "Haus",
    meaning: "ev",
    noun: { article: "das", plural: "Häuser" },
  });
});

test("the form keeps a chosen article and plural", async ({
  page,
  request,
}) => {
  await openWords(page);
  await page
    .getByRole("button", { name: "+ Kelime ekle", exact: true })
    .click();
  await page.getByLabel("Almanca kelime veya ifade *").fill("die Straße");
  await page.getByLabel("İlk Türkçe anlam / açıklama").fill("cadde");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect
    .poll(async () => (await desk(request)).words.at(-1))
    .toMatchObject({ word: "Straße", type: "noun", noun: { article: "die" } });
});

test("inflected words in a story lead to their cards", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: /Hikâyeler/ }).click();
  await page.getByRole("button", { name: "Am Bahnhof", exact: true }).click();
  await expect(page.locator('[lang="de"]').first()).toBeVisible();
  await page.getByRole("button", { name: /^geht/ }).click();
  await expect(page.getByLabel("Almanca kelime veya ifade *")).toHaveValue(
    "gehen",
  );
});

test("what only English has is not offered", async ({ page }) => {
  await openWords(page);
  await expect(
    page.getByRole("button", { name: "Hazır kelime paketleri" }),
  ).toHaveCount(0);
  await page.getByRole("tab", { name: /Gramer/ }).click();
  await expect(page.getByText(/Modality/)).toHaveCount(0);
});
