import { test, expect } from "@playwright/test";
import {
  addWord,
  isPhone,
  notebookFixture,
  openGrammar,
  openPage,
  openTopic,
  pageTab,
  savedNotebook,
  statistics,
  wordSection,
} from "./fixture.mjs";

test.beforeEach(async ({ page, request }) => {
  const { revision } = await savedNotebook(request);
  expect(
    (
      await request.put("/api/notebook", {
        data: { data: notebookFixture(), revision },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/");
});

async function contained(page) {
  const overflow = await page
    .locator('button, [role="button"], input, textarea, [role="tab"]')
    .evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          if (node.closest('[aria-hidden="true"]')) return false;
          // A row that scrolls sideways may run past the edge.
          for (let row = node.parentElement; row; row = row.parentElement)
            if (/auto|scroll/.test(getComputedStyle(row).overflowX))
              return false;
          const r = node.getBoundingClientRect();
          return (
            r.width && r.height && (r.left < -1 || r.right > innerWidth + 1)
          );
        })
        .map((node) => ({
          text:
            node.textContent?.slice(0, 90) || node.getAttribute("aria-label"),
          width: node.getBoundingClientRect().width,
        })),
    );
  expect.soft(overflow).toEqual([]);
}

test("main study screens keep controls within a narrow viewport", async ({
  page,
}, info) => {
  if (info.project.name.startsWith("mobile"))
    await page.setViewportSize({ width: 320, height: 640 });
  for (const tab of ["Bugün", "Kelimeler", "Gramer", "Sınavlar", "Hikâyeler"]) {
    await openPage(page, tab);
    await expect(pageTab(page, tab)).toHaveAttribute("aria-selected", "true");
    await page.screenshot({
      path: info.outputPath(`screen-${tab}.png`),
    });
    await contained(page);
  }
  await openPage(page, "Bugün");
  await statistics(page).click();
  await contained(page);
});

test("word editor footer remains inside the dialog at short heights", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await openPage(page, "Kelimeler");
  await addWord(page);
  await expect(page.getByLabel("İngilizce kelime veya ifade *")).toBeVisible();
  await contained(page);
  const save = page.getByRole("button", { name: "Kaydet", exact: true });
  await expect(save).toBeInViewport();
  await page
    .getByRole("button", { name: "Pencereyi kapat", exact: true })
    .click();
  await expect(save).toBeHidden();
});

test("many navigation topics stay scrollable without hiding the study area", async ({
  page,
  request,
}, info) => {
  const { data, revision } = await savedNotebook(request);
  data.grammarTopics = Array.from({ length: 20 }, (_, i) => ({
    id: `topic-${i}`,
    title: `Çalışma başlığı ${i + 1}`,
  }));
  expect(
    (await request.put("/api/notebook", { data: { data, revision } })).ok(),
  ).toBeTruthy();
  await page.setViewportSize({
    width: info.project.name.startsWith("mobile") ? 320 : 1280,
    height: 480,
  });
  await page.reload();
  await openPage(page, "Gramer");
  if (isPhone(page)) {
    // Every heading is a row of the page itself.
    await openGrammar(page, "Çalışma başlığı 20");
    await expect(
      page.getByRole("heading", { name: "Çalışma başlığı 20" }),
    ).toBeInViewport();
    await contained(page);
    return;
  }
  await expect(
    page.getByRole("button", {
      name: "Gramer alt başlık: Çalışma başlığı 20",
      exact: true,
    }),
  ).toBeAttached();
  const nav = page.locator("#study-navigation");
  expect(
    await nav.evaluate((el) => el.scrollHeight > el.clientHeight),
  ).toBeTruthy();
  await openTopic(page, "Gramer", "Çalışma başlığı 20");
  await expect(
    page.getByRole("button", {
      name: "Gramer alt başlık: Çalışma başlığı 20",
      exact: true,
    }),
  ).toBeInViewport();
  await expect(
    page.getByRole("heading", { name: "Parçalar yerine otursun." }),
  ).toBeAttached();
  await contained(page);
});

test("keyboard focus is visible and shared actions work with Enter", async ({
  page,
}) => {
  const today = pageTab(page, "Bugün");
  await page.keyboard.press("Tab");
  await today.focus();
  await page.keyboard.press("Tab");
  await expect(pageTab(page, "Hikâyeler")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(today).toBeFocused();
  expect(await today.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe(
    "solid",
  );
  const action = statistics(page);
  await action.focus();
  expect(await action.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe(
    "2px",
  );
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", {
      name: isPhone(page) ? "İlerlemem" : "Öğrenme istatistiklerin",
    }),
  ).toBeVisible();
  const field = page.getByLabel("Haftalık başarılı tekrar hedefin");
  await field.focus();
  expect(await field.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe(
    "solid",
  );
});

test("long saved titles and word feedback wrap without losing actions", async ({
  page,
  request,
}, info) => {
  const { data, revision } = await savedNotebook(request);
  data.grammar = [
    {
      id: "long-note",
      title: "Uzun başlık: " + "bağlam ve örnekler ".repeat(8),
      body: "Kendi gramer notum.",
    },
  ];
  data.words = [
    {
      id: "word",
      word: "give up",
      meaning: "vazgeçmek",
      type: "phrasal verb",
      synonyms: "quit",
      antonyms: "continue",
      example: "Do not give up.",
      translation: "Vazgeçme.",
      storyId: "",
      review: { due: 0, interval: 1, repetitions: 0 },
    },
  ];
  expect(
    (await request.put("/api/notebook", { data: { data, revision } })).ok(),
  ).toBeTruthy();
  if (info.project.name.startsWith("mobile"))
    await page.setViewportSize({ width: 320, height: 640 });
  await page.reload();
  await contained(page);
  await statistics(page).click();
  await contained(page);
  await page.screenshot({ path: info.outputPath("progress.png") });
  await openPage(page, "Kelimeler");
  await wordSection(page, "Kelime testleri").click();
  await page.getByRole("button", { name: "Kartı çevir", exact: true }).click();
  await contained(page);
  for (const name of [
    "Hatırlamadım · Sonraki kart",
    "Zorlandım · Kaydet",
    "Hatırladım · Kaydet",
  ]) {
    const button = page.getByRole("button", { name, exact: true });
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport();
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: info.outputPath("practice-feedback.png") });
});
