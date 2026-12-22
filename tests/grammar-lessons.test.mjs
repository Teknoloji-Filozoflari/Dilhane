import test from "node:test";
import assert from "node:assert/strict";
import { emptyNotebook } from "../src/backup-core.ts";
import { isLevel, validateNotebook } from "../src/model.ts";
import { GRAMMAR_LESSONS } from "../src/grammar-lessons.ts";

const strings = (lesson) => {
  const found = [lesson.title, lesson.summary];
  for (const block of lesson.blocks) {
    found.push(block.heading, ...(block.text ?? []));
    for (const row of block.rows ?? []) {
      found.push(row.label, row.use);
      if (row.formula) found.push(row.formula);
      for (const example of row.examples) found.push(example.en, example.tr);
    }
  }
  for (const mistake of lesson.mistakes)
    found.push(mistake.wrong, mistake.right, mistake.why);
  return found;
};

test("the five lessons are present, distinct and levelled", () => {
  assert.deepEqual(
    GRAMMAR_LESSONS.map((lesson) => lesson.id),
    ["conditionals", "passive", "reported-speech", "prepositions", "articles"],
  );
  assert.equal(
    new Set(GRAMMAR_LESSONS.map((lesson) => lesson.title)).size,
    GRAMMAR_LESSONS.length,
  );
  for (const lesson of GRAMMAR_LESSONS) {
    assert.ok(isLevel(lesson.level), lesson.id);
    assert.ok(lesson.summary.length > 20, lesson.id);
  }
});

test("every lesson explains, shows formulas and examples, and lists mistakes", () => {
  for (const lesson of GRAMMAR_LESSONS) {
    assert.ok(lesson.blocks.length >= 3, `${lesson.id}: blocks`);
    const rows = lesson.blocks.flatMap((block) => block.rows ?? []);
    assert.ok(rows.length >= 3, `${lesson.id}: rows`);
    assert.ok(
      rows.some((row) => row.formula),
      `${lesson.id}: a formula`,
    );
    assert.ok(lesson.mistakes.length >= 4, `${lesson.id}: mistakes`);
    for (const block of lesson.blocks)
      assert.ok(
        block.heading.trim() && (block.text?.length || block.rows?.length),
        `${lesson.id}/${block.heading}: empty block`,
      );
    for (const row of rows)
      assert.ok(
        row.label.trim() && row.use.trim() && row.examples.length >= 1,
        `${lesson.id}/${row.label}: incomplete row`,
      );
  }
});

test("all text is tidy and every example sentence is complete", () => {
  for (const lesson of GRAMMAR_LESSONS) {
    for (const text of strings(lesson)) {
      assert.equal(text, text.trim(), `${lesson.id}: stray space in "${text}"`);
      assert.doesNotMatch(
        text,
        /\s{2,}/,
        `${lesson.id}: double space in "${text}"`,
      );
      assert.doesNotMatch(
        text,
        /TODO|lorem|\?\?/i,
        `${lesson.id}: placeholder`,
      );
    }
    for (const block of lesson.blocks)
      for (const row of block.rows ?? [])
        for (const example of row.examples) {
          assert.match(
            example.en,
            /[.!?]["”]?$/,
            `${lesson.id}: ${example.en}`,
          );
          assert.match(
            example.tr,
            /[.!?]["”]?$/,
            `${lesson.id}: ${example.tr}`,
          );
        }
  }
});

test("each mistake pairs a wrong sentence with a different, correct one", () => {
  for (const lesson of GRAMMAR_LESSONS) {
    const wrongs = lesson.mistakes.map((mistake) => mistake.wrong);
    assert.equal(new Set(wrongs).size, wrongs.length, lesson.id);
    for (const mistake of lesson.mistakes) {
      assert.notEqual(mistake.wrong, mistake.right, lesson.id);
      assert.match(mistake.wrong, /[.!?]$/, mistake.wrong);
      assert.match(mistake.right, /[.!?]$/, mistake.right);
      assert.ok(mistake.why.length > 15, `${lesson.id}: ${mistake.wrong}`);
      // A wrong sentence is never offered as a model example elsewhere.
      for (const block of lesson.blocks)
        for (const row of block.rows ?? [])
          for (const example of row.examples)
            assert.notEqual(example.en, mistake.wrong, lesson.id);
    }
  }
});

test("the note a lesson offers is a valid, short grammar note", () => {
  const titles = new Set();
  for (const lesson of GRAMMAR_LESSONS) {
    const { title, body } = lesson.note;
    assert.ok(title.trim() && title.length <= 200, lesson.id);
    assert.ok(
      body.trim() && body.length <= 1500,
      `${lesson.id}: ${body.length}`,
    );
    assert.equal(titles.has(title), false, `${lesson.id}: duplicate title`);
    titles.add(title);
    const data = {
      ...emptyNotebook(),
      grammar: [{ id: `note-${lesson.id}`, title, body }],
    };
    assert.doesNotThrow(() => validateNotebook(data), lesson.id);
  }
});

test("each note summarises the lesson it belongs to", () => {
  const needs = {
    conditionals: ["If + Past Simple, would + V1", "Unless"],
    passive: ["be + V3", "has/have been + V3"],
    "reported-speech": ["will → would", "had to"],
    prepositions: ["at", "on", "in", "since"],
    articles: ["a/an", "the", "sayılamayan"],
  };
  for (const lesson of GRAMMAR_LESSONS)
    for (const part of needs[lesson.id])
      assert.ok(
        lesson.note.body.includes(part),
        `${lesson.id}: note lacks "${part}"`,
      );
});
