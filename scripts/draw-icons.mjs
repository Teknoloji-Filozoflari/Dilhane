// Draws every icon of the app from assets/logo.svg. Run it after a change to
// the logo: node scripts/draw-icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url);
const logo = await readFile(new URL("assets/logo.svg", root), "utf8");
const without = (svg, pattern) => svg.replace(pattern, "");
// Lines on the pages turn to noise in small sizes.
const plain = without(logo, /<g id="lines"[\s\S]*?<\/g>/);
// Android cuts its own shape and may crop a third of the picture.
const foreground = without(logo, /<rect[^>]*>/).replace(
  '<g id="book">',
  '<g id="book" transform="translate(256 256) scale(.64) translate(-256 -260)">',
);
const square = logo.replace(/ rx="[^"]*"/, "");

const ICONS = [
  ["assets/app-icon.png", 1024, square],
  ["assets/app-foreground.png", 1024, foreground],
  ["assets/logo.png", 192, logo],
  ["public/favicon.png", 64, plain],
  ["desktop/icon.png", 1024, logo],
  ...[16, 24, 32, 48, 64, 128, 256, 512].map((size) => [
    `desktop/icons/${size}x${size}.png`,
    size,
    size > 32 ? logo : plain,
  ]),
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, svg] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  await writeFile(
    new URL(file, root),
    await page.screenshot({ omitBackground: true }),
  );
}
await browser.close();
console.log(`${ICONS.length} simge çizildi.`);
