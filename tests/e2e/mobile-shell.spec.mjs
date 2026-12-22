import { test, expect } from "@playwright/test";
import {
  menuEntry,
  notebookFixture,
  openPage,
  pageTab,
  savedNotebook,
  settled,
  storyAction,
} from "./fixture.mjs";

// The web app inside the Android app: the web view offers one function to post
// messages with, and no voices, downloads or address bar.
async function seed(request, change = (data) => data) {
  const current = await savedNotebook(request);
  const response = await request.put("/api/notebook", {
    data: { data: change(notebookFixture()), revision: current.revision },
  });
  expect(response.ok()).toBe(true);
}
const messages = (page) => page.evaluate(() => window.__posted);

test.beforeEach(async ({ page, request }) => {
  await seed(request, (data) => ({
    ...data,
    words: [
      {
        id: "w",
        word: "quiet",
        meaning: "sessiz",
        type: "adjective",
        synonyms: "",
        antonyms: "",
        example: "",
        translation: "",
        storyId: "",
      },
    ],
  }));
  await page.addInitScript(() => {
    window.__posted = [];
    window.ReactNativeWebView = {
      postMessage: (text) => window.__posted.push(JSON.parse(text)),
    };
  });
  await page.goto("/");
  await expect(pageTab(page, "Hikâyeler")).toBeVisible();
});

test("the page hands speaking, files and the connection to the app", async ({
  page,
}) => {
  expect(await messages(page)).toEqual([{ type: "ready" }]);
  await (await menuEntry(page, /Sunucu bağlantısı/)).click();
  expect((await messages(page)).at(-1)).toEqual({ type: "connection" });

  await openPage(page, "Kelimeler");
  await page.getByRole("button", { name: "quiet", exact: true }).click();
  await page
    .getByRole("button", { name: /dinle|seslendir/i })
    .first()
    .click();
  expect((await messages(page)).at(-1)).toEqual({
    type: "speak",
    text: "quiet",
    rate: 0.9,
    language: "en-US",
  });
});

test("the phone's back button closes a dialog, then the story, then leaves", async ({
  page,
}) => {
  const back = () => page.evaluate(() => window.englishDeskBack());
  await openPage(page, "Hikâyeler");
  await page
    .getByRole("button", { name: "A quiet morning", exact: true })
    .click();
  await page.getByRole("button", { name: "Hikâye menüsü" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await settled(page);
  await page.keyboard.press("Escape");
  await storyAction(page, "Düzenle");
  await expect(page.locator('[aria-modal="true"]')).toBeVisible();
  await settled(page);
  expect(await back()).toBe(true);
  await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Hikâye menüsü" }),
  ).toBeVisible();
  expect(await back()).toBe(true);
  await expect(page.getByRole("button", { name: "Hikâye menüsü" })).toHaveCount(
    0,
  );
  expect(await back()).toBe(true);
  await expect(pageTab(page, "Bugün")).toHaveAttribute("aria-selected", "true");
  expect(await back()).toBe(false);
});
