import { test, expect } from "@playwright/test";
import { notebookFixture, openPage, savedNotebook } from "./fixture.mjs";

const card = (id, word, extra = {}) => ({
  id,
  word,
  meaning: `${word} anlamı`,
  type: "adjective",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  level: "B2",
  ...extra,
});

test("synonyms and antonyms with a card open it, in both directions", async ({
  page,
  request,
}) => {
  const data = notebookFixture();
  data.words = [
    card("w1", "consecutive", {
      synonyms: "successive, sequential",
      antonyms: "discontinuous",
    }),
    card("w2", "successive"),
    card("w3", "discontinuous"),
  ];
  const { revision } = await savedNotebook(request);
  await request.put("/api/notebook", { data: { data, revision } });
  await page.goto("/");
  await openPage(page, "Kelimeler");
  await page.getByRole("button", { name: "consecutive", exact: true }).click();
  const link = (name) =>
    page.getByRole("button", { name: `${name} kartını aç`, exact: true });

  // No card, no link.
  await expect(page.getByText("sequential", { exact: true })).toBeVisible();
  await expect(link("sequential")).toHaveCount(0);
  await link("successive").click();
  await expect(page.getByText("successive anlamı").last()).toBeVisible();
  // The other card never named this one; the link is still there.
  await link("consecutive").click();
  await expect(page.getByText("consecutive anlamı").last()).toBeVisible();
  await link("discontinuous").click();
  await expect(page.getByText("discontinuous anlamı").last()).toBeVisible();
  await page.getByRole("button", { name: "← consecutive kartına dön" }).click();
  await expect(page.getByText("consecutive anlamı").last()).toBeVisible();

  // Closing forgets the way back.
  await page.getByRole("button", { name: "Kelime kartını kapat" }).click();
  await page.getByRole("button", { name: "successive", exact: true }).click();
  await expect(page.getByText("successive anlamı").last()).toBeVisible();
  await expect(page.getByRole("button", { name: /kartına dön/ })).toHaveCount(
    0,
  );
});
