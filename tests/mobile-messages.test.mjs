import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parsePageMessage } from "../src/mobile/messages.ts";

const parse = (value) => parsePageMessage(JSON.stringify(value));

test("the app does only what a page may ask for", () => {
  assert.deepEqual(parse({ type: "ready", extra: 1 }), { type: "ready" });
  assert.deepEqual(parse({ type: "connection" }), { type: "connection" });
  assert.deepEqual(parse({ type: "back" }), { type: "back", handled: false });
  assert.deepEqual(parse({ type: "speak", text: "quiet", rate: 99 }), {
    type: "speak",
    text: "quiet",
    rate: 0.9,
    language: "en-US",
  });
  const german = { type: "speak", text: "ruhig", rate: 1, language: "de-DE" };
  assert.deepEqual(parse(german), german);
  assert.equal(parse({ ...german, language: "de; x" }).language, "en-US");
  for (const value of [null, 5, {}, { type: "open" }, { type: "speak" }])
    assert.equal(parse(value), null);
  assert.equal(parsePageMessage("{"), null);
});

test("a whole story can be read aloud and stopped", () => {
  assert.deepEqual(parse({ type: "stop", extra: 1 }), { type: "stop" });
  const story = "The garden is quiet. ".repeat(5_000);
  assert.equal(parse({ type: "speak", text: story, rate: 1 }).text, story);
  const endless = parse({ type: "speak", text: "a".repeat(600_000), rate: 1 });
  assert.ok(endless === null || endless.text.length <= 500_000);
});

test("a file from the page keeps a safe name", () => {
  const file = (name, base64 = "YQ==", mime = "text/csv") =>
    parse({ type: "file", name, mime, base64 });
  assert.equal(file("kelimeler ığ.csv").name, "kelimeler ığ.csv");
  assert.equal(file("../../data/x.csv").name, "_.._data_x.csv");
  assert.equal(file("..."), null);
  assert.equal(file("a.csv", "<script>"), null);
  assert.equal(file("a.csv", "YQ==", "x; y").mime, "application/octet-stream");
});

test("the privacy policy the app opens is in the repository", async () => {
  const shell = await readFile(
    new URL("../src/shell.ts", import.meta.url),
    "utf8",
  );
  const [, path] = /\/Dilhane\/blob\/main\/([\w./-]+)/.exec(shell);
  const policy = await readFile(new URL(`../${path}`, import.meta.url), "utf8");
  const { expo } = JSON.parse(
    await readFile(new URL("../app.json", import.meta.url), "utf8"),
  );
  assert.ok(policy.includes(expo.android.package));
});

test("the Android version number follows the app version", async () => {
  const read = async (path) =>
    JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));
  const { expo } = await read("app.json");
  const { version } = await read("package.json");
  assert.equal(expo.version, version);
  const [major, minor, patch] = version.split(".").map(Number);
  assert.equal(expo.android.versionCode, major * 10_000 + minor * 100 + patch);
});
