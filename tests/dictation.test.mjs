import test from "node:test";
import assert from "node:assert/strict";
import {
  compareDictation,
  dictationKey,
  dictationWords,
  gradeDictation,
} from "../src/dictation.ts";

const word = (text) => ({
  id: text,
  word: text,
  meaning: "anlam",
  type: "verb",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
});
const statuses = (result) => result.tokens.map((token) => token.status);

test("words are taken without the punctuation around them", () => {
  assert.deepEqual(dictationWords("It’s 5 o'clock, isn't it?"), [
    "It’s",
    "5",
    "o'clock",
    "isn't",
    "it",
  ]);
  assert.deepEqual(dictationWords("  well-known — friends…"), [
    "well-known",
    "friends",
  ]);
  assert.deepEqual(dictationWords(""), []);
  assert.equal(dictationKey("It’s"), "it's");
  assert.equal(dictationKey("3"), "three");
});

test("case, punctuation and spoken numbers are not mistakes", () => {
  const result = compareDictation(
    "I have 3 cats, and they're happy.",
    "i HAVE three cats and they’re happy",
  );
  assert.equal(result.exact, true);
  assert.equal(result.accuracy, 1);
  assert.deepEqual(statuses(result), Array(7).fill("correct"));
});

test("numbers are English only; German accepts ae and ss", () => {
  assert.equal(
    compareDictation("Die Straße ist schön.", "die strasse ist schoen", "de")
      .exact,
    true,
  );
  assert.equal(
    compareDictation("Ich habe 3.", "ich habe three", "de").exact,
    false,
  );
  assert.equal(compareDictation("Tengo 3.", "tengo three", "es").exact, false);
});

test("a spelling slip is close, another word is wrong", () => {
  const slip = compareDictation("I receive letters", "I recieve letters");
  assert.deepEqual(statuses(slip), ["correct", "close", "correct"]);
  assert.equal(slip.tokens[1].typed, "recieve");
  assert.ok(Math.abs(slip.accuracy - 2.5 / 3) < 1e-9);
  assert.equal(slip.exact, false);

  const other = compareDictation("I like cats", "I like dogs");
  assert.deepEqual(statuses(other), ["correct", "correct", "wrong"]);
  assert.equal(other.tokens[2].typed, "dogs");
  // Very short words are never "close": "is" and "it" are different words.
  assert.deepEqual(statuses(compareDictation("it works", "is works")), [
    "wrong",
    "correct",
  ]);
  assert.deepEqual(statuses(compareDictation("don’t stop", "dont stop")), [
    "close",
    "correct",
  ]);
});

test("a missing or an extra word does not shift the rest", () => {
  const missing = compareDictation(
    "She is reading a book",
    "She reading a book",
  );
  assert.deepEqual(statuses(missing), [
    "correct",
    "missing",
    "correct",
    "correct",
    "correct",
  ]);
  assert.equal(missing.accuracy, 0.8);

  const extra = compareDictation(
    "She is reading a book",
    "She is really reading a book",
  );
  assert.deepEqual(statuses(extra), Array(5).fill("correct"));
  assert.deepEqual(extra.extra, ["really"]);
  assert.ok(Math.abs(extra.accuracy - 0.9) < 1e-9);
  assert.equal(extra.exact, false);

  const first = compareDictation(
    "the quick brown fox jumps over the lazy dog",
    "quick brown fox jumps over the lazy dog",
  );
  assert.equal(first.tokens[0].status, "missing");
  assert.equal(first.correct, 8);
  assert.ok(Math.abs(first.accuracy - 8 / 9) < 1e-9);
});

test("nothing typed, or nothing to type, scores zero", () => {
  const none = compareDictation("Good morning", "");
  assert.deepEqual(statuses(none), ["missing", "missing"]);
  assert.equal(none.accuracy, 0);
  assert.equal(none.exact, false);
  const empty = compareDictation("", "something");
  assert.equal(empty.accuracy, 0);
  assert.equal(empty.exact, false);
  assert.deepEqual(empty.extra, ["something"]);
});

test("the practised word decides the answer, the sentence the confidence", () => {
  const sentence = "He will never give up now.";
  const target = word("give up");
  const right = gradeDictation(target, sentence, "he will never give up now");
  assert.equal(right.target, "correct");
  assert.equal(right.evaluation, "correct");

  // The word is right but much of the sentence was not heard.
  const partial = gradeDictation(target, sentence, "give up");
  assert.equal(partial.target, "correct");
  assert.ok(partial.result.accuracy < 0.8);
  assert.equal(partial.evaluation, "uncertain");

  // A spelling slip in the word itself leaves the verdict to the learner.
  const slip = gradeDictation(target, sentence, "he will never giv up now");
  assert.equal(slip.target, "close");
  assert.equal(slip.evaluation, "uncertain");

  // A missed or different word is a miss, even when the rest is perfect.
  const missed = gradeDictation(target, sentence, "he will never now");
  assert.equal(missed.target, "wrong");
  assert.equal(missed.evaluation, "incorrect");
  const other = gradeDictation(target, sentence, "he will never go on now");
  assert.equal(other.evaluation, "incorrect");

  // A sentence that does not contain the word cannot be graded as correct.
  const stale = gradeDictation(word("banana"), sentence, sentence);
  assert.equal(stale.target, "wrong");
  assert.equal(stale.evaluation, "incorrect");
});
