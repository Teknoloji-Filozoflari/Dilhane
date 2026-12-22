import { test, expect } from "@playwright/test";
import { notebookFixture, stubVoices } from "./fixture.mjs";

test.use({ timezoneId: "Europe/Istanbul" });
const now = new Date("2026-10-19T12:00:00+03:00");
const SENTENCE = "He will never give up on his dream.";
const word = () => ({
  id: "dictation",
  word: "give up",
  meaning: "vazgeçmek; bırakmak",
  type: "phrasal verb",
  synonyms: "",
  antonyms: "",
  example: SENTENCE,
  translation: "Hayalinden asla vazgeçmeyecek.",
  storyId: "",
  memorization: { addedOn: "2026-10-18", learnedOn: "2026-10-18", reviews: [] },
});
async function saved(request) {
  return (await (await request.get("/api/notebook")).json()).data.words[0];
}
async function spoken(page) {
  return page.evaluate(() => window.__spoken);
}
async function open(page) {
  await page.goto("/");
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page.getByRole("tab", { name: "Kelime testleri", exact: true }).click();
  await page.getByRole("tab", { name: "Dikte", exact: true }).click();
}
async function typeAnswer(page, text) {
  await page.getByLabel("Duyduğun cümle", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Cevabı kontrol et" }).click();
}

test.beforeEach(async ({ page, request }) => {
  const { revision } = await (await request.get("/api/notebook")).json();
  const data = notebookFixture();
  data.words = [word()];
  expect(
    (await request.put("/api/notebook", { data: { data, revision } })).ok(),
  ).toBeTruthy();
  await stubVoices(page);
  await page.clock.install({ time: now });
});

test("the sentence is read aloud, normally and slowly, and a right answer is saved once", async ({
  page,
  request,
}) => {
  await open(page);
  await expect(page.getByText(/Cümleyi dinle ve duyduğunu yaz/)).toBeVisible();
  // The sentence is not shown before the answer.
  await expect(page.getByText(SENTENCE, { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "▶ Cümleyi dinle" }).click();
  await page.getByRole("button", { name: "Yavaş dinle" }).click();
  const heard = await spoken(page);
  expect(heard.map((item) => item.text)).toEqual([SENTENCE, SENTENCE]);
  expect(heard[0].rate).toBe(0.9);
  expect(heard[1].rate).toBe(0.6);

  // Case and punctuation do not matter.
  await typeAnswer(page, "HE will never GIVE UP on his dream");
  await expect(
    page.getByText("Doğru: kelimeyi ve cümlenin büyük kısmını doğru duydun."),
  ).toBeVisible();
  await expect(page.getByText("Doğruluk: %100 · 2 kez dinledin")).toBeVisible();
  await expect(page.getByText(SENTENCE, { exact: true })).toBeVisible();
  await expect(
    page.getByText("Hayalinden asla vazgeçmeyecek.", { exact: true }),
  ).toBeVisible();
  expect((await saved(request)).memorization.reviews).toEqual([]);
  await page
    .getByRole("button", { name: "Hatırladım · Kaydet", exact: true })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await expect
    .poll(async () => (await saved(request)).memorization.reviews)
    .toEqual(["2026-10-19"]);
  await expect(
    page.getByText("Bu tur tamamlandı", { exact: true }),
  ).toBeVisible();
  const history = (await saved(request)).answerHistory;
  expect(history.filter((entry) => entry.outcome === "good")).toHaveLength(1);
});

test("a missed word is marked, explained and keeps the step pending", async ({
  page,
  request,
}) => {
  await open(page);
  await typeAnswer(page, "he will never go on on his dream");
  await expect(
    page.getByText("Bu kelimeyi duyamadın.", { exact: false }),
  ).toBeVisible();
  const marks = page.getByLabel("Cümle karşılaştırması");
  await expect(marks.getByLabel(/^give: yanlış, yazdığın: go/)).toBeVisible();
  await expect(marks.getByLabel(/^up: yanlış, yazdığın: on/)).toBeVisible();
  await expect(marks.getByLabel("dream: doğru")).toBeVisible();
  // Only a miss can be recorded: there is no way to claim the word was known.
  await expect(
    page.getByRole("button", { name: "Hatırladım · Kaydet", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", {
      name: "Yanlışı öğrendim · Sonraki kart",
      exact: true,
    })
    .click();
  await expect(
    page.getByText("Bu tur tamamlandı", { exact: true }),
  ).toBeVisible();
  const card = await saved(request);
  expect(card.memorization.reviews).toEqual([]);
  expect(card.answerHistory.at(-1).outcome).toBe("again");
});

test("a spelling slip in the word leaves the verdict to the learner", async ({
  page,
}) => {
  await open(page);
  await typeAnswer(page, "He will never giv up on his dream");
  await expect(
    page.getByText("Kelimeyi neredeyse doğru yazdın", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Cümle karşılaştırması").getByLabel(/^give: yazımı yakın/),
  ).toBeVisible();
  for (const name of [
    "Hatırlamadım · Sonraki kart",
    "Zorlandım · Kaydet",
    "Hatırladım · Kaydet",
  ])
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
});

test("without an English voice nothing offers to speak", async ({ page }) => {
  await stubVoices(page, ["tr-TR"]);
  await open(page);
  await expect(page.getByText(/İngilizce okuma sesi bulunamadı/)).toBeVisible();
  await page.getByRole("tab", { name: "Klasik kart", exact: true }).click();
  await expect(page.getByLabel("Test sorusu")).toHaveText("give up");
  await expect(
    page.getByRole("button", { name: /telaffuzunu dinle/ }),
  ).toHaveCount(0);
});
