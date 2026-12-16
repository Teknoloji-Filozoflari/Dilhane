import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";
import { FSRS_WEIGHTS } from "../../src/fsrs.ts";
import { different, learner, learnerWords } from "../helpers/fsrs-learner.mjs";

test.use({ timezoneId: "Europe/Istanbul" });
const time = new Date("2026-10-19T12:00:00+03:00");
const DAY = 86_400_000;
const word = (id, extra = {}) => ({
  id,
  word: id,
  meaning: "anlam",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
// A scheduled word that fell due `late` days ago.
const scheduled = (id, late) =>
  word(id, {
    review: {
      due: time.getTime() - late * DAY,
      interval: 10,
      repetitions: 3,
      stability: 10,
      difficulty: 5,
      lastReview: time.getTime() - (late + 10) * DAY,
    },
  });
async function saved(request) {
  return (await (await request.get("/api/notebook")).json()).data;
}
async function seed(request, data) {
  const { revision } = await (await request.get("/api/notebook")).json();
  expect(
    (await request.put("/api/notebook", { data: { data, revision } })).ok(),
  ).toBeTruthy();
}
async function today(page) {
  await page.goto("/");
  await page.getByRole("tab", { name: /00.*Bugün/ }).click();
}
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time });
});

test("retention and the daily limit are validated, saved and kept after a reload", async ({
  page,
  request,
}) => {
  await seed(request, notebookFixture());
  await today(page);
  await expect(
    page.getByRole("heading", { name: "Tekrar ayarların" }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "%90 · önerilen" }),
  ).toBeChecked();

  await page.getByRole("radio", { name: "%95" }).click();
  await expect(
    page.getByText("Hedef hatırlama oranı %95 olarak kaydedildi."),
  ).toBeVisible();
  await expect(
    page.getByText(/%90'a göre yaklaşık 2,2 kat kısalır/),
  ).toBeVisible();
  expect((await saved(request)).studyPreferences).toEqual({
    dailyNewWordGoal: 5,
    desiredRetention: 0.95,
  });

  const limit = page.getByRole("textbox", { name: "Günlük tekrar sınırı" });
  const save = page.getByRole("button", { name: "Sınırı kaydet" });
  await limit.fill("abc");
  await save.click();
  await expect(
    page.getByText("1–1000 arasında bir tam sayı yaz."),
  ).toBeVisible();
  await limit.fill("0");
  await save.click();
  await expect(
    page.getByText("Günlük tekrar sınırı 1–1000 arasında tam sayı olmalı."),
  ).toBeVisible();
  expect((await saved(request)).studyPreferences.dailyReviewLimit).toBe(
    undefined,
  );
  await limit.fill("15");
  await save.click();
  await expect(
    page.getByText("Günlük tekrar sınırı 15 olarak kaydedildi."),
  ).toBeVisible();
  expect((await saved(request)).studyPreferences).toEqual({
    dailyNewWordGoal: 5,
    desiredRetention: 0.95,
    dailyReviewLimit: 15,
  });

  await page.reload();
  await page.getByRole("tab", { name: /00.*Bugün/ }).click();
  await expect(page.getByRole("radio", { name: "%95" })).toBeChecked();
  await expect(
    page.getByRole("textbox", { name: "Günlük tekrar sınırı" }),
  ).toHaveValue("15");

  await page.getByRole("button", { name: "Sınırsız yap" }).click();
  await expect(
    page.getByText("Günlük tekrar sınırı kaldırıldı."),
  ).toBeVisible();
  await page.getByRole("radio", { name: "%90 · önerilen" }).click();
  await expect(
    page.getByText("Hedef hatırlama oranı %90 olarak kaydedildi."),
  ).toBeVisible();
  // Back at the defaults nothing extra is kept in the notebook.
  expect((await saved(request)).studyPreferences).toEqual({
    dailyNewWordGoal: 5,
  });

  // Too little history to fit anything yet.
  await page.getByRole("button", { name: "Parametreleri eniyile" }).click();
  await expect(
    page.getByText(
      "Henüz yeterli geçmiş yok: 0 tekrar ve 0 kelime kaydı var; en az 300 tekrar ve 50 kelime gerekiyor.",
      { exact: false },
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tamam" }).click();
  await expect(
    page.getByRole("button", { name: "Parametreleri eniyile" }),
  ).toBeVisible();
});

test("a lower target retention gives a longer first interval", async ({
  page,
  request,
}) => {
  const data = notebookFixture();
  data.studyPreferences = { dailyNewWordGoal: 5, desiredRetention: 0.8 };
  data.words = [
    word("remember", {
      meaning: "hatırlamak",
      memorization: { addedOn: "2026-10-19", reviews: [] },
    }),
  ];
  await seed(request, data);
  await page.goto("/");
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page.getByRole("tab", { name: "Tekrar et", exact: true }).click();
  await page
    .getByRole("button", { name: "Anlamı göster", exact: true })
    .click();
  await page.getByRole("button", { name: "Bildim", exact: true }).click();
  // FSRS gives a first "good" answer 3 days at 90%; at 80% it is 8 days.
  await expect
    .poll(async () => (await saved(request)).words[0].review?.interval)
    .toBe(8);
  const review = (await saved(request)).words[0].review;
  expect(Math.abs(review.due - (time.getTime() + 8 * DAY))).toBeLessThan(
    10 * 60_000,
  );
});

test("a backlog is spread over the next days and the daily limit follows", async ({
  page,
  request,
}) => {
  const data = notebookFixture();
  data.words = Array.from({ length: 25 }, (_, index) =>
    scheduled(`late-${index}`, 3 + index),
  );
  await seed(request, data);
  await today(page);
  await expect(page.getByLabel("Kalan tekrar", { exact: true })).toHaveText(
    "25",
  );
  await expect(
    page.getByRole("heading", { name: "Geride mi kaldın?" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "25 kelimenin tekrar tarihi bir günden fazla geçmiş; en eskisi 27 gün önce gelmişti.",
      { exact: false },
    ),
  ).toBeVisible();

  await page.getByRole("radio", { name: "Günde 10" }).click();
  await expect(
    page.getByText(
      "Bugün 10 kelime çalışırsın; kalan 15 kelime sonraki 2 güne dağıtılır.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Yığılmayı günlere yay" }).click();
  await expect(
    page.getByText(
      "15 kelimenin tekrar günü ileri alınacak ve günlük tekrar sınırın 10 olacak",
      { exact: false },
    ),
  ).toBeVisible();
  // Nothing is written before the person agrees.
  expect((await saved(request)).studyPreferences).toBeUndefined();
  await page.getByRole("button", { name: "Vazgeç" }).click();
  await page.getByRole("button", { name: "Yığılmayı günlere yay" }).click();
  await page.getByRole("button", { name: "Evet, yay" }).click();
  await expect(
    page.getByText(
      "15 kelimenin tekrar günü ileri alındı; bugün 10 kelime seni bekliyor. Günlük tekrar sınırın 10 oldu.",
    ),
  ).toBeVisible();

  const after = await saved(request);
  expect(after.studyPreferences).toEqual({
    dailyNewWordGoal: 5,
    dailyReviewLimit: 10,
  });
  const days = [
    ["today", null],
    ["tomorrow", new Date("2026-10-20T00:00:00+03:00").getTime()],
    ["after", new Date("2026-10-21T00:00:00+03:00").getTime()],
  ];
  const kept = after.words.filter(
    (item) => item.review.due <= time.getTime() + 60_000,
  );
  // The ten most forgotten words (the ones latest overdue) stay for today.
  expect(kept.map((item) => item.id).sort()).toEqual(
    Array.from({ length: 10 }, (_, index) => `late-${15 + index}`).sort(),
  );
  expect(
    after.words.filter((item) => item.review.due === days[1][1]),
  ).toHaveLength(10);
  expect(
    after.words.filter((item) => item.review.due === days[2][1]),
  ).toHaveLength(5);
  // Only the due day moved: what the app knows about each word is intact.
  for (const item of after.words) {
    const late = Number(item.id.split("-")[1]) + 3;
    expect(item.review.stability).toBe(10);
    expect(item.review.lastReview).toBe(time.getTime() - (late + 10) * DAY);
  }
  await expect(page.getByLabel("Kalan tekrar", { exact: true })).toHaveText(
    "10",
  );
});

test("the daily limit holds words back in the review screen and can be lifted for a few more", async ({
  page,
  request,
}) => {
  const data = notebookFixture();
  data.studyPreferences = { dailyNewWordGoal: 5, dailyReviewLimit: 2 };
  data.words = [5, 4, 3, 2, 1].map((late, index) =>
    scheduled(`word${index + 1}`, late),
  );
  await seed(request, data);
  await today(page);
  await expect(page.getByLabel("Kalan tekrar", { exact: true })).toHaveText(
    "2",
  );
  await expect(
    page.getByText(
      "Günlük tekrar sınırın (2) nedeniyle 3 kelime sonraki günleri bekliyor; en çok unutulanlar önce gelir.",
    ),
  ).toBeVisible();

  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page.getByRole("tab", { name: "Tekrar et", exact: true }).click();
  await expect(
    page.getByText(
      /2 kelime tekrar bekliyor\..*Günlük sınır nedeniyle 3 kelime sonraya kaldı/,
    ),
  ).toBeVisible();
  // The longest overdue word comes first.
  await expect(page.getByText("word1", { exact: true })).toBeVisible();
  for (const label of ["word1", "word2"]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
    await page
      .getByRole("button", { name: "Anlamı göster", exact: true })
      .click();
    await page.getByRole("button", { name: "Bildim", exact: true }).click();
  }
  await expect(
    page.getByText(
      "Bugünkü tekrar sınırına ulaştın. 3 kelime sıranı bekliyor; en çok unutulanlar yarın ilk gelir.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "10 tekrar daha çalış" }).click();
  await expect(page.getByText("word3", { exact: true })).toBeVisible();
});

test("parameters are fitted to the answer history, applied and reset", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const data = notebookFixture();
  data.words = learnerWords(learner(different, 1, 300, 8), "2026-10-19");
  await seed(request, data);
  await today(page);
  await expect(
    page.getByText("Kullanılabilir geçmiş: 2100 tekrar, 300 kelime."),
  ).toBeVisible();

  // A fit can be stopped; nothing is changed.
  await page.getByRole("button", { name: "Parametreleri eniyile" }).click();
  await expect(
    page.getByRole("progressbar", { name: "Parametre hesabı ilerlemesi" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hesabı iptal et" }).click();
  await expect(
    page.getByRole("button", { name: "Parametreleri eniyile" }),
  ).toBeVisible();
  expect((await saved(request)).studyPreferences).toBeUndefined();

  await page.getByRole("button", { name: "Parametreleri eniyile" }).click();
  const apply = page.getByRole("button", { name: "Parametreleri uygula" });
  await expect(apply).toBeVisible({ timeout: 90_000 });
  await expect(
    page.getByText(/hesapta kullanılmayan ayrı kelimelerde tahmin hatasını/),
  ).toBeVisible();
  // Looking at the result changes nothing yet.
  expect((await saved(request)).studyPreferences).toBeUndefined();
  await apply.click();
  await expect(page.getByText(/Kişisel parametreler uygulandı/)).toBeVisible();

  const prefs = (await saved(request)).studyPreferences;
  expect(prefs.fsrsWeights).toHaveLength(19);
  // The weights of an "easy" answer, which the app does not have, stay put.
  expect(prefs.fsrsWeights[3]).toBe(FSRS_WEIGHTS[3]);
  expect(prefs.fsrsWeights[16]).toBe(FSRS_WEIGHTS[16]);
  expect(prefs.fsrsWeights[2]).toBeGreaterThan(FSRS_WEIGHTS[2] + 0.5);
  expect(prefs.fsrsFit).toMatchObject({
    day: "2026-10-19",
    reviews: 2100,
    cards: 300,
  });
  expect(prefs.fsrsFit.after).toBeLessThan(prefs.fsrsFit.before);
  await expect(
    page.getByText(/Kişisel parametreler kullanılıyor\./),
  ).toBeVisible();

  await page.getByRole("button", { name: "Varsayılana dön" }).click();
  await expect(
    page.getByText("Varsayılan parametrelere dönüldü."),
  ).toBeVisible();
  const reset = (await saved(request)).studyPreferences;
  expect(reset.fsrsWeights).toBeUndefined();
  expect(reset.fsrsFit).toBeUndefined();
});
