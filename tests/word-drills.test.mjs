import test from "node:test";
import assert from "node:assert/strict";
import {
  DRILL_ROUND,
  drillRound,
  drillWords,
  formCorrect,
  formQuestions,
  formsTag,
  verbFormsOf,
} from "../src/word-drills.ts";
import { practiceModes } from "../src/word-practice.ts";

const noun = (word, article) => ({
  id: word,
  word,
  type: "noun",
  noun: { article, plural: "" },
});
const gehen = {
  id: "gehen",
  word: "gehen",
  type: "verb",
  verbForms: {
    base: "gehen",
    past: "ging",
    participle: "gegangen",
    regularity: "irregular",
    present: "geht",
    auxiliary: "sein",
  },
};
const verb = (word, type = "verb") => ({ id: word, word, type });

test("verbs are shown with their forms", () => {
  assert.equal(formsTag(gehen, "de"), "geht · ging · ist gegangen");
  assert.equal(formsTag(verb("go"), "en"), "went · gone");
  assert.equal(
    formsTag(verb("give up", "phrasal verb"), "en"),
    "gave up · given up",
  );
  assert.equal(formsTag(noun("Bahnhof", "der"), "de"), "");
});

test("forms are never guessed", () => {
  assert.equal(verbFormsOf(verb("flabbergast"), "en"), null);
  // "went" is a form, not a verb of its own.
  assert.equal(verbFormsOf(verb("went"), "en"), null);
  assert.equal(verbFormsOf(verb("run", "noun"), "en"), null);
  assert.equal(verbFormsOf(verb("bringen"), "de"), null);
  assert.equal(verbFormsOf(verb("go"), "es"), null);
});

test("the forms on the card win over the built-in table", () => {
  const card = {
    ...verb("get"),
    verbForms: { base: "get", past: "got", participle: "got", regularity: "" },
  };
  assert.equal(formsTag(card, "en"), "got · got");
});

test("typed forms accept spelling variants but not another form", () => {
  assert.ok(formCorrect(" Went ", "went", "en"));
  assert.ok(formCorrect("was", "was / were", "en"));
  assert.ok(formCorrect("were/was", "was / were", "en"));
  assert.ok(!formCorrect("been", "was / were", "en"));
  assert.ok(!formCorrect("was / been", "was / were", "en"));
  assert.ok(!formCorrect("", "went", "en"));
  assert.ok(!formCorrect(" / ", "went", "en"));
});

test("the helper verb may be left out but not be wrong", () => {
  const [past, perfect] = formQuestions(gehen, "de");
  assert.equal(past.answer, "ging");
  assert.equal(perfect.answer, "ist gegangen");
  assert.ok(formCorrect("er ging", past.answer, "de"));
  assert.ok(formCorrect("gegangen", perfect.answer, "de"));
  assert.ok(formCorrect("er ist gegangen", perfect.answer, "de"));
  assert.ok(!formCorrect("hat gegangen", perfect.answer, "de"));
  assert.ok(formCorrect("hat geschlossen", "hat geschlossen", "de"));
  assert.ok(formCorrect("ass", "aß", "de"));
});

test("a drill takes only words that have what it asks", () => {
  const words = [noun("Bahnhof", "der"), noun("Leute", ""), gehen];
  assert.deepEqual(
    drillWords(words, "article", "de").map((word) => word.id),
    ["Bahnhof"],
  );
  assert.deepEqual(
    drillWords(words, "forms", "de").map((word) => word.id),
    ["gehen"],
  );
});

test("a round is a random draw without repeats", () => {
  const words = Array.from({ length: 30 }, (_, i) => ({ id: String(i) }));
  const round = drillRound(words, () => 0.5);
  assert.equal(round.length, DRILL_ROUND);
  assert.equal(new Set(round).size, DRILL_ROUND);
  assert.deepEqual(drillRound([]), []);
});

test("each language offers the drills it can fill", () => {
  const offered = (inflection) =>
    practiceModes(inflection)
      .map(([key]) => key)
      .filter((key) => ["article", "forms"].includes(key));
  assert.deepEqual(offered("de"), ["article", "forms"]);
  assert.deepEqual(offered("en"), ["forms"]);
  assert.deepEqual(offered("none"), []);
});
