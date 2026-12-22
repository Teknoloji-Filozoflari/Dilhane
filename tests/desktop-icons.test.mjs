import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

// The sizes the freedesktop "hicolor" theme lists. Linux desktops look an app
// icon up only in these folders: a 1024x1024 one is installed but never found.
const HICOLOR_SIZES = [16, 22, 24, 32, 36, 48, 64, 72, 96, 128, 192, 256, 512];
const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root));

test("the Linux packages install icons that desktops can find", async () => {
  const { linux } = JSON.parse(
    await read("desktop/electron-builder.json", "utf8"),
  );
  const files = await readdir(new URL(linux.icon + "/", root));
  const sizes = [];
  for (const file of files) {
    const [, width, height] = /^(\d+)x(\d+)\.png$/.exec(file) ?? [];
    assert.ok(width, `${file}: electron-builder reads the size from the name`);
    const png = await read(`${linux.icon}/${file}`);
    assert.equal(png.toString("latin1", 1, 4), "PNG", file);
    assert.equal(png.readUInt32BE(16), Number(width), `${file} width`);
    assert.equal(png.readUInt32BE(20), Number(height), `${file} height`);
    assert.equal(width, height, file);
    assert.ok(HICOLOR_SIZES.includes(Number(width)), `${file}: not in hicolor`);
    sizes.push(Number(width));
  }
  // Menus, docks and the task switcher ask for these.
  for (const size of [16, 24, 32, 48, 64, 128, 256])
    assert.ok(sizes.includes(size), `${size}x${size} is missing`);
});

test("the window icon used by the AppImage is packed with the app", async () => {
  const main = (await read("desktop/main.mjs")).toString();
  const build = (await read("desktop/build.mjs")).toString();
  const [, icon] = /new URL\("\.\/(icons\/[^"]+)"/.exec(main) ?? [];
  assert.ok(icon, "desktop/main.mjs sets no window icon");
  assert.ok(build.includes(`"${icon}"`), `${icon} is not staged`);
  await read(`desktop/${icon}`);
});

test("the renamed desktop app keeps reading the first data folder", async () => {
  const main = (await read("desktop/main.mjs")).toString();
  const pinned = main.indexOf(
    'app.setPath("userData", join(app.getPath("appData"), "English Desk"))',
  );
  assert.ok(pinned > 0);
  assert.ok(pinned < main.indexOf("requestSingleInstanceLock"));
  const builder = JSON.parse(await read("desktop/electron-builder.json"));
  assert.equal(builder.productName, "Dilhane");
  // Updates replace the installed app only while these stay the same.
  assert.equal(builder.appId, "com.teknolojifilozoflari.englishdesk");
  assert.equal(builder.deb.packageName, "english-desk");
});
