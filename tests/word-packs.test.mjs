import test from "node:test";
import assert from "node:assert/strict";
import { emptyNotebook } from "../src/backup-core.ts";
import { isLevel, validateNotebook, wordLevel } from "../src/model.ts";
import { wordTypeKey, WORD_TYPES } from "../src/word-types.ts";
import { clozeExamples } from "../src/word-practice.ts";
import { validateWordTags } from "../src/word-context.ts";
import {
  WORD_PACKS,
  applyPackImport,
  findPack,
  packStatus,
  planPackImport,
} from "../src/word-packs.ts";

const notebook = (words = []) => ({ ...emptyNotebook(), words });
const card = (word, type = "", extra = {}) => ({
  id: `own-${word}`,
  word,
  meaning: "benim anlamım",
  type,
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
let sequence = 0;
const makeId = () => `pack-${++sequence}`;
const asWord = (entry) => ({
  id: entry.word,
  storyId: "",
  synonyms: "",
  antonyms: "",
  ...entry,
});
const pack = (id) => findPack(id);

test("there are six packs with distinct ids, tags and plenty of words", () => {
  assert.equal(WORD_PACKS.length, 6);
  assert.equal(new Set(WORD_PACKS.map((item) => item.id)).size, 6);
  assert.equal(new Set(WORD_PACKS.map((item) => item.tag)).size, 6);
  for (const item of WORD_PACKS) {
    assert.ok(item.title.trim() && item.description.trim(), item.id);
    assert.ok(isLevel(item.level), item.id);
    assert.deepEqual(validateWordTags([item.tag]), [item.tag], item.id);
    assert.ok(item.words.length >= 36 && item.words.length <= 60, item.id);
  }
  assert.equal(findPack("travel").title, "Seyahat");
  assert.equal(findPack("nope"), undefined);
});

test("every entry is complete, tidy and written once across all packs", () => {
  const known = new Set(WORD_TYPES.map(([type]) => type));
  const seen = new Map();
  for (const item of WORD_PACKS)
    for (const entry of item.words) {
      const where = `${item.id}/${entry.word}`;
      for (const field of ["word", "type", "meaning", "example", "translation"])
        assert.equal(
          entry[field],
          entry[field].trim(),
          `${where}: ${field} has stray spaces`,
        );
      assert.ok(entry.word && entry.meaning, where);
      assert.ok(entry.example.length <= 160, `${where}: example too long`);
      assert.ok(entry.translation.length <= 160, where);
      assert.ok(known.has(entry.type), `${where}: unknown type`);
      assert.notEqual(wordTypeKey(entry.type), "other", where);
      // Meanings are checked in the written test as a list of alternatives:
      // brackets and slashes would make them uncertain answers.
      assert.doesNotMatch(entry.meaning, /[()/\n]/, `${where}: meaning`);
      assert.match(entry.translation, /[.!?]$/, `${where}: translation end`);
      assert.match(entry.example, /[.!?]$/, `${where}: example end`);
      const key = entry.word.toLocaleLowerCase("en").replace(/\s+/g, " ");
      assert.equal(
        seen.get(key),
        undefined,
        `${where} also in ${seen.get(key)}`,
      );
      seen.set(key, item.id);
    }
});

test("every example holds the word itself, so cloze and dictation work", () => {
  for (const item of WORD_PACKS)
    for (const entry of item.words) {
      const examples = clozeExamples(asWord(entry));
      assert.ok(
        examples.length >= 1 && examples[0].original === entry.example,
        `${item.id}/${entry.word}: "${entry.example}"`,
      );
    }
});

test("a pack imports into an empty notebook as valid, tagged, levelled cards", () => {
  for (const item of WORD_PACKS) {
    const data = notebook();
    const plan = planPackImport(data, item);
    assert.equal(plan.added, item.words.length, item.id);
    assert.equal(plan.invalid + plan.skipped + plan.matched, 0, item.id);
    const result = applyPackImport(data, item, makeId);
    assert.equal(result.added, item.words.length);
    assert.equal(result.present, 0);
    assert.equal(result.data.words.length, item.words.length);
    assert.equal(
      new Set(result.data.words.map((word) => word.id)).size,
      item.words.length,
    );
    for (const [position, saved] of result.data.words.entries()) {
      const source = item.words[position];
      assert.equal(saved.word, source.word);
      assert.equal(saved.meaning, source.meaning);
      assert.equal(saved.example, source.example);
      assert.equal(saved.translation, source.translation);
      assert.equal(saved.type, source.type);
      assert.deepEqual(saved.tags, [item.tag]);
      assert.equal(wordLevel(saved, []), item.level);
      // New cards: no review history, not in the memorisation list.
      assert.equal(saved.review, undefined);
      assert.equal(saved.memorization, undefined);
    }
    assert.doesNotThrow(() => validateNotebook(result.data));
  }
});

test("cards the learner already has are skipped and never changed", () => {
  const mine = [
    card("give up", "phrasal verb", {
      meaning: "pes etmek",
      level: "B2",
      tags: ["benim"],
      answerHistory: [
        {
          id: "a1",
          day: "2026-10-02",
          outcome: "good",
          activity: "review",
          engine: "legacy",
        },
      ],
      memorization: { addedOn: "2026-10-01", reviews: [] },
    }),
    // No type yet: still the same word.
    card("wake up", ""),
    // Another type is a different card, so "book" (noun) does not block it.
    card("sit down", "verb"),
  ];
  const phrasal = pack("phrasal-verbs");
  const before = JSON.parse(JSON.stringify(mine));
  const data = notebook(mine);
  const status = packStatus(data, phrasal);
  assert.equal(status.total, 40);
  // "sit down" is saved as a verb and the pack calls it a phrasal verb: the
  // existing rule keeps known different types apart, so it still counts as new.
  assert.equal(status.present, 2);
  assert.equal(status.fresh, 38);
  const result = applyPackImport(data, phrasal, makeId);
  assert.equal(result.added, 38);
  assert.equal(result.present, 2);
  assert.equal(result.data.words.length, 3 + 38);
  assert.deepEqual(
    result.data.words.slice(0, 3).map(({ id, word, meaning }) => ({
      id,
      word,
      meaning,
    })),
    before.map(({ id, word, meaning }) => ({ id, word, meaning })),
  );
  assert.deepEqual(result.data.words.slice(0, 3), before);
  // The learner's own list was not touched.
  assert.deepEqual(mine, before);
});

test("matching ignores case and spacing, and a second import adds nothing", () => {
  const travel = pack("travel");
  const data = notebook([
    card("  BOARDING   pass ", "noun"),
    card("Passport", "Noun"),
  ]);
  assert.equal(packStatus(data, travel).present, 2);
  const first = applyPackImport(data, travel, makeId);
  assert.equal(first.added, 38);
  const second = applyPackImport(first.data, travel, makeId);
  assert.equal(second.added, 0);
  assert.equal(second.present, 40);
  assert.deepEqual(second.data.words, first.data.words);
  assert.equal(packStatus(first.data, travel).fresh, 0);
});

test("packs can be added one after another without duplicates", () => {
  let data = notebook();
  let total = 0;
  for (const item of WORD_PACKS) {
    const result = applyPackImport(data, item, makeId);
    assert.equal(result.added, item.words.length, item.id);
    total += item.words.length;
    data = result.data;
  }
  assert.equal(data.words.length, total);
  assert.equal(new Set(data.words.map((word) => word.id)).size, total);
});

test("the pack plan is made again for the notebook that is being saved", () => {
  const travel = pack("travel");
  const stale = notebook();
  const planned = packStatus(stale, travel);
  assert.equal(planned.fresh, 40);
  // A card was added in the meantime: applying does not add it a second time.
  const changed = notebook([card("passport", "noun")]);
  const result = applyPackImport(changed, travel, makeId);
  assert.equal(result.added, 39);
  assert.equal(result.data.words.length, 40);
});

test("the collection size limit is kept", () => {
  const filler = Array.from({ length: 9990 }, (_, index) =>
    card(`filler-${index}`, "noun"),
  );
  assert.throws(
    () => planPackImport(notebook(filler), pack("travel")),
    /10\.000/,
  );
});
