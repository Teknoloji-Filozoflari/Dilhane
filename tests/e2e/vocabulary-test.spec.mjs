import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";
import { BAND_SAMPLES } from "../../src/vocabulary-test-data.ts";

test.use({ timezoneId: "Europe/Istanbul" });
const now = new Date("2026-10-21T12:00:00+03:00");
// A reader who knows every A1, A2 and B1 word and nothing else. The real words
// shown are random, but their bands are not, so the result is always the same.
const easy = new Set(["A1", "A2", "B1"].flatMap((band) => BAND_SAMPLES[band]));
const knows = (word) => easy.has(word);
const claimsAll = () => true;

const card = (word, level, extra = {}) => ({
  id: `card-${word}`,
  word,
  meaning: "anlam",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  level,
  memorization: { addedOn: "2026-10-01", learnedOn: "2026-10-02", reviews: [] },
  ...extra,
});
function fixture(extra = {}) {
  const data = notebookFixture();
  data.words = [
    card("house", "A1"),
    card("garden", "A1"),
    card("quiet", "B1"),
    card("give up", "B1"),
    { ...card("river", "A2"), memorization: undefined },
  ];
  return Object.assign(data, extra);
}
async function read(request) {
  return (await (await request.get("/api/notebook")).json()).data;
}
async function seed(request, data) {
  const { revision } = await (await request.get("/api/notebook")).json();
  expect(
    (await request.put("/api/notebook", { data: { data, revision } })).ok(),
  ).toBeTruthy();
}
async function openProgress(page) {
  await page.clock.install({ time: now });
  await page.goto("/");
  await page
    .getByRole("button", { name: "İlerlemem · İstatistikleri aç", exact: true })
    .click();
}
async function takeTest(page, says) {
  await page
    .getByRole("button", { name: "Kelime testini başlat", exact: true })
    .click();
  await page.getByRole("button", { name: "Testi başlat", exact: true }).click();
  for (let i = 1; i <= 64; i++) {
    await expect(
      page.getByText(`Kelime ${i} / 64`, { exact: true }),
    ).toBeVisible();
    const word = await page.locator("#vocabulary-test-word").innerText();
    await page
      .getByRole("button", {
        name: says(word) ? "Biliyorum" : "Bilmiyorum",
        exact: true,
      })
      .click();
  }
}
const estimate = (page) =>
  page.getByLabel("Tahmini kelime sayısı", { exact: true });
const saved = (request) =>
  read(request).then((data) => data.studyPreferences?.vocabularyTests ?? []);

test("a finished test gives a corrected estimate that can be saved and survives a reload", async ({
  page,
  request,
}) => {
  await seed(request, fixture());
  await openProgress(page);
  await expect(
    page.getByText("Kelime dağarcığı tahmini", { exact: true }),
  ).toBeVisible();
  // The floor from cards: one-word learned cards only (not the phrase, not the new card).
  await expect(
    page.getByLabel("Kartlarında öğrenilmiş tek kelime", { exact: true }),
  ).toHaveText("3");
  await expect(page.getByText(/A1 2 · B1 1\./)).toBeVisible();
  await expect(
    page.getByLabel("Son kelime testi tahmini", { exact: true }),
  ).toHaveText("Henüz test yok");

  await page
    .getByRole("button", { name: "Kelime testini başlat", exact: true })
    .click();
  await expect(page.getByText(/64 İngilizce kelime göreceksin/)).toBeVisible();
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  await expect(page.getByText(/64 İngilizce kelime göreceksin/)).toHaveCount(0);
  expect(await saved(request)).toEqual([]);

  await takeTest(page, knows);
  await expect(estimate(page)).toHaveText("≈ 4.350");
  await expect(page.getByLabel("A1 sonucu", { exact: true })).toHaveText(
    "A1: 8 / 8 bildim · listede 1.024 kelime",
  );
  await expect(page.getByLabel("B2 sonucu", { exact: true })).toContainText(
    "B2: 0 / 8 bildim",
  );
  await expect(
    page.getByLabel("Uydurma kelime sonucu", { exact: true }),
  ).toContainText("0 / 16");
  // Nothing is stored until the result is saved.
  expect(await saved(request)).toEqual([]);
  await page
    .getByRole("button", { name: "Sonucu kaydet", exact: true })
    .click();
  await expect(
    page.getByText("Sonuç kaydedildi.", { exact: true }),
  ).toBeVisible();
  const [result] = await saved(request);
  expect(result.estimate).toBe(4350);
  expect(result.day).toBe("2026-10-21");
  expect(result.pseudo).toEqual([0, 16]);
  expect(result.bands.A2).toEqual([8, 8]);
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await expect(
    page.getByLabel("Son kelime testi tahmini", { exact: true }),
  ).toHaveText("≈ 4.350");
  await page.reload();
  await page
    .getByRole("button", { name: "İlerlemem · İstatistikleri aç", exact: true })
    .click();
  await expect(
    page.getByLabel("Son kelime testi tahmini", { exact: true }),
  ).toHaveText("≈ 4.350");
});

test("saying yes to made-up words voids the result and nothing is saved", async ({
  page,
  request,
}) => {
  await seed(request, fixture());
  await openProgress(page);
  await takeTest(page, claimsAll);
  await expect(
    page.getByText("Sonuç hesaplanamadı.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Uydurma 16 kelimenin 16 tanesine/),
  ).toBeVisible();
  await expect(page.getByLabel("Tahmini kelime sayısı")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Sonucu kaydet", exact: true }),
  ).toHaveCount(0);
  // A fresh start asks a new set of words from the beginning.
  await page
    .getByRole("button", { name: "Testi yeniden başlat", exact: true })
    .click();
  await expect(page.getByText("Kelime 1 / 64", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Kelime testini kapat", exact: true })
    .click();
  expect(await saved(request)).toEqual([]);
});

test("closing a finished test without saving changes nothing", async ({
  page,
  request,
}) => {
  const before = fixture();
  await seed(request, before);
  await openProgress(page);
  await takeTest(page, knows);
  await expect(estimate(page)).toHaveText("≈ 4.350");
  await page
    .getByRole("button", { name: "Kaydetmeden kapat", exact: true })
    .click();
  await expect(
    page.getByLabel("Son kelime testi tahmini", { exact: true }),
  ).toHaveText("Henüz test yok");
  expect((await read(request)).studyPreferences).toBeUndefined();
});

test("a second saved test shows how far the estimate moved", async ({
  page,
  request,
}) => {
  await seed(
    request,
    fixture({
      studyPreferences: {
        dailyNewWordGoal: 5,
        vocabularyTests: [
          {
            day: "2026-09-20",
            estimate: 3000,
            low: 2400,
            high: 3700,
            bands: {
              A1: [8, 8],
              A2: [7, 8],
              B1: [4, 8],
              B2: [2, 8],
              C1: [0, 8],
              C2: [0, 8],
            },
            pseudo: [1, 16],
          },
        ],
      },
    }),
  );
  await openProgress(page);
  await expect(
    page.getByLabel("Son kelime testi tahmini", { exact: true }),
  ).toHaveText("≈ 3.000");
  await takeTest(page, knows);
  await page
    .getByRole("button", { name: "Sonucu kaydet", exact: true })
    .click();
  await expect(
    page.getByText("Sonuç kaydedildi.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await expect(
    page.getByLabel("Önceki teste göre değişim", { exact: true }),
  ).toHaveText("+1.350");
  await expect(
    page.getByText(/Önceki test: 2026-09-20 · ≈ 3\.000/),
  ).toBeVisible();
  const tests = await saved(request);
  expect(tests.map((row) => row.estimate)).toEqual([3000, 4350]);
  // The other preferences stay as they were.
  expect((await read(request)).studyPreferences.dailyNewWordGoal).toBe(5);
});

test("the test fits a 320 px phone", async ({ page, request }) => {
  await seed(request, fixture());
  await page.setViewportSize({ width: 320, height: 640 });
  await openProgress(page);
  await page
    .getByRole("button", { name: "Kelime testini başlat", exact: true })
    .click();
  await page.getByRole("button", { name: "Testi başlat", exact: true }).click();
  for (const name of ["Biliyorum", "Bilmiyorum", "Kelime testini kapat"]) {
    const box = await page
      .getByRole("button", { name, exact: true })
      .boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
