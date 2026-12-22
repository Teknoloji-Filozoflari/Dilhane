import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFile, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseServerAddress } from "../src/server-address.ts";

// The installer writes next to itself, so each run gets its own copy.
async function setup(t, ...args) {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-setup-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const script = join(directory, "Sunucu-Kur.sh");
  await copyFile(new URL("../Sunucu-Kur.sh", import.meta.url), script);
  const run = (...options) =>
    new Promise((resolve) => {
      const child = execFile(
        "sh",
        [script, "--yalniz-ayar", ...options],
        (error, stdout, stderr) =>
          resolve({ code: error?.code ?? 0, stdout, stderr }),
      );
      child.stdin.end();
    });
  const env = async () => {
    const text = await readFile(join(directory, ".env"), "utf8");
    return Object.fromEntries(
      text
        .split("\n")
        .filter((line) => line && !line.startsWith("#"))
        .map((line) => [
          line.slice(0, line.indexOf("=")),
          line.slice(line.indexOf("=") + 1),
        ]),
    );
  };
  return { result: await run(...args), run, env, directory };
}
const options = {
  skip: process.platform === "win32" && "the installer is for Linux servers",
};

test(
  "a home server gets a password and its local address",
  options,
  async (t) => {
    const { result, run, env, directory } = await setup(t, "192.168.1.20");
    assert.equal(result.code, 0, result.stderr);
    const first = await env();
    assert.match(first.ENGLISH_DESK_ACCESS_TOKEN, /^[a-z2-9]{20}$/);
    assert.equal(first.ENGLISH_DESK_BIND, "0.0.0.0");
    assert.ok(result.stdout.includes(first.ENGLISH_DESK_ACCESS_TOKEN));
    // What it prints is what the apps accept.
    const address = /Adres : (.*)/.exec(result.stdout)[1];
    assert.equal(parseServerAddress(address), address);
    assert.ok(first.ENGLISH_DESK_PUBLIC_ORIGINS.split(",").includes(address));
    assert.equal((await stat(join(directory, ".env"))).mode & 0o077, 0);
    // A second run must not replace the password.
    assert.equal((await run("192.168.1.20")).code, 1);
    assert.deepEqual(await env(), first);
  },
);

test("a domain is served over https only", options, async (t) => {
  const { result, env } = await setup(t, "Defter.Ornek.com");
  assert.equal(result.code, 0, result.stderr);
  const values = await env();
  assert.equal(values.ENGLISH_DESK_DOMAIN, "defter.ornek.com");
  assert.equal(values.ENGLISH_DESK_PUBLIC_ORIGINS, "https://defter.ornek.com");
  assert.equal(values.COMPOSE_FILE, "compose.yaml:compose.https.yaml");
  // The plain http port stays on the server itself.
  assert.equal(values.ENGLISH_DESK_BIND, undefined);
});

test("unsafe or mistyped addresses write nothing", options, async (t) => {
  for (const address of ["8.8.8.8", "http://192.168.1.20", "a b", "x;reboot"]) {
    const { result, env } = await setup(t, address);
    assert.equal(result.code, 2, address);
    await assert.rejects(env(), { code: "ENOENT" }, address);
  }
});
