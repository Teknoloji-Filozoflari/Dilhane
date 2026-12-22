import { test, expect } from "@playwright/test";
import {
  notebookFixture,
  openPage,
  openWordForm,
  resize,
  savedNotebook,
  storyAction,
} from "./fixture.mjs";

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
  const { revision } = await savedNotebook(request);
  await request.put("/api/notebook", { data: { data, revision } });
  await page.goto("/");
  await openPage(page, "Hikâyeler");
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
  await openWordForm(page, at);
  await expect(page.getByLabel("İngilizce kelime veya ifade *")).toHaveValue(
    "look at",
  );
});

test("tapping a form opens the saved card instead of a new one", async ({
  page,
}) => {
  const word = page.getByLabel("İngilizce kelime veya ifade *");
  await openWordForm(page, page.getByRole("button", { name: /^called/ }));
  await expect(word).toHaveValue("call");
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  await openWordForm(page, page.getByRole("button", { name: /^looked/ }));
  await expect(word).toHaveValue("look");
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  // The menu still saves a form as a card of its own.
  await storyAction(page, "Kelime/ifade kaydet");
  await page.getByRole("button", { name: /^called/ }).click();
  await page.getByRole("button", { name: /^called/ }).click();
  await expect(word).toHaveValue("called");
});

test("the meaning balloon is readable: whole, on screen and off its word", async ({
  page,
}, info) => {
  test.skip(
    info.project.name.startsWith("mobile"),
    "Touch opens the card instead of the balloon.",
  );
  const meaning =
    "çağırmak, seslenmek; birine telefon etmek; bir şeye ad vermek veya onu bir adla anmak";
  const { data, revision } = await (await request(page)).json();
  data.desks.en.words[0].meaning = meaning;
  data.desks.en.stories[0].text = "Call me. ".repeat(60).trim();
  await page.request.put("/api/notebook", { data: { data, revision } });
  await page.reload();
  await openPage(page, "Hikâyeler");
  await page
    .getByRole("button", { name: "A quiet morning", exact: true })
    .click();
  const balloon = page.getByRole("tooltip");
  const calls = page.getByRole("button", { name: `Call: ${meaning}` });
  for (const width of [1280, 360]) {
    await resize(page, { width, height: 720 });
    for (let i = 0; i < 24; i++) {
      const word = calls.nth(i);
      await word.scrollIntoViewIfNeeded();
      await word.hover();
      await expect(balloon).toHaveText(meaning);
      const box = await balloon.boundingBox();
      const at = await word.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(720);
      expect(
        box.y + box.height <= at.y + 1 || box.y >= at.y + at.height - 1,
      ).toBe(true);
    }
  }
  // Nothing else, such as the browser's own title balloon, covers the text.
  await expect(page.locator('div[lang="en"] [title]')).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(balloon).toHaveCount(0);
});
const request = (page) => page.request.get("/api/notebook");
