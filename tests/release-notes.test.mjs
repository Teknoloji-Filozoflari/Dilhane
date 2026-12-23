import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { changesOf, releaseNotes } from "../scripts/release-notes.mjs";

const read = (name) => readFile(new URL(`../${name}`, import.meta.url), "utf8");
const log = `# Günlük

## [Yayınlanmamış]

## [2.0.0] - 2026-02-01

Kısa özet.

### Eklendi

- Yeni ([rehber](docs/X.md),
  [site](https://example.com)).
- Öbürü.

## [1.0.0] - 2026-01-01

### Eklendi

- İlk.

[2.0.0]: https://example.com/2
`;

test("release notes hold the downloads, the summary and that version's changes", () => {
  const notes = releaseNotes(log, "2.0.0");
  assert.match(notes, /releases\/download\/v2\.0\.0\/Dilhane-Windows\.exe\)/);
  assert.match(notes, /## Yenilikler\n\nKısa özet\.\n/);
  assert.match(notes, /blob\/v2\.0\.0\/docs\/X\.md\)/);
  assert.match(
    notes,
    /X\.md\), \[site\]\(https:\/\/example\.com\)\)\.\n- Öbürü/,
  );
  assert.doesNotMatch(notes, /İlk\./);
});

test("a version without notes or a summary is not released", () => {
  assert.throws(() => changesOf(log, "3.0.0"), /3\.0\.0/);
  assert.throws(() => releaseNotes(log, "1.0.0"), /özet/);
});

test("the versions agree and the current one can be released", async () => {
  const { version } = JSON.parse(await read("package.json"));
  assert.equal(JSON.parse(await read("package-lock.json")).version, version);
  assert.equal(JSON.parse(await read("app.json")).expo.version, version);
  assert.ok(releaseNotes(await read("CHANGELOG.md"), version));
});

test("the Google Play bundle stays out of the GitHub release", async () => {
  const android = await read(".github/workflows/android.yml");
  const release = await read(".github/workflows/release.yml");
  const [, name] = /name: (\S+)\s+path: play\//.exec(android);
  const [, prefix] = /pattern: (\S+)\*/.exec(release);
  assert.ok(!name.startsWith(prefix), name);
});

test("every download that is offered is one that is built", async () => {
  const builder = await read("desktop/electron-builder.json");
  const android = await read(".github/workflows/android.yml");
  const docker = await read(".github/workflows/docker.yml");
  const release = await read(".github/workflows/release.yml");
  const offered = new Set();
  for (const text of [await read("README.md"), releaseNotes(log, "2.0.0")])
    for (const [, name] of text.matchAll(
      /\/download\/(?:v[\d.]+\/)?([\w.-]+)/g,
    ))
      offered.add(name);
  assert.equal(offered.size, 7);
  for (const name of offered) {
    const [, base, type] = /^(Dilhane-[\w-]+)\.(.+)$/.exec(name);
    assert.ok(
      builder.includes(`"${base}.\${ext}"`) ||
        android.includes(`${base}.${type}`) ||
        docker.includes(`> ${base}.${type}`),
      `${name} is not built`,
    );
    assert.ok(release.includes(name.replace("Dilhane-", "")), name);
  }
});
