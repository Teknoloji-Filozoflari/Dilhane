import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

test.use({ timezoneId: "Europe/Istanbul" });
const FRUIT = [
  "apple",
  "banana",
  "cherry",
  "grape",
  "lemon",
  "mango",
  "melon",
  "peach",
  "pear",
  "plum",
];
const STRANGE = ["blorf", "quenk", "dribb", "zumpt", "frelk", "wobbs", "yarnt"];
// A hundred-word story of which `missing` words are unknown to the learner.
function story(id, title, missing, extra = {}) {
  const words = Array.from({ length: 100 }, (_, i) =>
    i < missing ? STRANGE[i % STRANGE.length] : FRUIT[i % FRUIT.length],
  );
  return {
    id,
    title,
    text: words.join(" "),
    level: "A2",
    read: false,
    ...extra,
  };
}
const learnedCard = (word) => ({
  id: `card-${word}`,
  word,
  meaning: "meyve",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  memorization: {
    addedOn: "2026-10-01",
    learnedOn: "2026-10-02",
    reviews: [],
  },
});
function fixture({ learned = true } = {}) {
  const data = notebookFixture();
  data.words = learned ? FRUIT.map(learnedCard) : [];
  data.stories = [
    ...data.stories,
    story("hard", "Hard one", 40),
    story("easy", "Easy one", 1),
    story("good", "Good one", 3),
    story("stretch", "Stretch one", 8),
    story("done", "Already read", 3, { read: true }),
  ];
  return data;
}
async function seed(request, data) {
  const { revision } = await (await request.get("/api/notebook")).json();
  expect(
    (await request.put("/api/notebook", { data: { data, revision } })).ok(),
  ).toBeTruthy();
}
async function open(page) {
  await page.clock.install({ time: new Date("2026-10-21T12:00:00+03:00") });
  await page.goto("/");
  await page.getByRole("tab", { name: /01.*Hikâyeler/ }).click();
}

test("unread stories are recommended by the share of words the learner knows", async ({
  page,
  request,
}) => {
  await seed(request, fixture());
  await open(page);
  await expect(
    page.getByRole("heading", { name: "Sana uygun sıradaki hikâyeler" }),
  ).toBeVisible();
  // Closest to the comfortable target first; the read story and the eight-word
  // sample story are not judged.
  await expect(page.getByLabel(/^Tanıdık sözcük oranı:/)).toHaveText([
    "%97",
    "%99",
    "%92",
  ]);
  await expect(
    page.getByLabel("Tanıdık sözcük oranı: Good one", { exact: true }),
  ).toHaveText("%97");
  await expect(
    page.getByText(
      /Tam uygun; yeni kelimeleri bağlamdan çıkarabilirsin\. 3 farklı yeni sözcük: blorf, dribb, quenk\./,
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Öneriyi oku: Already read" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Öneriyi oku: Hard one" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Öneriyi oku: Good one", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "← Hikâyelerime dön", exact: true }),
  ).toBeVisible();
});

test("without learned words the card explains what is missing instead of guessing", async ({
  page,
  request,
}) => {
  await seed(request, fixture({ learned: false }));
  await open(page);
  await expect(
    page.getByText(/öğrenme kaydı olan kartların yok/),
  ).toBeVisible();
  await expect(page.getByLabel(/^Tanıdık sözcük oranı:/)).toHaveCount(0);
});

test("the recommendation card fits a 320 px phone", async ({
  page,
  request,
}) => {
  await seed(request, fixture());
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  const card = page.getByLabel("Tanıdık sözcük oranı: Good one", {
    exact: true,
  });
  await expect(card).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await page
    .getByRole("button", { name: "Öneriyi oku: Good one", exact: true })
    .boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
});
