import { test, expect } from "@playwright/test";
import { notebookFixture, storyAction } from "./fixture.mjs";

const RED = "rgb(179, 38, 30)";
const BLUE = "rgb(31, 79, 184)";
const note = async (request) =>
  (await (await request.get("/api/notebook")).json()).data.storyNotes[0];

test("the point of a note is marked in the form, the story and the note", async ({
  page,
  request,
}, info) => {
  const data = notebookFixture();
  data.stories[0].text = "Tomiko likes London. She likes tea.";
  const { revision } = await (await request.get("/api/notebook")).json();
  await request.put("/api/notebook", { data: { data, revision } });
  if (info.project.name.startsWith("mobile"))
    await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await page.getByRole("tab", { name: /01.*Hikâyeler/ }).click();
  await page
    .getByRole("button", { name: "A quiet morning", exact: true })
    .click();
  await storyAction(page, "Cümleyi seç");
  const word = (name) => page.locator('div[lang="en"]').getByText(name);
  await word("London").click();

  const pick = page.getByRole("button", { name: "likes: notun konusu" });
  await expect(pick).toHaveAttribute("aria-pressed", "false");
  await pick.focus();
  await page.keyboard.press("Enter");
  await expect(pick).toHaveAttribute("aria-pressed", "true");
  await page
    .getByLabel("Açıklaman / gramer notun *", { exact: true })
    .fill("He/she/it ile -s.");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect
    .poll(async () => (await note(request))?.focus)
    .toEqual([{ start: 7, end: 12 }]);

  await expect(word("Tomiko")).toHaveCSS("color", RED);
  await expect(word("likes").first()).toHaveCSS("color", BLUE);
  // The same word outside the note keeps its normal look.
  await expect(word("likes").last()).not.toHaveCSS("color", BLUE);
  const quote = page.getByText("“Tomiko likes London.”", { exact: true });
  await expect(quote).toHaveCSS("color", RED);
  await expect(quote.getByText("likes", { exact: true })).toHaveCSS(
    "color",
    BLUE,
  );

  await page.getByRole("button", { name: "Düzenle", exact: true }).click();
  await expect(pick).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "İşareti kaldır" }).click();
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect.poll(async () => (await note(request)).focus).toBeUndefined();
  await expect(word("Tomiko")).not.toHaveCSS("color", RED);
});
