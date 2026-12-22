import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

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
  level: "A1",
  ...extra,
});

test("the graph draws linked words and stories and opens them", async ({
  page,
  request,
}, info) => {
  const data = notebookFixture();
  data.words = [
    card("w1", "quiet", { synonyms: "calm", antonyms: "loud" }),
    card("w2", "calm"),
    card("w3", "loud"),
    card("w4", "purple"),
  ];
  const { revision } = await (await request.get("/api/notebook")).json();
  await request.put("/api/notebook", { data: { data, revision } });
  if (info.project.name.startsWith("mobile"))
    await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await page.getByRole("tab", { name: /02.*Kelimelerim/ }).click();
  await page.getByRole("tab", { name: "Bağlantı grafiği" }).click();
  const map = page.getByRole("img", {
    name: /Bağlantı grafiği: 4 öğe, 3 bağlantı/,
  });
  await expect(map).toBeVisible();
  await expect(page.getByText(/olmayan 1 kelime gösterilmiyor/)).toBeVisible();
  const node = (id) => map.locator(`[data-node="${id}"]`);
  await expect(map.locator("[data-node]")).toHaveCount(4);
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(fits).toBe(true);
  // Even on a small phone the whole map fits below the menu.
  await map.scrollIntoViewIfNeeded();
  await expect(map).toBeInViewport({ ratio: 1 });

  // Pick a word in the drawing and follow a link from the panel.
  await node("w:w1").click();
  await expect(page.getByRole("heading", { name: "quiet" })).toBeVisible();
  await expect(page.getByText("Eş anlamlı · 1")).toBeVisible();
  await expect(page.getByText("Zıt anlamlı · 1")).toBeVisible();
  await page.getByRole("button", { name: /^calm, kelime/ }).click();
  await page.getByRole("button", { name: "Kartı aç", exact: true }).click();
  await expect(page.getByText("calm anlamı").last()).toBeVisible();
  await page.getByRole("button", { name: "Kelime kartını kapat" }).click();

  // Zoom and drag move the map; "fit" brings it back.
  const place = async () => (await node("w:w3").boundingBox()).x;
  const start = await place();
  await page.getByRole("button", { name: "Yakınlaştır" }).click();
  expect(await place()).not.toBeCloseTo(start, 0);
  await page.getByRole("button", { name: "Tümünü sığdır" }).click();
  expect(await place()).toBeCloseTo(start, 0);
  await map.hover({ position: { x: 12, y: 12 } });
  const box = await map.boundingBox();
  await page.mouse.down();
  await page.mouse.move(box.x + 72, box.y + 42, { steps: 4 });
  await page.mouse.up();
  // The map is drawn again a moment after the pointer moves.
  await expect.poll(async () => (await place()) - start).toBeCloseTo(60, 0);
  // A drag is not a click: the selection stays.
  await expect(page.getByRole("heading", { name: "calm" })).toBeVisible();

  // Without stories only the words remain.
  await page.getByRole("radio", { name: "Gösterme" }).click();
  await expect(page.locator('[data-node^="s:"]')).toHaveCount(0);
  await expect(page.locator("[data-node]")).toHaveCount(3);
  await page.getByRole("radio", { name: "Kelimenin geçtiği hepsi" }).click();
  await page.getByLabel("Grafikte ara").fill("morning");
  await page.getByRole("button", { name: /^A quiet morning, hikâye/ }).click();
  await page.getByRole("button", { name: "Hikâyeyi aç", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Hikâye menüsü" }),
  ).toBeVisible();
});
