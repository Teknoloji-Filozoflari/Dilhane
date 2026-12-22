import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore, snapshotsToPrune } from "../scripts/notebook-store.mjs";

const DAY = 86_400_000;
const notebook = (word) => ({
  version: 1,
  stories: [],
  words: word
    ? [
        {
          id: word,
          word,
          meaning: "anlam",
          type: "noun",
          synonyms: "",
          antonyms: "",
          example: "",
          translation: "",
          storyId: "",
        },
      ]
    : [],
  grammar: [],
});
const name = (time, index = 0) =>
  `${time}-00000000-0000-4000-8000-${String(index).padStart(12, "0")}.json`;
async function directory(t) {
  const path = await mkdtemp(join(tmpdir(), "english-desk-snapshots-"));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

test("pruning keeps the newest copies and one copy per recent day", () => {
  const now = Date.UTC(2026, 11, 8, 12);
  // 60 copies today, one copy on each of the previous 40 days.
  const names = [
    ...Array.from({ length: 60 }, (_, i) => name(now - i * 60_000, i)),
    ...Array.from({ length: 40 }, (_, i) => name(now - (i + 1) * DAY, 100 + i)),
    "corrupt-1700000000000-x.json",
    "notes.txt",
  ];
  const removed = new Set(
    snapshotsToPrune(names, now, { recent: 50, days: 30 }),
  );
  // Ten oldest copies of today go: today already has a kept copy.
  for (let i = 50; i < 60; i++)
    assert.ok(removed.has(name(now - i * 60_000, i)));
  // Copies within the last 30 days are each the only copy of their day.
  for (let i = 0; i < 29; i++)
    assert.ok(!removed.has(name(now - (i + 1) * DAY, 100 + i)));
  // Older copies outside both windows go.
  assert.ok(removed.has(name(now - 40 * DAY, 139)));
  // Files that are not automatic copies are never touched.
  assert.ok(!removed.has("corrupt-1700000000000-x.json"));
  assert.ok(!removed.has("notes.txt"));
});

test("saves keep a bounded number of automatic copies", async (t) => {
  const path = await directory(t);
  let clock = Date.UTC(2026, 11, 8, 9);
  const store = createStore(path, { now: () => clock++, snapshotInterval: 0 });
  let revision = null;
  for (let i = 0; i < 70; i++)
    revision = (await store.save(notebook(`w${i}`), revision)).revision;
  const copies = (await readdir(join(path, "backups"))).filter((f) =>
    f.endsWith(".json"),
  );
  assert.equal(copies.length, 50);
  const listed = await store.listSnapshots();
  assert.equal(listed.length, 50);
  assert.ok(listed[0].createdAt >= listed[49].createdAt);
});

test("restoring a copy keeps the current notebook as a new copy", async (t) => {
  const path = await directory(t);
  let clock = Date.UTC(2026, 11, 8, 9);
  const store = createStore(path, { now: () => clock++ });
  let { revision } = await store.save(notebook("first"), null);
  ({ revision } = await store.save(notebook("second"), revision));
  const [copy] = await store.listSnapshots();
  await assert.rejects(store.restoreSnapshot(copy.id, "stale"), {
    status: 409,
  });
  const restored = await store.restoreSnapshot(copy.id, revision);
  assert.equal(restored.data.desks.en.words[0].word, "first");
  assert.equal((await store.read()).data.desks.en.words[0].word, "first");
  assert.equal((await store.listSnapshots()).length, 2);
  await assert.rejects(store.restoreSnapshot("../notebook", null), {
    status: 404,
  });
});

test("a corrupt database can be recovered from a copy and is preserved", async (t) => {
  const path = await directory(t);
  let clock = Date.UTC(2026, 11, 8, 9);
  let store = createStore(path, { now: () => clock++ });
  let { revision } = await store.save(notebook("kept"), null);
  await store.save(notebook("later"), revision);
  store.close();
  for (const suffix of ["-wal", "-shm"])
    await rm(join(path, "notebook.sqlite" + suffix), { force: true });
  await writeFile(join(path, "notebook.sqlite"), "this is not a database");
  store = createStore(path, { now: () => clock++ });
  await assert.rejects(store.read());
  const [copy] = await store.listSnapshots();
  const restored = await store.restoreSnapshot(copy.id, null);
  assert.equal(restored.data.desks.en.words[0].word, "kept");
  assert.equal((await store.read()).data.desks.en.words[0].word, "kept");
  const files = await readdir(join(path, "backups"));
  assert.ok(files.some((f) => /^corrupt-.*\.sqlite$/.test(f)));
  store.close();
});

test("a corrupt notebook.json from an earlier version is preserved on recovery", async (t) => {
  const path = await directory(t);
  let clock = Date.UTC(2026, 11, 8, 9);
  const store = createStore(path, { now: () => clock++ });
  await mkdir(join(path, "backups"), { recursive: true });
  await writeFile(
    join(path, "backups", name(clock - 1000)),
    JSON.stringify(notebook("old")),
  );
  await writeFile(join(path, "notebook.json"), "{ broken");
  await assert.rejects(store.read());
  const [copy] = await store.listSnapshots();
  await store.restoreSnapshot(copy.id, null);
  assert.equal((await store.read()).data.desks.en.words[0].word, "old");
  const files = await readdir(join(path, "backups"));
  assert.ok(files.some((f) => /^corrupt-.*\.json$/.test(f)));
  store.close();
});
