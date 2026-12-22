import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isSameOrigin, LOCAL, parseConnection } from "../src/server-address.ts";

test("the notebook on this computer is the default, also when the file is damaged", () => {
  assert.deepEqual(parseConnection(null), LOCAL);
  assert.deepEqual(parseConnection(""), LOCAL);
  assert.deepEqual(parseConnection("{"), LOCAL);
  assert.deepEqual(parseConnection('{"mode":"server"}'), LOCAL);
  assert.deepEqual(
    parseConnection('{"mode":"server","origin":"http://evil.com"}'),
    LOCAL,
  );
});

test("a chosen server is remembered, and kept while working locally", () => {
  const server = { mode: "server", origin: "http://192.168.1.20:8081" };
  assert.deepEqual(parseConnection(JSON.stringify(server)), server);
  const local = { ...server, mode: "local" };
  assert.deepEqual(parseConnection(JSON.stringify(local)), local);
});

test("only the open notebook's own address counts as inside the app", () => {
  const origin = "http://192.168.1.2";
  assert.equal(isSameOrigin("http://192.168.1.2/page", origin), true);
  assert.equal(isSameOrigin("http://192.168.1.20/page", origin), false);
  assert.equal(isSameOrigin("http://192.168.1.2.evil.com/", origin), false);
  assert.equal(isSameOrigin("http://192.168.1.2@evil.com/", origin), false);
  assert.equal(isSameOrigin("not an address", origin), false);
});

test("every file the packaged window needs is copied into the app", async () => {
  const build = await readFile(
    new URL("../desktop/build.mjs", import.meta.url),
    "utf8",
  );
  const main = await readFile(
    new URL("../desktop/main.mjs", import.meta.url),
    "utf8",
  );
  for (const [, file] of main.matchAll(/"\.\/([\w./-]+\.\w+)"/g))
    assert.ok(build.includes(`"${file}"`), file);
  assert.ok(build.includes('"connection.js"'));
});
