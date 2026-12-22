import { test, expect } from "@playwright/test";
import { notebookFixture, storyAction } from "./fixture.mjs";

const card = (id, word, meaning, type, stories = ["story-test"]) => ({
  id,
  word,
  meaning,
  type,
  level: "A1",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: stories[0] ?? "",
  storyIds: stories,
});
const ACCENT = "rgb(168, 68, 39)";
const INK = "rgb(37, 43, 53)";

test.beforeEach(async ({ page, request }) => {
  const data = notebookFixture();
  data.stories[0].text =
    "Her cat is called Kitty. She looks at it and calls it. She looked.";
  data.words = [
    card("w-call", "call", "çağırmak", "verb"),
    card("w-look-at", "look at", "bakmak", "phrasal verb"),
    // Saved elsewhere: not marked here, but a tap must still find it.
    card("w-cat", "cats", "kedi", "noun", []),
    card("w-look", "look", "görünmek", "verb", []),
  ];
  const { revision } = await (await request.get("/api/notebook")).json();
  await request.put("/api/notebook", { data: { data, revision } });
  await page.goto("/");
  await page.getByRole("tab", { name: /01.*Hikâyeler/ }).click();
  await page
    .getByRole("button", { name: "A quiet morning", exact: true })
    .click();
});

test("inflected words show the saved root in color and the ending plain", async ({
  page,
}) => {
  const called = page.getByRole("button", {
    name: "called (call): çağırmak",
    exact: true,
  });
  await expect(called).toHaveText("called");
  await expect(called).toHaveCSS("color", INK);
  await expect(called.locator(".reading-root")).toHaveText("call");
  await expect(called.locator(".reading-root")).toHaveCSS("color", ACCENT);
  await expect(
    page.getByRole("button", { name: "calls (call): çağırmak", exact: true }),
  ).toBeVisible();
  // Words saved for another story stay unmarked.
  await expect(
    page.getByRole("button", { name: "looked kelimesini seç", exact: true }),
  ).toBeVisible();
});

test("a saved phrase is marked in the story, inflected too", async ({
  page,
}) => {
  const looks = page.getByRole("button", {
    name: "looks (look at): bakmak",
    exact: true,
  });
  const at = page.getByRole("button", {
    name: "at (look at): bakmak",
    exact: true,
  });
  await expect(looks.locator(".reading-root")).toHaveText("look");
  await expect(at.locator(".reading-root")).toHaveText("at");
  await at.click();
  await expect(page.getByLabel("İngilizce kelime veya ifade *")).toHaveValue(
    "look at",
  );
});

test("tapping a form opens the saved card instead of a new one", async ({
  page,
}) => {
  const word = page.getByLabel("İngilizce kelime veya ifade *");
  await page.getByRole("button", { name: /^called/ }).click();
  await expect(word).toHaveValue("call");
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  await page.getByRole("button", { name: /^looked/ }).click();
  await expect(word).toHaveValue("look");
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  // The menu still saves a form as a card of its own.
  await storyAction(page, "Kelime/ifade kaydet");
  await page.getByRole("button", { name: /^called/ }).click();
  await page.getByRole("button", { name: /^called/ }).click();
  await expect(word).toHaveValue("called");
});
