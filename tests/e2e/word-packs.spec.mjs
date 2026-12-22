import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

test.use({ timezoneId: "Europe/Istanbul" });
const now = new Date("2026-10-19T12:00:00+03:00");
const own = {
  id: "own-give-up",
  word: "give up",
  meaning: "pes etmek",
  type: "phrasal verb",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  level: "B2",
  tags: ["benim"],
  memorization: { addedOn: "2026-10-18", learnedOn: "2026-10-18", reviews: [] },
  answerHistory: [
    {
      id: "own-answer",
      day: "2026-10-18",
      outcome: "good",
      activity: "review",
      engine: "memory",
    },
  ],
};
// A word whose type was never filled in is still the same word.
const untyped = {
  id: "own-wake-up",
  word: "wake up",
  meaning: "uyanmak",
  type: "",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
};
async function saved(request) {
  return (await (await request.get("/api/notebook")).json()).data;
}
async function openPacks(page) {
  await page.goto("/");
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page.getByRole("tab", { name: "Kelimelerim", exact: true }).click();
  await page.getByRole("button", { name: "Hazır kelime paketleri" }).click();
}

test.beforeEach(async ({ page, request }) => {
  const { revision } = await (await request.get("/api/notebook")).json();
  const data = notebookFixture();
  data.words = [structuredClone(own), structuredClone(untyped)];
  expect(
    (await request.put("/api/notebook", { data: { data, revision } })).ok(),
  ).toBeTruthy();
  await page.clock.install({ time: now });
});

test("a pack is previewed and adds only the words the learner does not have", async ({
  page,
  request,
}) => {
  await openPacks(page);
  for (const title of [
    "Günlük hayat",
    "Seyahat",
    "İş hayatı",
    "Öbek fiiller",
    "Fikir ve tartışma",
    "Deyimler ve kalıplar",
  ])
    await expect(page.getByLabel(`${title} paketi`)).toBeVisible();
  const phrasal = page.getByLabel("Öbek fiiller paketi");
  await expect(
    phrasal.getByText("40 kelime · 38 yeni · 2 zaten defterinde", {
      exact: true,
    }),
  ).toBeVisible();

  // The preview tells new words from the ones already in the notebook.
  await phrasal
    .getByRole("button", { name: "Öbek fiiller · Kelimeleri gör" })
    .click();
  await expect(
    phrasal.getByText("give up · Öbek fiil · Defterinde var", { exact: true }),
  ).toBeVisible();
  await expect(
    phrasal.getByText("wake up · Öbek fiil · Defterinde var", { exact: true }),
  ).toBeVisible();
  await expect(
    phrasal.getByText("look after · Öbek fiil · Yeni", { exact: true }),
  ).toBeVisible();
  await expect(
    phrasal.getByText("Can you look after my cat this weekend?", {
      exact: true,
    }),
  ).toBeVisible();
  expect((await saved(request)).words).toHaveLength(2);
  await phrasal
    .getByRole("button", { name: "Öbek fiiller · Kelimeleri gizle" })
    .click();
  await expect(
    phrasal.getByText("look after · Öbek fiil · Yeni", { exact: true }),
  ).toHaveCount(0);
  // Looking is not saving.
  expect((await saved(request)).words).toHaveLength(2);

  await phrasal
    .getByRole("button", { name: "Öbek fiiller · 38 yeni kartı ekle" })
    .click();
  await expect(
    page.getByText(
      "Öbek fiiller: 38 yeni kart eklendi, 2 kelime zaten defterinde olduğu için atlandı. Kartları “paket: öbek fiiller” etiketiyle bulabilirsin.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    phrasal.getByText("40 kelime · 0 yeni · 40 zaten defterinde", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    phrasal.getByRole("button", { name: "Öbek fiiller · Hepsi defterinde" }),
  ).toBeDisabled();

  const words = (await saved(request)).words;
  expect(words).toHaveLength(40);
  // The learner's own cards are exactly as they were.
  expect(words.find((word) => word.id === own.id)).toEqual(own);
  expect(words.find((word) => word.id === untyped.id)).toEqual(untyped);
  expect(words.filter((word) => word.word === "give up")).toHaveLength(1);
  const added = words.find((word) => word.word === "look after");
  expect(added).toMatchObject({
    meaning: "bakmak; ilgilenmek",
    type: "phrasal verb",
    example: "Can you look after my cat this weekend?",
    translation: "Bu hafta sonu kedime bakabilir misin?",
    level: "B1",
    tags: ["paket: öbek fiiller"],
  });
  expect(added.review).toBeUndefined();
  expect(added.memorization).toBeUndefined();
  expect(new Set(words.map((word) => word.id)).size).toBe(40);

  // The other packs are still offered and work the same way.
  await expect(
    page
      .getByLabel("Seyahat paketi")
      .getByText("40 kelime · 40 yeni · 0 zaten defterinde", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Hazır kelime paketlerini kapat" })
    .click();
  await page.reload();
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page.getByRole("button", { name: "Hazır kelime paketleri" }).click();
  await expect(
    page
      .getByLabel("Öbek fiiller paketi")
      .getByText("40 kelime · 0 yeni · 40 zaten defterinde", { exact: true }),
  ).toBeVisible();
});

test("imported cards work in practice, and a failed save keeps the notebook", async ({
  page,
  request,
}) => {
  await openPacks(page);
  const travel = page.getByLabel("Seyahat paketi");
  let failed = false;
  await page.route("**/api/notebook", (route) => {
    if (!failed && route.request().method() === "PUT") {
      failed = true;
      return route.fulfill({
        status: 503,
        json: { error: "Test paket kaydı hatası" },
      });
    }
    return route.continue();
  });
  const add = travel.getByRole("button", {
    name: "Seyahat · 40 yeni kartı ekle",
  });
  await add.click();
  await expect(page.getByRole("alert")).toContainText(
    /kaydedilemedi|Test paket kaydı hatası/i,
  );
  expect((await saved(request)).words).toHaveLength(2);
  await expect(
    travel.getByText("40 kelime · 40 yeni · 0 zaten defterinde", {
      exact: true,
    }),
  ).toBeVisible();

  // Trying again saves the whole pack exactly once.
  await add.click();
  await expect(page.getByText(/^Seyahat: 40 yeni kart eklendi/)).toBeVisible();
  expect((await saved(request)).words).toHaveLength(42);

  // The new cards have example sentences, so cloze practice has material.
  await page
    .getByRole("button", { name: "Hazır kelime paketlerini kapat" })
    .click();
  await page.getByRole("tab", { name: "Kelime testleri", exact: true }).click();
  await page.getByRole("tab", { name: "Boşluk doldurma", exact: true }).click();
  await expect(
    page.getByText("Bu modda çalışılacak kelime yok", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Cevabı kontrol et" }),
  ).toBeVisible();
});
