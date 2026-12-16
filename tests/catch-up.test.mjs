import test from "node:test";
import assert from "node:assert/strict";
import { spreadBacklog, daysToCatchUp } from "../src/catch-up.ts";
import { reviewQueue } from "../src/review-queue.ts";
import { reviewWord } from "../src/review.ts";
import { emptyNotebook } from "../src/backup-core.ts";
import { dailyStudy } from "../src/daily-study.ts";

const DAY = 86_400_000;
const now = new Date("2026-10-19T12:00:00").getTime();
const midnight = (offset) => {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() + offset);
  return day.getTime();
};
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
const overdue = (id, lastDaysAgo, extra = {}) =>
  word(id, {
    review: {
      due: now - (lastDaysAgo - 10) * DAY,
      interval: 10,
      repetitions: 3,
      stability: 10,
      difficulty: 5,
      lastReview: now - lastDaysAgo * DAY,
    },
    ...extra,
  });
// Twelve cards, the first the most forgotten.
const backlog = () =>
  Array.from({ length: 12 }, (_, index) =>
    overdue(`w${index}`, 60 - index * 2),
  );
const byId = (words) =>
  Object.fromEntries(words.map((card) => [card.id, card]));

test("the most forgotten cards stay for today and the rest follow day by day", () => {
  const words = backlog();
  const plan = spreadBacklog(words, now, 5);
  assert.equal(plan.moved, 7);
  assert.equal(plan.today, 5);
  assert.equal(plan.days, 2);
  const cards = byId(plan.words);
  for (const id of ["w0", "w1", "w2", "w3", "w4"])
    assert.equal(
      cards[id].review.due,
      words.find((c) => c.id === id).review.due,
    );
  for (const id of ["w5", "w6", "w7", "w8", "w9"])
    assert.equal(cards[id].review.due, midnight(1), id);
  for (const id of ["w10", "w11"])
    assert.equal(cards[id].review.due, midnight(2), id);
  // Today holds exactly the chosen amount; tomorrow the same.
  assert.equal(reviewQueue(plan.words, now).due, 5);
  // Tomorrow the five unanswered ones are still there, plus the next five.
  assert.equal(reviewQueue(plan.words, midnight(1) + 3_600_000).due, 10);
});

test("only the due date moves, so the next answer is judged on the real gap", () => {
  const old = overdue("old", 50);
  // A card saved before `lastReview` existed: the gap is derived from `due`.
  const { lastReview: _, ...bare } = old.review;
  const legacy = word("legacy", { review: bare });
  const plan = spreadBacklog([old, legacy, ...backlog()], now, 1);
  const cards = byId(plan.words);
  for (const [id, before] of [
    ["old", old],
    ["legacy", legacy],
  ]) {
    const moved = cards[id];
    assert.ok(moved.review.due > now, `${id} was postponed`);
    assert.equal(moved.review.stability, before.review.stability);
    assert.equal(moved.review.difficulty, before.review.difficulty);
    assert.equal(moved.review.interval, before.review.interval);
    assert.equal(moved.review.repetitions, before.review.repetitions);
    // Answering a day later gives the same memory as without the postponement.
    const answerAt = midnight(3);
    const expected = reviewWord(before, "good", answerAt).review;
    const actual = reviewWord(moved, "good", answerAt).review;
    assert.equal(actual.stability, expected.stability, id);
    assert.equal(actual.difficulty, expected.difficulty, id);
  }
});

test("what was already reviewed today counts, and nothing is moved earlier", () => {
  const answered = word("done-today", {
    studyActivity: { lastReviewedOn: "2026-10-19" },
    review: {
      due: now + 3 * DAY,
      interval: 3,
      repetitions: 2,
      stability: 3,
      difficulty: 5,
      lastReview: now - 60_000,
    },
  });
  const words = [answered, ...backlog()];
  const plan = spreadBacklog(words, now, 5);
  // One slot of today is already used.
  assert.equal(plan.today, 4);
  assert.equal(plan.moved, 8);
  assert.equal(byId(plan.words)["done-today"], answered);
  for (const card of plan.words)
    assert.ok(
      card.review.due >= words.find((c) => c.id === card.id).review.due,
      card.id,
    );
});

test("new, relearning and state-less cards are left alone", () => {
  const fresh = word("fresh");
  const relearn = word("relearn", {
    studyActivity: { lastReviewedOn: "2026-10-19" },
    review: {
      due: now - 60_000,
      interval: 0,
      repetitions: 0,
      stability: 1,
      difficulty: 7,
      lastReview: now - 11 * 60_000,
    },
  });
  const stateless = word("stateless", {
    review: { due: now - DAY, interval: 20, repetitions: 4 },
  });
  const words = [fresh, relearn, stateless, ...backlog()];
  const plan = spreadBacklog(words, now, 3);
  const cards = byId(plan.words);
  assert.equal(cards.fresh, fresh);
  assert.equal(cards.relearn, relearn);
  assert.equal(cards.stateless, stateless);
  // The relearning card already used one of today's three places.
  assert.equal(plan.moved, 10);
  assert.equal(plan.today, 2);
});

test("nothing to spread leaves the cards as they were", () => {
  const few = backlog().slice(0, 3);
  const plan = spreadBacklog(few, now, 5);
  assert.equal(plan.words, few);
  assert.equal(plan.moved, 0);
  assert.equal(plan.days, 0);
  assert.equal(plan.today, 3);
  // Applying the plan twice changes nothing more.
  const once = spreadBacklog(backlog(), now, 5);
  const twice = spreadBacklog(once.words, now, 5);
  assert.equal(twice.moved, 0);
  assert.equal(twice.words, once.words);
});

test("a nonsense amount or an endless backlog is refused", () => {
  for (const bad of [0, -1, 1.5, 1001, NaN, "5"])
    assert.throws(() => spreadBacklog(backlog(), now, bad), /Günlük tekrar/);
  const huge = Array.from({ length: 400 }, (_, index) =>
    overdue(`h${index}`, 30 + (index % 20)),
  );
  assert.throws(() => spreadBacklog(huge, now, 1), /eritmek/);
  assert.equal(spreadBacklog(huge, now, 5).days, 79);
  assert.equal(daysToCatchUp(400, 50), 8);
  assert.equal(daysToCatchUp(0, 50), 0);
  assert.equal(daysToCatchUp(10, 0), 0);
});

test("the plan reports a spread backlog as waiting for its day", () => {
  const plan = spreadBacklog(backlog(), now, 5);
  const notebook = { ...emptyNotebook(), words: plan.words };
  const today = dailyStudy(notebook, now);
  assert.equal(today.reviewDue, 5);
  assert.equal(today.reviewWaiting, 0);
  const tomorrow = dailyStudy(notebook, midnight(1) + 3_600_000);
  assert.equal(tomorrow.reviewDue, 10);
});
