import { test, expect } from "@playwright/test";
import {
  addWord,
  notebookFixture,
  openPage,
  pageTab,
  savedNotebook,
  settled,
  stubVoices,
  wordSection,
} from "./fixture.mjs";

const PAGES = ["Bugün", "Hikâyeler", "Kelimeler", "Gramer", "Sınavlar"];
const now = new Date("2026-10-19T12:00:00+03:00");
test.use({
  viewport: { width: 390, height: 844 },
  timezoneId: "Europe/Istanbul",
});
test.beforeEach(({ isMobile }) => {
  test.skip(!isMobile, "These tests are about the phone layout.");
});

const word = (id, extra = {}) => ({
  id,
  word: id,
  meaning: `${id} anlamı`,
  type: "noun",
  level: "A1",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const due = {
  due: now.getTime() - 86_400_000,
  interval: 1,
  repetitions: 1,
};
function notebook() {
  const data = notebookFixture();
  data.words = [
    word("garden"),
    word("quiet", { storyId: "story-test" }),
    word("river"),
  ];
  data.grammar = [{ id: "g", title: "Edatlar", body: "at, in, on" }];
  return data;
}
async function start(page, request, data) {
  const { revision } = await savedNotebook(request);
  const response = await request.put("/api/notebook", {
    data: { data, revision },
  });
  expect(response.ok()).toBe(true);
  await page.clock.install({ time: now });
  await page.goto("/");
}
const button = (page, name) =>
  page.getByRole("button", { name, exact: typeof name === "string" });

test("five pages are one tap away and start with their records", async ({
  page,
  request,
}) => {
  await start(page, request, notebook());
  await expect(
    page.getByRole("tablist", { name: "Sayfalar" }).getByRole("tab"),
  ).toHaveText(PAGES);
  const bar = await page
    .getByRole("tablist", { name: "Sayfalar" })
    .boundingBox();
  for (const [name, record] of [
    ["Hikâyeler", button(page, "A quiet morning")],
    ["Kelimeler", button(page, "river")],
    ["Gramer", button(page, /^Gramer başlığı: Genel konular/)],
    ["Sınavlar", page.getByText("Tarayıcı test sınavı", { exact: true })],
    ["Bugün", button(page, "Yeni kelimeleri seç")],
  ]) {
    await pageTab(page, name).click();
    await expect(pageTab(page, name)).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    // Without scrolling, and not behind the bar at the bottom.
    await expect(record).toBeVisible();
    const box = await record.boundingBox();
    expect(box.y + box.height, name).toBeLessThan(bar.y);
  }
});

test("everything that can be tapped is at least 44 pixels", async ({
  page,
  request,
}) => {
  const small = () =>
    page
      .locator('button, input, [role="button"], [role="tab"], [role="radio"]')
      .evaluateAll((nodes) =>
        nodes
          .filter((node) => !node.closest('[aria-hidden="true"]'))
          .map((node) => {
            const { width, height } = node.getBoundingClientRect();
            const name = node.getAttribute("aria-label") || node.textContent;
            return [name.slice(0, 40), Math.round(width), Math.round(height)];
          })
          .filter(([, width, height]) => width && Math.min(width, height) < 44),
      );
  await start(page, request, notebook());
  for (const name of PAGES) {
    await openPage(page, name);
    expect.soft(await small(), name).toEqual([]);
  }
  await openPage(page, "Kelimeler");
  for (const name of ["Tekrar et", "Ezber", "Kelime testleri"]) {
    await wordSection(page, name).click();
    expect.soft(await small(), name).toEqual([]);
  }
  await button(page, "Menü").click();
  expect.soft(await small(), "Menü").toEqual([]);
});

test("the tabs make room while a story is open", async ({ page, request }) => {
  await start(page, request, notebook());
  await openPage(page, "Hikâyeler");
  await button(page, "A quiet morning").click();
  await expect(button(page, "Hikâye menüsü")).toBeVisible();
  await expect(page.getByRole("tablist", { name: "Sayfalar" })).toHaveCount(0);
  await expect(button(page, "Menü")).toHaveCount(0);
  await button(page, /Hikâyelerime dön$/).click();
  await expect(pageTab(page, "Hikâyeler")).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("a tapped word is explained in a panel and saved from there", async ({
  page,
  request,
}) => {
  let lookups = 0;
  await page.route("**/api/words/lookup", (route) => {
    lookups++;
    return route.fulfill({
      json: {
        word: "morning",
        meaning: "sabah",
        definition: "The early part of the day.",
        type: "noun",
        synonyms: "",
        antonyms: "",
        example: "",
        translation: "",
        level: "A1",
        levelSource: "Test fixture",
        sources: "Test fixture",
        warnings: [],
      },
    });
  });
  const data = notebook();
  data.stories[0].text = "The morning is quiet.";
  await stubVoices(page);
  await start(page, request, data);
  await openPage(page, "Hikâyeler");
  await button(page, "A quiet morning").click();
  await button(page, "morning kelimesini seç").click();
  const panel = page.getByRole("dialog", { name: "Kelime: morning" });
  await expect(panel.getByText("sabah")).toBeVisible();
  // The story stays in view above the panel.
  await expect(button(page, "The kelimesini seç")).toBeInViewport();
  await button(page, "Kelimelerime ekle").click();
  await expect
    .poll(async () =>
      (await savedNotebook(request)).data.words.find(
        (item) => item.word === "morning",
      ),
    )
    .toMatchObject({
      meaning: "sabah",
      level: "A1",
      example: "The morning is quiet.",
      storyId: "story-test",
    });
  expect(lookups).toBe(1);
  await expect(panel).toHaveCount(0);
  // A saved word shows its card without asking the dictionary.
  await button(page, /^quiet: /).click();
  await expect(
    page
      .getByRole("dialog", { name: "Kelime: quiet" })
      .getByText("quiet anlamı"),
  ).toBeVisible();
  await expect(button(page, "Kartı düzenle")).toBeVisible();
  expect(lookups).toBe(1);
  await button(page, "Kelime panelini kapat").click();
  await expect(button(page, "Kartı düzenle")).toHaveCount(0);
});

test("the menu holds what this device can do", async ({ page, request }) => {
  await start(page, request, notebook());
  await button(page, "Menü").click();
  for (const name of [
    /^Yedeği indir/,
    /^Yedekten geri yükle/,
    /^Otomatik kopyalar/,
    /^Türkçe çeviri/,
    /^Sistem ve gizlilik/,
  ])
    await expect(button(page, name)).toBeVisible();
  // Only the Android app can change its server.
  await expect(button(page, /Sunucu bağlantısı/)).toHaveCount(0);
  await button(page, /^Görünüm/).click();
  await page.getByRole("radio", { name: "Koyu", exact: true }).click();
  await button(page, "Uygula").click();
  await expect
    .poll(() =>
      page.evaluate(
        () => getComputedStyle(document.documentElement).colorScheme,
      ),
    )
    .toContain("dark");
});

test("the add button offers every way to add", async ({ page, request }) => {
  await start(page, request, notebook());
  await openPage(page, "Kelimeler");
  await button(page, "Kelime ekle").click();
  for (const name of ["Elle yaz", "Hazır paket", "CSV / Anki"])
    await expect(button(page, name)).toBeVisible();
  await button(page, "Kelime ekle panelini kapat").click();
  await addWord(page);
  await expect(page.getByLabel("İngilizce kelime veya ifade *")).toBeVisible();
  await button(page, "Pencereyi kapat").click();
  await openPage(page, "Hikâyeler");
  await button(page, "Metin ekle").click();
  await expect(button(page, "PDF / dosya ekle")).toBeVisible();
  await button(page, "Metin yaz").click();
  await expect(page.locator('[aria-modal="true"]')).toBeVisible();
});

test("the house shows how much of today is done", async ({ page, request }) => {
  const lit = page.getByTestId("window-lit");
  const dark = page.getByTestId("window-dark");
  const data = notebook();
  // Two reviews wait and two new words are the goal: four windows.
  data.studyPreferences = { dailyNewWordGoal: 2 };
  data.words = [
    word("garden", { review: due }),
    word("quiet", { review: due }),
    word("river"),
  ];
  await start(page, request, data);
  await expect(page.getByText("4 kelime kaldı")).toBeVisible();
  await expect(dark).toHaveCount(4);
  await expect(lit).toHaveCount(0);
  await button(page, "Çalışmaya başla").click();
  await button(page, "Anlamı göster").click();
  await button(page, "Bildim").click();
  await openPage(page, "Bugün");
  await expect(page.getByText("3 kelime kaldı")).toBeVisible();
  await expect(lit).toHaveCount(1);
  await expect(dark).toHaveCount(3);

  // More work than windows: ten of them.
  data.studyPreferences = { dailyNewWordGoal: 5 };
  data.words = Array.from({ length: 30 }, (_, index) =>
    word(`word${index}`, { review: due }),
  );
  const { revision } = await savedNotebook(request);
  await request.put("/api/notebook", { data: { data, revision } });
  await page.reload();
  await expect(page.getByText("35 kelime kaldı")).toBeVisible();
  await expect(dark).toHaveCount(10);

  // Nothing left: every window is lit.
  data.studyPreferences = { dailyNewWordGoal: 0 };
  data.words = [word("garden")];
  const next = await savedNotebook(request);
  await request.put("/api/notebook", {
    data: { data, revision: next.revision },
  });
  await page.reload();
  await expect(page.getByText("Bugünkü işin bitti")).toBeVisible();
  await expect(dark).toHaveCount(0);
  await expect(button(page, "Bir hikâye oku")).toBeVisible();
});

test("going back closes one thing at a time", async ({ page, request }) => {
  await page.addInitScript(() => {
    window.ReactNativeWebView = { postMessage() {} };
  });
  await start(page, request, notebook());
  const back = () => page.evaluate(() => window.englishDeskBack());
  await openPage(page, "Gramer");
  await button(page, /^Gramer başlığı: Genel konular/).click();
  await button(page, "Konu ekle").click();
  await expect(page.locator('[aria-modal="true"]')).toBeVisible();
  await settled(page);
  expect(await back()).toBe(true);
  await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
  await expect(page.getByText("at, in, on")).toBeVisible();
  expect(await back()).toBe(true);
  await expect(page.getByRole("heading", { name: "Konular" })).toBeVisible();

  await openPage(page, "Hikâyeler");
  await button(page, "A quiet morning").click();
  await button(page, /^quiet: /).click();
  await expect(
    page.getByRole("dialog", { name: "Kelime: quiet" }),
  ).toBeVisible();
  expect(await back()).toBe(true);
  await expect(page.getByRole("dialog", { name: "Kelime: quiet" })).toHaveCount(
    0,
  );
  await expect(button(page, "Hikâye menüsü")).toBeVisible();
  expect(await back()).toBe(true);
  await expect(pageTab(page, "Hikâyeler")).toBeVisible();
  expect(await back()).toBe(true);
  await expect(pageTab(page, "Bugün")).toHaveAttribute("aria-selected", "true");
  expect(await back()).toBe(false);
});
