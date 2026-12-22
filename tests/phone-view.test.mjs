import test from "node:test";
import assert from "node:assert/strict";
import { houseWindows, MAX_WINDOWS } from "../src/house.ts";
import { nextStudy } from "../src/next-study.ts";
import { speechParts } from "../src/speech-parts.ts";

test("the house has a window per task, at most ten", () => {
  const lit = (total, done) => houseWindows(total, done).lit;
  assert.equal(houseWindows(4, 0).windows, 4);
  assert.equal(houseWindows(10, 0).windows, 10);
  assert.equal(houseWindows(37, 0).windows, MAX_WINDOWS);
  assert.deepEqual([lit(4, 0), lit(4, 1), lit(4, 3)], [0, 1, 3]);
  // More tasks than windows: lit in proportion.
  assert.deepEqual([lit(40, 3), lit(40, 4), lit(40, 20)], [0, 1, 5]);
});

test("the house is bright only when everything is done", () => {
  assert.deepEqual(houseWindows(100, 99), {
    windows: 10,
    lit: 9,
    complete: false,
  });
  assert.deepEqual(houseWindows(3, 3), { windows: 3, lit: 3, complete: true });
  assert.equal(houseWindows(3, 5).lit, 3);
  assert.deepEqual(houseWindows(0, 0), {
    windows: 10,
    lit: 10,
    complete: true,
  });
});

const now = new Date(2026, 9, 19, 12).getTime();
const day = 86_400_000;
const review = (days) => ({
  due: now + days * day,
  interval: 3,
  repetitions: 2,
  stability: 3,
  difficulty: 5,
  lastReview: now - 3 * day,
});
test("a list row says when a word comes up next", () => {
  const next = (word) => nextStudy(word, now);
  assert.equal(next({}), "");
  assert.equal(next({ review: review(0) }), "bugün");
  assert.equal(next({ review: review(-9) }), "bugün");
  assert.equal(next({ review: review(1) }), "yarın");
  assert.equal(next({ review: review(12) }), "12 gün");
  const plan = (learnedOn, reviews = []) => ({
    memorization: { addedOn: "2026-10-10", learnedOn, reviews },
  });
  assert.equal(next(plan(undefined)), "yeni");
  assert.equal(next(plan("2026-10-18")), "bugün");
  assert.equal(next(plan("2026-10-19")), "yarın");
  // The nearer of the two plans counts.
  assert.equal(next({ ...plan("2026-10-19"), review: review(5) }), "yarın");
});

test("a long story is spoken in parts without losing a word", () => {
  const text = `${"Jonas wartet. Der Zug kommt „bald“! ".repeat(40)}Ende`;
  const parts = speechParts(text, 200);
  assert.ok(parts.length > 3);
  assert.ok(parts.every((part) => part.length <= 200));
  assert.equal(parts.join(" "), text);
  assert.ok(parts.slice(0, -1).every((part) => /[.!?]$/.test(part)));
  assert.deepEqual(speechParts("  one\n\ntwo. ", 200), ["one two."]);
  assert.deepEqual(speechParts(" \n", 200), []);
  // A sentence longer than a part ends at a space, a word at the limit.
  assert.deepEqual(speechParts("aaa bbb ccc", 7), ["aaa bbb", "ccc"]);
  assert.deepEqual(speechParts("abcdefgh", 3), ["abc", "def", "gh"]);
});
