import test from "node:test";
import assert from "node:assert/strict";
import { emptyNotebook, makeBackup } from "../src/backup-core.ts";
import { deskCodes, englishLibrary, withDesk } from "../src/library.ts";
import {
  backupLanguages,
  libraryCounts,
  makeLibraryBackup,
  parseLibraryBackup,
  planLibraryRestore,
} from "../src/library-backup.ts";
import { validateNotebook } from "../src/model.ts";

const ALL = ["stories", "words", "grammar", "exams"];
const word = (id, extra = {}) => ({
  id,
  word: id,
  meaning: "",
  type: "",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const story = (id, extra = {}) => ({
  id,
  title: id,
  text: `Text ${id}.`,
  level: "",
  read: false,
  ...extra,
});
const desk = (words, stories = []) =>
  validateNotebook({ ...emptyNotebook(), words, stories });
const library = () =>
  withDesk(
    englishLibrary(
      desk([word("house", { storyId: "s" })], [story("s", { audioId: "a" })]),
    ),
    "de",
    desk([word("Haus"), word("Baum")], [story("g")]),
  );
const wire = (value) => JSON.parse(JSON.stringify(value));
const restore = (current, backup, languages, options = {}) =>
  planLibraryRestore(
    current,
    backup,
    { sections: ALL, mode: "replace", languages, ...options },
    ["a"],
  );

test("a backup carries every language and gives each one back", () => {
  const backup = parseLibraryBackup(
    wire(makeLibraryBackup(library(), { sections: ALL, includeAudio: true })),
  );
  assert.equal(backup.version, 2);
  assert.deepEqual(backupLanguages(backup), ["en", "de"]);
  const counts = libraryCounts(backup, ["a"]);
  assert.deepEqual([counts.en.words, counts.en.audio], [1, 1]);
  assert.deepEqual([counts.de.words, counts.de.audio], [2, 0]);
  const { data, summary } = restore(null, backup, ["en", "de"]);
  assert.deepEqual(data, library());
  assert.equal(summary.added.words, 3);
  assert.equal(summary.added.stories, 2);
});

test("only the chosen languages change", () => {
  const backup = makeLibraryBackup(library(), {
    sections: ALL,
    includeAudio: false,
  });
  const current = withDesk(
    englishLibrary(desk([word("later")])),
    "fr",
    desk([word("maison")]),
  );
  const { data } = restore(current, backup, ["de"]);
  assert.deepEqual(deskCodes(data), ["en", "de", "fr"]);
  assert.equal(data.desks.en, current.desks.en);
  assert.equal(data.desks.fr, current.desks.fr);
  assert.equal(data.desks.de.words.length, 2);

  const merged = restore(data, backup, ["en", "de"], { mode: "merge" });
  assert.deepEqual(merged.data.desks.en.words.map((item) => item.id).sort(), [
    "house",
    "later",
  ]);
  assert.equal(merged.summary.skipped.words, 2);
  // With several languages a warning says which one it is about.
  assert.match(merged.warnings[0], /^Almanca: /);

  for (const languages of [undefined, [], ["fr"], ["en", "en"], ["xx"]])
    assert.throws(
      () => restore(current, backup, languages),
      /En az bir dil seç/,
    );
});

test("a backup with some sections restores just those", () => {
  const backup = parseLibraryBackup(
    wire(
      makeLibraryBackup(library(), { sections: ["words"], includeAudio: true }),
    ),
  );
  assert.equal(backup.includeAudio, false);
  assert.equal(backup.desks.de.data.stories.length, 0);
  // The English card's story is remembered by name.
  assert.equal(backup.desks.en.storyReferences[0].title, "s");
  assert.throws(() => restore(null, backup, ["de"]), /geçersiz/);
  const { data } = restore(library(), backup, ["de"], { sections: ["words"] });
  assert.equal(data.desks.de.stories.length, 1);
});

test("files from before there were several languages open as English", () => {
  const english = library().desks.en;
  for (const old of [
    makeBackup(english, { sections: ALL, includeAudio: true }),
    english,
    { version: 1, words: english.words },
  ]) {
    const backup = parseLibraryBackup(wire(old));
    assert.deepEqual(backupLanguages(backup), ["en"]);
    assert.equal(backup.desks.en.data.words[0].word, "house");
    const { data } = restore(
      withDesk(englishLibrary(desk([])), "de", desk([word("Haus")])),
      backup,
      ["en"],
      { sections: ["words"] },
    );
    assert.equal(data.desks.en.words[0].word, "house");
    assert.equal(data.desks.de.words[0].word, "Haus");
  }
});

test("a stored library, such as an automatic copy, opens as a backup", () => {
  const backup = parseLibraryBackup(wire(library()));
  assert.deepEqual(backup.sections, ALL);
  assert.deepEqual(restore(null, backup, ["en", "de"]).data, library());
});

test("damaged or newer backups are refused", () => {
  const good = wire(
    makeLibraryBackup(library(), { sections: ALL, includeAudio: false }),
  );
  for (const bad of [
    null,
    [],
    { ...good, version: 3 },
    { ...good, format: "other" },
    { ...good, sections: [] },
    { ...good, desks: {} },
    { ...good, desks: [] },
    { ...good, desks: { xx: good.desks.en } },
    { ...good, desks: { en: null } },
    { ...good, desks: { en: { data: { ...good.desks.en.data, words: 5 } } } },
  ])
    assert.throws(() => parseLibraryBackup(bad), Error, JSON.stringify(bad));
});
