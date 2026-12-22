import test from "node:test";
import assert from "node:assert/strict";
import { validateNotebook } from "../src/model.ts";
import { MergeConflict, mergeDocuments } from "../src/notebook-merge.ts";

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
const notebook = (extra = {}) =>
  validateNotebook({
    version: 1,
    stories: [],
    words: [word("a"), word("b"), word("c")],
    grammar: [],
    storyNotes: [],
    ...extra,
  });
const ids = (list) => list.map((item) => item.id).join(" ");

test("records added on two devices are both kept, at the end they were added to", () => {
  const base = notebook();
  const mine = notebook({ words: [word("new-here"), ...base.words] });
  const theirs = notebook({ words: [...base.words, word("new-there")] });
  assert.equal(
    ids(mergeDocuments(base, mine, theirs).words),
    "new-here a b c new-there",
  );
  const appended = notebook({ words: [...base.words, word("new-here")] });
  assert.equal(
    ids(mergeDocuments(base, appended, theirs).words),
    "a b c new-there new-here",
  );
});

test("edits to different records and different settings are combined", () => {
  const base = notebook({ studyPreferences: { dailyNewWordGoal: 5 } });
  const mine = {
    ...base,
    words: [word("a", { meaning: "bir" }), word("b"), word("c")],
  };
  const theirs = notebook({
    words: [word("a"), word("b", { meaning: "iki" }), word("c")],
    grammar: [{ id: "g", title: "Not", body: "Metin" }],
    studyPreferences: { dailyNewWordGoal: 9 },
  });
  const merged = validateNotebook(mergeDocuments(base, mine, theirs));
  assert.deepEqual(
    merged.words.map((item) => item.meaning),
    ["bir", "iki", ""],
  );
  assert.equal(merged.grammar.length, 1);
  assert.equal(merged.studyPreferences.dailyNewWordGoal, 9);
});

test("a deletion carries over, but never discards the other side's edit", () => {
  const base = notebook();
  const deleted = notebook({ words: [word("a"), word("c")] });
  const edited = notebook({
    words: [word("a"), word("b", { meaning: "iki" }), word("c")],
  });
  const elsewhere = notebook({ words: [...base.words, word("d")] });
  assert.equal(ids(mergeDocuments(base, deleted, elsewhere).words), "a c d");
  assert.equal(ids(mergeDocuments(base, elsewhere, deleted).words), "a c d");
  assert.throws(() => mergeDocuments(base, deleted, edited), MergeConflict);
  assert.throws(() => mergeDocuments(base, edited, deleted), MergeConflict);
});

test("one record changed differently on both sides is a conflict, alike is not", () => {
  const base = notebook();
  const change = (meaning) =>
    notebook({ words: [word("a", { meaning }), word("b"), word("c")] });
  assert.throws(
    () => mergeDocuments(base, change("bir"), change("tek")),
    /Aynı kayıt başka bir cihazda/,
  );
  assert.equal(
    mergeDocuments(base, change("bir"), change("bir")).words[0].meaning,
    "bir",
  );
  // Different fields of one record are not mixed either.
  const typed = notebook({
    words: [word("a", { type: "noun" }), word("b"), word("c")],
  });
  assert.throws(
    () => mergeDocuments(base, change("bir"), typed),
    MergeConflict,
  );
});

test("parts only one side has are kept", () => {
  const base = notebook();
  const learning = { grammarHistory: [], mistakeHistory: [], weekly: [] };
  const mine = notebook({
    exams: { tests: [], attempts: [], topics: [{ id: "x", title: "X" }] },
  });
  const theirs = notebook({ learning });
  const merged = validateNotebook(mergeDocuments(base, mine, theirs));
  assert.equal(merged.exams.topics.length, 1);
  assert.deepEqual(merged.learning, learning);
});
