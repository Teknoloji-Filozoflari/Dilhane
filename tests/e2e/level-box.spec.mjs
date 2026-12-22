import { test, expect } from "@playwright/test";
import {
  notebookFixture,
  openPage,
  savedNotebook,
  settled,
  storyAction,
} from "./fixture.mjs";

const TEXT =
  "The garden is quiet in the morning. Emma reads a book and drinks a cup of tea. " +
  "Her brother walks to the school with his friends. They talk about the weather and laugh. ";

test("the level estimate can be closed for good and opened from the menu", async ({
  page,
  request,
}, info) => {
  const data = notebookFixture();
  data.stories[0].text = TEXT.repeat(3);
  data.stories.push({ ...data.stories[0], id: "story-two", title: "Second" });
  const { revision } = await savedNotebook(request);
  await request.put("/api/notebook", { data: { data, revision } });
  if (info.project.name.startsWith("mobile"))
    await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const open = async (title) => {
    await openPage(page, "Hikâyeler");
    await page.getByRole("button", { name: title, exact: true }).click();
  };
  const box = page.getByText(/Tahmini seviye:/);
  const loaded = () =>
    page.waitForResponse((response) =>
      response.url().endsWith("/api/text/level"),
    );

  await open("A quiet morning");
  await expect(box).toBeVisible();
  await page
    .getByRole("button", { name: "Hikâye menüsü", exact: true })
    .click();
  await expect(
    page.getByRole("menuitem", { name: "Tahmini seviyeyi göster" }),
  ).toHaveCount(0);
  await settled(page);
  await page.keyboard.press("Escape");
  const close = page.getByRole("button", {
    name: "Tahmini seviye kutusunu kapat",
    exact: true,
  });
  const size = await close.boundingBox();
  expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  await close.click();
  await expect(box).toHaveCount(0);

  // The choice survives a reload and applies to other stories.
  await page.reload();
  const response = loaded();
  await open("Second");
  await response;
  await expect(page.getByText("Second", { exact: true })).toBeVisible();
  await expect(box).toHaveCount(0);
  await storyAction(page, "Tahmini seviyeyi göster");
  await expect(box).toBeVisible();
});
