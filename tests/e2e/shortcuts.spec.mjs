import { test, expect } from "@playwright/test";
import { notebookFixture, savedNotebook } from "./fixture.mjs";
test.use({ timezoneId: "Europe/Istanbul" });
const now = new Date("2026-10-19T12:00:00+03:00");
const card = {
  id: "shortcut",
  word: "give up",
  meaning: "vazgeçmek",
  type: "phrasal verb",
  synonyms: "",
  antonyms: "",
  example: "Do not give up.",
  translation: "Vazgeçme.",
  definition: "To stop trying.",
  storyId: "",
  memorization: { addedOn: "2026-10-18", learnedOn: "2026-10-18", reviews: [] },
};
async function saved(request) {
  return (await savedNotebook(request)).data.words[0];
}

test("keyboard shortcuts flip a practice card and save the answer", async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name.includes("mobile"), "desktop keyboard only");
  const { revision } = await savedNotebook(request);
  const data = notebookFixture();
  data.words = [card];
  await request.put("/api/notebook", { data: { data, revision } });
  await page.clock.install({ time: now });
  await page.goto("/");
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page.getByRole("tab", { name: "Kelime testleri", exact: true }).click();
  await page.getByRole("tab", { name: "Klasik kart", exact: true }).click();
  await expect(page.getByText("Kısayol: Boşluk veya Enter")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(
    page.getByText("To stop trying.", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("3");
  await expect
    .poll(async () => (await saved(request)).memorization.reviews)
    .toEqual(["2026-10-19"]);
});
