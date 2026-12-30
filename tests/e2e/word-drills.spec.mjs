import { test, expect } from "@playwright/test";
import {
  isPhone,
  notebookFixture,
  openPage,
  savedNotebook,
  seedLibrary,
  wordSection,
} from "./fixture.mjs";

const card = (word, meaning, type, more) => ({
  id: word,
  word,
  meaning,
  type,
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...more,
});
const german = {
  version: 1,
  stories: [],
  grammar: [],
  words: [
    card("Bahnhof", "istasyon", "noun", {
      noun: { article: "der", plural: "Bahnhöfe" },
    }),
    card("Verspätung", "gecikme", "noun", {
      noun: { article: "die", plural: "Verspätungen" },
    }),
    card("gehen", "gitmek", "verb", {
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
};
const desk = (language) => async (page) => {
  await page.addInitScript(
    (code) => localStorage.setItem("dilhane-language", code),
    language,
  );
  await page.goto("/");
  await openPage(page, "Kelimeler");
};
const openDrill = async (page, name) => {
  await wordSection(page, "Kelime testleri").click();
  await page.getByRole("tab", { name, exact: true }).click();
};
const press = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
const prompt = (page) => page.getByLabel("Test sorusu", { exact: true });

test.beforeEach(async ({ request }) => {
  const english = notebookFixture();
  english.words = [card("go", "gitmek", "verb")];
  await seedLibrary(request, { en: english, de: german });
});
test.afterEach(({ request }) =>
  seedLibrary(request, { en: notebookFixture() }),
);

test("a missed article comes back until it is known, and nothing is saved", async ({
  page,
  request,
}) => {
  const before = await savedNotebook(request);
  await desk("de")(page);
  await openDrill(page, "Artikel");
  const articles = { Bahnhof: "der", Verspätung: "die" };
  const first = await prompt(page).textContent();
  await press(page, "das");
  await expect(prompt(page)).toHaveText(`${articles[first]} ${first}`);
  await expect(
    page.getByText(`Yanlış. Doğrusu: ${articles[first]} ${first}.`),
  ).toBeVisible();
  await press(page, "Sonraki kelime");
  const second = await prompt(page).textContent();
  expect(second).not.toBe(first);
  await press(page, articles[second]);
  await expect(page.getByText("Doğru cevap.", { exact: true })).toBeVisible();
  await press(page, "Sonraki kelime");
  await expect(prompt(page)).toHaveText(first);
  await press(page, articles[first]);
  await press(page, "Sonraki kelime");
  await expect(
    page.getByText("Tur bitti: 1 / 2 ilk denemede doğru"),
  ).toBeVisible();
  await expect(
    page.getByText(`Bir daha bak: ${articles[first]} ${first}`),
  ).toBeVisible();
  await press(page, "Yanlışları tekrarla");
  await expect(prompt(page)).toHaveText(first);
  expect((await savedNotebook(request)).revision).toBe(before.revision);
});

test("German verb forms are typed, with a check on the helper verb", async ({
  page,
}) => {
  await desk("de")(page);
  await openDrill(page, "Fiil hâlleri");
  await page.getByLabel("Präteritum", { exact: true }).fill("ging");
  await page.getByLabel("Perfekt", { exact: true }).fill("hat gegangen");
  await press(page, "Cevabı kontrol et");
  await expect(
    page.getByText("Perfekt: ist gegangen · senin cevabın: hat gegangen"),
  ).toBeVisible();
  await press(page, "Sonraki kelime");
  await page.getByLabel("Präteritum", { exact: true }).fill("ging");
  await page.getByLabel("Perfekt", { exact: true }).fill("ist gegangen");
  await page.getByLabel("Perfekt", { exact: true }).press("Enter");
  await expect(page.getByText("Doğru cevap.", { exact: true })).toBeVisible();
});

test("English asks for V2 and V3 and has no article drill", async ({
  page,
}) => {
  await desk("en")(page);
  await expect(page.getByText("went · gone")).toBeVisible();
  await wordSection(page, "Kelime testleri").click();
  await expect(page.getByRole("tab", { name: "Artikel" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Fiil hâlleri", exact: true }).click();
  await page.getByLabel("V2 (geçmiş zaman)").fill("went");
  await page.getByLabel("V3 (past participle)").fill("gone");
  await press(page, "Cevabı kontrol et");
  await expect(page.getByText("Doğru cevap.", { exact: true })).toBeVisible();
});

test("the list shows articles and forms and filters by article", async ({
  page,
}) => {
  await desk("de")(page);
  const word = (name) => page.getByRole("button", { name, exact: true });
  await expect(word("der Bahnhof")).toContainText("der");
  await expect(word("gehen")).toContainText("geht · ging · ist gegangen");
  if (isPhone(page)) {
    const filters = page.getByRole("button", { name: /^Sırala ve filtrele/ });
    await filters.click();
    await page.getByRole("radio", { name: /^İsim/ }).click();
    await filters.click();
    await page.getByRole("radio", { name: /^die/ }).click();
  } else {
    await page.getByRole("button", { name: /^Kelime türü:/ }).click();
    await page.getByRole("button", { name: /^İsim/ }).click();
    await page.getByRole("button", { name: /^Artikel:/ }).click();
    await page.getByRole("button", { name: /^die\s*\d/ }).click();
  }
  await expect(word("die Verspätung")).toBeVisible();
  await expect(word("der Bahnhof")).toHaveCount(0);
});
