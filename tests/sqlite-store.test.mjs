import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  createStore,
  joinDocument,
  splitLibrary,
} from "../scripts/notebook-store.mjs";

const word = (id, extra = {}) => ({
  id,
  word: id,
  meaning: "anlam",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const notebook = (words) => ({
  version: 1,
  stories: [],
  words,
  grammar: [],
  storyNotes: [],
  audioTimings: {},
  studyPreferences: { dailyNewWordGoal: 5 },
  exams: { tests: [], attempts: [], topics: [{ id: "t", title: "Konu" }] },
});
const library = (en, more = {}) => ({
  version: 2,
  desks: { en, ...more },
});
async function directory(t) {
  const path = await mkdtemp(join(tmpdir(), "english-desk-sqlite-"));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

test("a notebook.json from an earlier version is read as is and moved into the database on the first save", async (t) => {
  const path = await directory(t);
  const legacy = notebook([word("a"), word("b")]);
  const raw = JSON.stringify(legacy);
  await writeFile(join(path, "notebook.json"), raw);
  const store = createStore(path);
  const loaded = await store.read();
  assert.deepEqual(loaded.data, library(legacy));
  assert.equal(await readFile(join(path, "notebook.json"), "utf8"), raw);
  assert.equal(existsSync(join(path, "notebook.sqlite")), false);

  const next = { ...legacy, words: [...legacy.words, word("c")] };
  const saved = await store.save(next, loaded.revision);
  assert.deepEqual(saved.data, library(next));
  assert.equal(existsSync(join(path, "notebook.json")), false);
  assert.equal(
    await readFile(join(path, "notebook.pre-sqlite.json"), "utf8"),
    raw,
  );
  // The migration always keeps a copy of the notebook as it was.
  assert.equal((await store.listSnapshots()).length, 1);
  store.close();
  const reopened = createStore(path);
  assert.deepEqual(await reopened.read(), saved);
  reopened.close();
});

test("a save writes only the records that changed and keeps their order", async (t) => {
  const path = await directory(t);
  const store = createStore(path);
  const words = Array.from({ length: 200 }, (_, i) => word(`w${i}`));
  let { revision } = await store.save(notebook(words), null);
  store.close();
  const probe = new DatabaseSync(join(path, "notebook.sqlite"));
  probe.exec(
    "CREATE TABLE touched (key TEXT); CREATE TRIGGER t AFTER UPDATE ON records BEGIN INSERT INTO touched VALUES (NEW.key); END; CREATE TRIGGER i AFTER INSERT ON records BEGIN INSERT INTO touched VALUES (NEW.key); END;",
  );
  probe.close();
  const again = createStore(path);
  const changed = notebook(
    words.map((w, i) => (i === 7 ? { ...w, meaning: "yeni" } : w)),
  );
  ({ revision } = await again.save(changed, revision));
  const check = new DatabaseSync(join(path, "notebook.sqlite"));
  const touched = check.prepare("SELECT key FROM touched").all();
  check.close();
  assert.deepEqual(
    touched.map((row) => row.key),
    ["w7"],
  );
  // Moving a record to the front keeps the order the app saved.
  const reordered = notebook([
    changed.words[199],
    ...changed.words.slice(0, 199),
  ]);
  await again.save(reordered, revision);
  assert.deepEqual(
    (await createStore(path).read()).data.desks.en.words
      .map((w) => w.id)
      .slice(0, 3),
    ["w199", "w0", "w1"],
  );
  again.close();
});

test("records without unique ids and nested collections survive a round trip", () => {
  const data = notebook([word("a")]);
  data.learning = {
    grammarHistory: [{ id: "x", at: 1 }, { id: "x", at: 2 }, { at: 3 }],
    mistakeHistory: [],
    weekly: [],
  };
  const { skeleton, rows } = splitLibrary(library(data));
  assert.deepEqual(
    rows.get("learning.grammarHistory").map((row) => row.key),
    ["x", "#1", "#2"],
  );
  const asMaps = new Map(
    [...rows].map(([name, list]) => [
      name,
      new Map(list.map((row) => [row.key, row])),
    ]),
  );
  assert.deepEqual(joinDocument(skeleton, asMaps), library(data));
});

test("an interrupted migration still reads the original notebook.json", async (t) => {
  const path = await directory(t);
  const legacy = notebook([word("kept")]);
  await writeFile(join(path, "notebook.json"), JSON.stringify(legacy));
  // An empty database file, as if the first save stopped before committing.
  new DatabaseSync(join(path, "notebook.sqlite")).close();
  const store = createStore(path);
  const loaded = await store.read();
  assert.deepEqual(loaded.data, library(legacy));
  await store.save(loaded.data, loaded.revision);
  assert.equal(existsSync(join(path, "notebook.json")), false);
  assert.deepEqual((await store.read()).data, library(legacy));
  assert.ok((await readdir(path)).includes("notebook.pre-sqlite.json"));
  store.close();
});

// What a version that knew one language left in its database.
async function singleLanguageDatabase(path, data) {
  const store = createStore(path);
  const { revision } = await store.save(data, null);
  store.close();
  const db = new DatabaseSync(join(path, "notebook.sqlite"));
  const { value } = db
    .prepare("SELECT value FROM meta WHERE key = 'skeleton'")
    .get();
  db.prepare("UPDATE meta SET value = ? WHERE key = 'skeleton'").run(
    JSON.stringify(JSON.parse(value).desks.en),
  );
  db.close();
  return revision;
}

test("a database from before there were several languages opens as English and is copied before it changes", async (t) => {
  const path = await directory(t);
  const review = { due: 1_800_000_000_000, interval: 4, repetitions: 3 };
  const old = notebook([word("a", { review }), word("b")]);
  const revision = await singleLanguageDatabase(path, old);
  const store = createStore(path);
  const loaded = await store.read();
  assert.deepEqual(loaded, { data: library(old), revision });
  assert.equal((await store.listSnapshots()).length, 0);

  const german = notebook([word("Haus")]);
  const saved = await store.save(library(old, { de: german }), revision);
  const [copy] = await store.listSnapshots();
  // In the old format, so the older version can still open it.
  assert.deepEqual(
    JSON.parse(
      await readFile(join(path, "backups", `${copy.id}.json`), "utf8"),
    ),
    old,
  );
  assert.deepEqual((await store.read()).data, library(old, { de: german }));

  // Going back to that copy must not take the German desk away.
  const restored = await store.restoreSnapshot(copy.id, saved.revision);
  assert.deepEqual(restored.data, library(old, { de: german }));
  store.close();
});

test("each language has its own rows; saving one leaves the others alone", async (t) => {
  const path = await directory(t);
  const store = createStore(path);
  const english = notebook([word("same-id")]);
  const german = notebook([word("same-id", { word: "Haus" })]);
  let { revision } = await store.save(library(english, { de: german }), null);
  const rows = () => {
    const db = new DatabaseSync(join(path, "notebook.sqlite"));
    const list = db
      .prepare("SELECT collection FROM records ORDER BY collection")
      .all();
    db.close();
    return list.map((row) => row.collection);
  };
  assert.deepEqual(rows(), ["de:words", "words"]);

  // A page of an older version, still open, knows only the English notebook.
  const changed = notebook([word("same-id", { meaning: "yeni" })]);
  ({ revision } = await store.save(changed, revision));
  assert.deepEqual((await store.read()).data, library(changed, { de: german }));

  await store.save({ version: 2, desks: { de: german } }, revision);
  assert.deepEqual(rows(), ["de:words"]);
  assert.deepEqual((await store.read()).data.desks, { de: german });
  store.close();
});
