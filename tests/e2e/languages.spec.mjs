import { test, expect } from "@playwright/test";
import { notebookFixture, savedNotebook, seedLibrary } from "./fixture.mjs";

const card = (word, meaning) => ({
  id: `word-${word}`,
  word,
  meaning,
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
});
const german = () => ({
  version: 1,
  stories: [
    {
      id: "story-de",
      title: "Am Bahnhof",
      text: "Der Zug fährt ab. Anna wartet auf dem Bahnsteig.",
      level: "",
      read: false,
    },
  ],
  words: [card("Zug", "tren"), card("Bahnsteig", "peron")],
  grammar: [],
});
const english = () => ({
  ...notebookFixture(),
  words: [card("garden", "bahçe")],
});
const picker = (page) =>
  page.getByRole("button", { name: /^Öğrenilen dil/ }).first();
const desks = async (request) =>
  (await (await request.get("/api/notebook")).json()).data.desks;

test.afterEach(async ({ request }) => {
  await seedLibrary(request, { en: notebookFixture() });
});

test("each language shows only its own records and is remembered on the device", async ({
  page,
  request,
}) => {
  await seedLibrary(request, { en: english(), de: german() });
  await page.goto("/");
  await page.getByRole("tab", { name: /Kelimelerim/ }).click();
  await expect(
    page.getByRole("button", { name: "garden", exact: true }),
  ).toBeVisible();
  await picker(page).click();
  await expect(
    page.getByRole("radio", { name: "İngilizce", exact: true }),
  ).toBeChecked();
  await expect(page.getByText("2 kelime, bekleyen tekrar yok")).toBeVisible();
  await page.getByRole("radio", { name: "Almanca", exact: true }).click();
  await page.getByRole("tab", { name: /Kelimelerim/ }).click();
  await expect(
    page.getByRole("button", { name: "Bahnsteig", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "garden", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("tab", { name: /Hikâyeler/ }).click();
  await expect(
    page.getByRole("button", { name: "Am Bahnhof", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(picker(page)).toHaveAccessibleName(/Almanca/);
});

test("a new language starts empty and saves to its own desk", async ({
  page,
  request,
}) => {
  await seedLibrary(request, { en: english() });
  await page.goto("/");
  await picker(page).click();
  // The only language cannot be removed.
  await expect(
    page.getByRole("button", { name: "İngilizce dilini kaldır", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "+ Dil ekle", exact: true }).click();
  await page.getByRole("button", { name: "Almanca ekle", exact: true }).click();
  await expect(picker(page)).toHaveAccessibleName(/Almanca/);
  await page.getByRole("tab", { name: /Kelimelerim/ }).click();
  await page
    .getByRole("button", { name: "+ Kelime ekle", exact: true })
    .click();
  await page.getByLabel("Almanca kelime veya ifade *").fill("Zug");
  await page.getByLabel("İlk Türkçe anlam / açıklama").fill("tren");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Zug", exact: true }),
  ).toBeVisible();
  const saved = await desks(request);
  expect(saved.de.words.map((word) => word.word)).toEqual(["Zug"]);
  expect(saved.en).toMatchObject(english());
});

test("removing a language asks first and keeps an automatic copy", async ({
  page,
  request,
}) => {
  await seedLibrary(request, { en: english(), de: german() });
  const { snapshots: before } = await (
    await request.get("/api/notebook/snapshots")
  ).json();
  await page.goto("/");
  await picker(page).click();
  const remove = page.getByRole("button", {
    name: "Almanca dilini kaldır",
    exact: true,
  });
  await remove.click();
  await expect(page.getByText(/2 kelime, 1 hikâye\./)).toBeVisible();
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  expect(Object.keys(await desks(request))).toEqual(["en", "de"]);
  await remove.click();
  await remove.click();
  await expect
    .poll(async () => Object.keys(await desks(request)))
    .toEqual(["en"]);
  const { snapshots: after } = await (
    await request.get("/api/notebook/snapshots")
  ).json();
  expect(after[0].id).not.toBe(before[0]?.id);
  expect((await savedNotebook(request)).data).toMatchObject(english());
});

test("a language removed elsewhere leaves the screen on the remaining one", async ({
  page,
  request,
}) => {
  await seedLibrary(request, { en: english(), de: german() });
  await page.addInitScript(() =>
    localStorage.setItem("dilhane-language", "de"),
  );
  await page.goto("/");
  await expect(picker(page)).toHaveAccessibleName(/Almanca/);
  await seedLibrary(request, { en: english() });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(picker(page)).toHaveAccessibleName(/İngilizce/);
});
