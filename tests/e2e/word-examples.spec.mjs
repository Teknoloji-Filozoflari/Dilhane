import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

const ACCENT = "rgb(168, 68, 39)";

test("examples show the card's own word in color", async ({
  page,
  request,
}) => {
  const data = notebookFixture();
  data.words = [
    {
      id: "w1",
      word: "consecutive",
      meaning: "art arda gelen",
      type: "adjective",
      synonyms: "",
      antonyms: "",
      // The typo is the point: the word must still be found.
      example: "This is the fifth consevutive weekend that I've worked.",
      translation: "",
      storyId: "",
      level: "B2",
      senses: [
        {
          meaning: "aralıksız",
          definition: "",
          example: "It rained for three consecutive days.",
          translation: "",
        },
      ],
    },
  ];
  const { revision } = await (await request.get("/api/notebook")).json();
  await request.put("/api/notebook", { data: { data, revision } });
  await page.goto("/");
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page.getByRole("button", { name: "consecutive", exact: true }).click();
  for (const [sentence, word] of [
    [/fifth consevutive weekend/, "consevutive"],
    [/three consecutive days/, "consecutive"],
  ]) {
    const text = page.getByText(sentence).first();
    await expect(text).not.toHaveCSS("color", ACCENT);
    await expect(text.getByText(word, { exact: true })).toHaveCSS(
      "color",
      ACCENT,
    );
  }
});
