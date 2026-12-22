import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

// Both were found by running the packaged app, which the unit tests cannot do.
test("Linux builds reach the system's voices", async () => {
  const main = await read("desktop/main.mjs");
  assert.match(main, /appendSwitch\("enable-speech-dispatcher"\)/);
  const { deb } = JSON.parse(await read("desktop/electron-builder.json"));
  assert.ok(deb.recommends.includes("speech-dispatcher-espeak-ng"));
  // Setting the list replaces electron-builder's own default entry.
  assert.ok(deb.recommends.includes("libappindicator3-1"));
  assert.match(await read("packaging/nix/package.nix"), /speechd/);
});

test("no spell-check dictionary is downloaded at start", async () => {
  const main = await read("desktop/main.mjs");
  const off = main.indexOf("setSpellCheckerLanguages([])");
  assert.ok(off > 0 && off < main.indexOf("await createWindow()"));
});
