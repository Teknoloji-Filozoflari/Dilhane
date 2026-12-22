import { test, expect } from "@playwright/test";
import { notebookFixture, savedNotebook as state } from "./fixture.mjs";

async function put(request, data, keepCopy = false) {
  const { revision } = await state(request);
  const response = await request.put("/api/notebook", {
    data: { data, revision, keepCopy },
  });
  expect(response.ok()).toBeTruthy();
}

test("an automatic copy can be restored after a confirmation", async ({
  page,
  request,
}) => {
  const original = {
    ...notebookFixture(),
    words: [
      {
        id: "word-copy",
        word: "garden",
        meaning: "bahçe",
        type: "noun",
        synonyms: "",
        antonyms: "",
        example: "",
        translation: "",
        storyId: "",
      },
    ],
  };
  await put(request, original);
  await put(request, { ...original, words: [] }, true);
  await page.goto("/");
  const open = page.getByRole("button", { name: /Otomatik kopyalar/ });
  await open.click();
  await expect(page.getByText(/Son 50 kopya/)).toBeVisible();
  await page.getByRole("button", { name: "Bu kopyaya dön" }).first().click();
  await page.getByRole("button", { name: "Eminim, bu kopyaya dön" }).click();
  await expect(page.getByText(/otomatik kopyaya döndü/)).toBeVisible();
  const restored = await state(request);
  expect(restored.data.words).toMatchObject(original.words);
});
