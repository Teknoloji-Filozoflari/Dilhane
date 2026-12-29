import { test, expect } from "@playwright/test";
import { menuEntry } from "./fixture.mjs";

const KEY = "dilhane-appearance";
const saved = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
async function openPanel(page) {
  await (await menuEntry(page, /Görünüm/)).click();
  await expect(
    page.getByRole("heading", { name: "Görünüm", exact: true }),
  ).toBeVisible();
}
async function apply(page) {
  await Promise.all([
    page.waitForEvent("load"),
    page.getByRole("button", { name: "Uygula", exact: true }).click(),
  ]);
  await expect(page.getByTestId("backdrop")).toHaveCount(
    (await saved(page)).background === "none" ? 0 : 1,
  );
}
// The page has no color of its own until the app has drawn.
async function pageColor(page) {
  await expect(page.locator("body")).not.toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

test("color, pattern, corners and frame are applied and kept", async ({
  page,
}) => {
  await page.goto("/");
  const before = await pageColor(page);
  await openPanel(page);
  await page.getByRole("radio", { name: "Koyu", exact: true }).click();
  await page.getByRole("radio", { name: "Mavi", exact: true }).click();
  await page.getByRole("radio", { name: "Aurora", exact: true }).click();
  await page.getByRole("radio", { name: "Yuvarlak", exact: true }).click();
  await page.getByRole("radio", { name: "Kalın", exact: true }).click();
  // Nothing changes until it is applied.
  expect(await pageColor(page)).toBe(before);
  await apply(page);
  expect(await saved(page)).toMatchObject({
    mode: "dark",
    color: "#1F73C4",
    background: "aurora",
    corners: "round",
    border: "thick",
  });
  const after = await pageColor(page);
  expect(after).not.toBe(before);
  await page.reload();
  await expect(page.getByTestId("backdrop")).toBeVisible();
  expect(await pageColor(page)).toBe(after);

  await openPanel(page);
  await page.getByRole("button", { name: "Sıfırla", exact: true }).click();
  await apply(page);
  expect(await pageColor(page)).toBe(before);
});

test("an own picture becomes the background and can be removed", async ({
  page,
}) => {
  await page.goto("/");
  await openPanel(page);
  const picture = Buffer.from(
    await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 3000;
      canvas.height = 1500;
      const context = canvas.getContext("2d");
      context.fillStyle = "#2060a0";
      context.fillRect(0, 0, 3000, 1500);
      return canvas.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );
  const choose = async (file) => {
    const chooser = page.waitForEvent("filechooser");
    await page
      .getByRole("button", { name: /^(Kendi görselini seç|Görseli değiştir)$/ })
      .click();
    await (await chooser).setFiles(file);
  };
  await choose({
    name: "not.png",
    mimeType: "image/png",
    buffer: Buffer.from("text"),
  });
  await expect(page.getByRole("alert")).toContainText("açılamadı");
  await choose({ name: "sea.png", mimeType: "image/png", buffer: picture });
  await expect(page.getByRole("radio", { name: "Görselim" })).toBeChecked();
  const dim = page.getByRole("slider", { name: "Görseli soldur" });
  await expect(dim).toHaveAttribute("aria-valuenow", "75");
  await dim.focus();
  await dim.press("ArrowLeft");
  await expect(dim).toHaveAttribute("aria-valuenow", "70");
  await apply(page);
  const image = page.getByTestId("backdrop").locator("img");
  await expect(image).toHaveCount(1);
  await expect
    .poll(() => image.evaluate((node) => node.naturalWidth))
    .toBe(2560);
  expect((await saved(page)).dim).toBe(70);

  await openPanel(page);
  await page.getByRole("button", { name: "Görseli kaldır" }).click();
  await apply(page);
  const left = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("dilhane-appearance");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const count = open.result
            .transaction("photos")
            .objectStore("photos")
            .count();
          count.onsuccess = () => resolve(count.result);
        };
      }),
  );
  expect(left).toBe(0);
});

test("a color of one's own is set by dragging or by its code", async ({
  page,
}) => {
  await page.goto("/");
  await openPanel(page);
  const hue = page.getByRole("slider", { name: "Renk tonu" });
  await hue.scrollIntoViewIfNeeded();
  const box = await hue.boundingBox();
  await page.mouse.move(box.x + 5, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 4,
  });
  await page.mouse.up();
  const now = Number(await hue.getAttribute("aria-valuenow"));
  expect(Math.abs(now - 180)).toBeLessThan(8);
  const code = page.getByRole("textbox", { name: "Renk kodu" });
  await code.fill("olmaz");
  await code.fill("#7a1fa2");
  await apply(page);
  expect((await saved(page)).color).toBe("#7A1FA2");
});

test("the theme chosen in an older version is kept", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("english-desk-theme", "dark"),
  );
  await page.goto("/");
  expect(await pageColor(page)).toBe("rgb(22, 25, 30)");
});
