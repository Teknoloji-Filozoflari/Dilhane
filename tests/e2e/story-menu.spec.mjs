import { test, expect } from "@playwright/test";
import {
  isPhone,
  notebookFixture,
  openPage,
  savedNotebook,
  settled,
  storyAction,
} from "./fixture.mjs";

const story = async (request) => (await savedNotebook(request)).data.stories[0];

test.beforeEach(async ({ page, request }, info) => {
  const { revision } = await savedNotebook(request);
  await request.put("/api/notebook", {
    data: { data: notebookFixture(), revision },
  });
  if (info.project.name.startsWith("mobile"))
    await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await openPage(page, "Hikâyeler");
  await page
    .getByRole("button", { name: "A quiet morning", exact: true })
    .click();
});

test("the story actions sit in one menu at the top right of the card", async ({
  page,
}) => {
  const trigger = page.getByRole("button", {
    name: "Hikâye menüsü",
    exact: true,
  });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByRole("button", { name: "Kelime/ifade kaydet" }),
  ).toHaveCount(0);
  await trigger.click();
  await expect(page.getByRole("menuitem")).toHaveText([
    /^Kelime\/ifade kaydet/,
    /^⚡ Tek tıkla kaydet/,
    /^İfade seç/,
    /^Cümleyi seç/,
    "Okudum",
    "Okuma görünümü",
    "Düzenle",
    "Sil",
  ]);
  const title = await page.getByText("A quiet morning").boundingBox();
  const button = await trigger.boundingBox();
  expect(button.y).toBeLessThan(title.y);
  expect(button.x).toBeGreaterThan(title.x);
  const list = await page.getByRole("menu").boundingBox();
  expect(list.x).toBeGreaterThanOrEqual(0);
  // On a phone the menu rises from the bottom edge instead.
  if (isPhone(page))
    expect(list.y + list.height).toBeLessThanOrEqual(
      page.viewportSize().height,
    );
  else
    expect(
      Math.abs(list.x + list.width - button.x - button.width),
    ).toBeLessThan(2);
  // Nothing from the card below covers the open menu.
  for (const item of await page.getByRole("menuitem").all())
    await item.click({ trial: true });
});

test("the menu follows the keyboard and closes on an outside click", async ({
  page,
}) => {
  const trigger = page.getByRole("button", {
    name: "Hikâye menüsü",
    exact: true,
  });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const item = (name) => page.getByRole("menuitem", { name, exact: true });
  if (isPhone(page)) {
    await settled(page);
    await page.keyboard.press("Tab");
    await expect(page.locator('[aria-modal="true"] :focus')).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();
    return;
  }
  await expect(item("Kelime/ifade kaydet")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(item("Sil")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(item("⚡ Tek tıkla kaydet")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("reading state and picking modes work from the menu", async ({
  page,
  request,
}) => {
  await storyAction(page, "Okudum");
  await expect(page.getByText("✓ Okundu", { exact: true })).toBeVisible();
  await expect.poll(async () => (await story(request)).read).toBe(true);
  await storyAction(page, "✓ Okundu · Geri al");
  await expect(page.getByText("✓ Okundu", { exact: true })).toHaveCount(0);

  // An active mode explains itself and can be ended without the menu.
  for (const [name, stop] of [
    ["⚡ Tek tıkla kaydet", "Tek tıkla kaydetmeyi kapat"],
    ["İfade seç", "Seçimi iptal et"],
    ["Cümleyi seç", "Cümle seçimini iptal et"],
  ]) {
    await storyAction(page, name);
    await page.getByRole("button", { name: stop, exact: true }).click();
    await expect(
      page.getByRole("button", { name: stop, exact: true }),
    ).toHaveCount(0);
  }
  await storyAction(page, "Sil");
  await expect(page.getByText(/silinsin mi/)).toBeVisible();
  expect((await story(request)).title).toBe("A quiet morning");
});
