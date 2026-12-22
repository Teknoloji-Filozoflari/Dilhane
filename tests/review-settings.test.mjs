import test from "node:test";
import assert from "node:assert/strict";
import {
  FSRS_WEIGHTS,
  WEIGHT_BOUNDS,
  checkRetention,
  checkWeights,
  intervalDays,
  intervalScale,
  initialState,
  nextState,
} from "../src/fsrs.ts";
import { reviewWord, schedulerSettings } from "../src/review.ts";
import { reviewQueue } from "../src/review-queue.ts";
import {
  dailyStudy,
  updateStudyPreferences,
  validateStudyPreferences,
} from "../src/daily-study.ts";
import { validateNotebook } from "../src/model.ts";
import { makeBackup, parseBackup, emptyNotebook } from "../src/backup-core.ts";
import { recordWordReview } from "../src/notebook/services/repetition.ts";

const DAY = 86_400_000;
const now = new Date("2026-10-19T12:00:00").getTime();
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
// A scheduled card whose recall has fallen to roughly `lateDays` after its due.
const scheduled = (id, { stability = 10, lastDaysAgo, ...rest } = {}) =>
  word(id, {
    review: {
      due: now - (lastDaysAgo - stability) * DAY,
      interval: stability,
      repetitions: 3,
      stability,
      difficulty: 5,
      lastReview: now - lastDaysAgo * DAY,
    },
    ...rest,
  });
const notebook = (words, preferences) => ({
  ...emptyNotebook(),
  words,
  ...(preferences ? { studyPreferences: preferences } : {}),
});

test("the default retention keeps the published interval, others scale it", () => {
  assert.equal(intervalDays(20), 20);
  assert.equal(intervalDays(20, 0.9), 20);
  const intervals = [0.75, 0.8, 0.85, 0.9, 0.95].map((r) =>
    intervalDays(100, r),
  );
  for (let i = 1; i < intervals.length; i++)
    assert.ok(intervals[i] < intervals[i - 1], intervals.join(","));
  // Wanting 95% instead of 90% roughly halves the gap.
  assert.ok(
    intervals[4] / intervals[3] > 0.4 && intervals[4] / intervals[3] < 0.55,
  );
});

test("a retention or weight set outside its range is refused", () => {
  assert.equal(checkRetention(0.85), 0.85);
  for (const bad of [0.5, 0.99, NaN, "0.9", null, undefined, Infinity])
    assert.throws(() => checkRetention(bad), /Hedef hatırlama/, String(bad));
  assert.deepEqual(checkWeights([...FSRS_WEIGHTS]), [...FSRS_WEIGHTS]);
  assert.throws(() => checkWeights(FSRS_WEIGHTS.slice(1)));
  assert.throws(() => checkWeights([...FSRS_WEIGHTS, 1]));
  assert.throws(() => checkWeights("weights"));
  WEIGHT_BOUNDS.forEach(([low, high], index) => {
    for (const value of [low - 0.01, high + 0.01, NaN]) {
      const weights = [...FSRS_WEIGHTS];
      weights[index] = value;
      assert.throws(
        () => checkWeights(weights),
        undefined,
        `w${index}=${value}`,
      );
    }
  });
  // The published defaults sit inside their own bounds.
  FSRS_WEIGHTS.forEach((value, index) => {
    assert.ok(
      value >= WEIGHT_BOUNDS[index][0] && value <= WEIGHT_BOUNDS[index][1],
    );
  });
});

test("the scheduler follows a person's retention and weights", () => {
  const card = word("quiet");
  const normal = reviewWord(card, "good", now);
  const strict = reviewWord(card, "good", now, { retention: 0.95 });
  const relaxed = reviewWord(card, "good", now, { retention: 0.8 });
  assert.ok(strict.review.interval < normal.review.interval);
  assert.ok(relaxed.review.interval > normal.review.interval);
  // The memory itself does not depend on the retention that was asked for.
  assert.equal(strict.review.stability, normal.review.stability);
  const slow = [...FSRS_WEIGHTS];
  slow[2] = 1;
  const own = reviewWord(card, "good", now, { weights: slow });
  assert.equal(own.review.stability, 1);
  assert.deepEqual(reviewWord(card, "good", now, {}), normal);
  assert.deepEqual(
    reviewWord(card, "good", now, schedulerSettings({ dailyNewWordGoal: 5 })),
    normal,
  );
  // Weights given explicitly or left out are the same model.
  assert.deepEqual(initialState(2), initialState(2, FSRS_WEIGHTS));
  const state = { stability: 8, difficulty: 6 };
  assert.deepEqual(
    nextState(state, 9, 3),
    nextState(state, 9, 3, FSRS_WEIGHTS),
  );
});

test("saving a review uses the notebook's own retention and weights", () => {
  const card = word("quiet", { memorization: undefined });
  const base = notebook([card]);
  const normal = recordWordReview(base, "quiet", undefined, "good", now);
  const strict = recordWordReview(
    {
      ...base,
      studyPreferences: { dailyNewWordGoal: 5, desiredRetention: 0.95 },
    },
    "quiet",
    undefined,
    "good",
    now,
  );
  assert.ok(strict.words[0].review.interval < normal.words[0].review.interval);
  const weights = [...FSRS_WEIGHTS];
  weights[2] = 1;
  const own = recordWordReview(
    {
      ...base,
      studyPreferences: { dailyNewWordGoal: 5, fsrsWeights: weights },
    },
    "quiet",
    undefined,
    "good",
    now,
  );
  assert.equal(own.words[0].review.stability, 1);
});

test("study preferences keep the new fields and refuse nonsense", () => {
  const weights = [...FSRS_WEIGHTS];
  const fit = {
    day: "2026-10-19",
    reviews: 640,
    cards: 90,
    before: 0.4123,
    after: 0.3921,
  };
  const full = {
    dailyNewWordGoal: 5,
    weeklyReviewGoal: 30,
    desiredRetention: 0.92,
    dailyReviewLimit: 40,
    fsrsWeights: weights,
    fsrsFit: fit,
  };
  assert.deepEqual(validateStudyPreferences({ ...full, extra: true }), full);
  assert.deepEqual(validateStudyPreferences({ dailyNewWordGoal: 5 }), {
    dailyNewWordGoal: 5,
  });
  for (const bad of [
    { desiredRetention: 0.4 },
    { desiredRetention: "0.9" },
    { dailyReviewLimit: 0 },
    { dailyReviewLimit: 1.5 },
    { dailyReviewLimit: 1001 },
    { fsrsWeights: weights.slice(2) },
    { fsrsFit: { ...fit, day: "yesterday" } },
    { fsrsFit: { ...fit, after: -1 } },
    { fsrsFit: { ...fit, reviews: 1.5 } },
    { fsrsFit: [] },
  ])
    assert.throws(
      () => validateStudyPreferences({ dailyNewWordGoal: 5, ...bad }),
      undefined,
      JSON.stringify(bad),
    );
  // They survive the notebook and a backup round trip.
  const data = notebook([], full);
  assert.deepEqual(validateNotebook(data).studyPreferences, full);
  const backup = makeBackup(data, {
    sections: ["stories", "words", "grammar", "exams"],
    includeAudio: false,
  });
  assert.deepEqual(parseBackup(backup).data.studyPreferences, full);
});

test("the queue shows the most forgotten card first and keeps new cards last", () => {
  const fresh = word("fresh");
  const sharp = scheduled("sharp", { stability: 10, lastDaysAgo: 11 });
  const faded = scheduled("faded", { stability: 10, lastDaysAgo: 40 });
  const noMemory = word("old", {
    review: { due: now - DAY, interval: 20, repetitions: 4 },
  });
  const notDue = scheduled("later", { stability: 30, lastDaysAgo: 2 });
  const queue = reviewQueue([fresh, sharp, notDue, noMemory, faded], now);
  assert.deepEqual(
    queue.cards.map((card) => card.id),
    ["faded", "old", "sharp", "fresh"],
  );
  assert.equal(queue.due, 3);
  assert.equal(queue.waiting, 0);
  assert.equal(queue.limit, null);
  // A card the learner cannot know yet (no meaning) is never offered.
  assert.deepEqual(
    reviewQueue([word("blank", { meaning: " " })], now).cards,
    [],
  );
});

test("the daily limit holds back the least urgent cards, not new ones", () => {
  const cards = [
    scheduled("a", { lastDaysAgo: 30 }),
    scheduled("b", { lastDaysAgo: 25 }),
    scheduled("c", { lastDaysAgo: 20 }),
    scheduled("d", { lastDaysAgo: 15 }),
    scheduled("e", { lastDaysAgo: 12 }),
  ];
  const fresh = word("fresh");
  const queue = reviewQueue([...cards, fresh], now, 2);
  assert.deepEqual(
    queue.cards.map((card) => card.id),
    ["a", "b", "fresh"],
  );
  assert.equal(queue.waiting, 3);
  assert.equal(queue.due, 5);
  assert.equal(queue.limit, 2);
  // The limit is for the whole day: reviews already done today use it up.
  // A card answered today is scheduled into the future.
  const answered = (id) =>
    word(id, {
      studyActivity: { lastReviewedOn: "2026-10-19" },
      review: {
        due: now + 5 * DAY,
        interval: 5,
        repetitions: 4,
        stability: 5,
        difficulty: 5,
        lastReview: now - 60_000,
      },
    });
  const rest = reviewQueue([answered("x"), ...cards.slice(1)], now, 2);
  assert.equal(rest.done, 1);
  assert.deepEqual(
    rest.cards.map((card) => card.id),
    ["b"],
  );
  assert.equal(rest.waiting, 3);
  const full = reviewQueue(
    [answered("x"), answered("y"), ...cards.slice(1)],
    now,
    2,
  );
  assert.equal(full.done, 2);
  assert.equal(full.cards.length, 0);
  assert.equal(full.waiting, 4);
});

test("a card failed today is relearned even when the limit is reached", () => {
  const today = "2026-10-19";
  const failed = word("failed", {
    studyActivity: { lastReviewedOn: today },
    review: {
      due: now - 60_000,
      interval: 0,
      repetitions: 0,
      stability: 1,
      difficulty: 7,
      lastReview: now - 11 * 60_000,
    },
  });
  const other = scheduled("other", { lastDaysAgo: 30 });
  const queue = reviewQueue([other, failed], now, 1);
  assert.deepEqual(
    queue.cards.map((card) => card.id),
    ["failed"],
    "the relearning card is shown, the other waits for tomorrow",
  );
  assert.equal(queue.done, 1);
  assert.equal(queue.waiting, 1);
  // Yesterday's failure is an ordinary card again.
  const yesterday = reviewQueue(
    [
      {
        ...failed,
        studyActivity: { lastReviewedOn: "2026-10-18" },
        review: { ...failed.review, lastReview: now - DAY },
      },
    ],
    now,
    1,
  );
  assert.equal(yesterday.done, 0);
  assert.equal(yesterday.cards.length, 1);
  assert.equal(yesterday.waiting, 0);
});

test("lateness is reported for the catch-up prompt", () => {
  const cards = [
    scheduled("on-time", { stability: 10, lastDaysAgo: 10.2 }),
    scheduled("week", { stability: 10, lastDaysAgo: 17 }),
    scheduled("month", { stability: 10, lastDaysAgo: 41.5 }),
  ];
  const queue = reviewQueue(cards, now);
  assert.equal(queue.due, 3);
  assert.equal(queue.overdue, 2);
  assert.equal(queue.oldestDays, 31);
});

test("the day's plan counts what the limit allows, not the whole backlog", () => {
  const cards = Array.from({ length: 12 }, (_, index) =>
    scheduled(`w${index}`, { lastDaysAgo: 20 + index }),
  );
  const unlimited = dailyStudy(notebook(cards), now);
  assert.equal(unlimited.reviewDue, 12);
  assert.equal(unlimited.reviewWaiting, 0);
  assert.equal(unlimited.reviewLimit, null);
  const limited = dailyStudy(
    notebook(cards, { dailyNewWordGoal: 5, dailyReviewLimit: 5 }),
    now,
  );
  assert.equal(limited.reviewDue, 5);
  assert.equal(limited.reviewWaiting, 7);
  assert.equal(limited.reviewLimit, 5);
  assert.equal(limited.pending, 5);
  assert.ok(limited.backlog.overdue >= 12);
  assert.ok(limited.backlog.oldestDays >= 20);
});

test("the interval scale says how far a retention moves the gaps", () => {
  assert.equal(intervalScale(0.9), 1);
  // 80% asks for gaps about 2.4 times longer, 95% for gaps less than half.
  assert.ok(
    Math.abs(intervalScale(0.8) - 2.4) < 0.01,
    String(intervalScale(0.8)),
  );
  assert.ok(intervalScale(0.95) > 0.4 && intervalScale(0.95) < 0.5);
  assert.ok(intervalScale(0.97) < intervalScale(0.95));
  // It is what intervalDays does with a long stability.
  const long = intervalDays(200, 0.8) / intervalDays(200, 0.9);
  assert.ok(Math.abs(long - intervalScale(0.8)) < 0.02, String(long));
});

test("preferences are changed one setting at a time and null drops one", () => {
  const start = { dailyNewWordGoal: 7, dailyReviewLimit: 40 };
  assert.deepEqual(updateStudyPreferences(start, { desiredRetention: 0.95 }), {
    dailyNewWordGoal: 7,
    desiredRetention: 0.95,
    dailyReviewLimit: 40,
  });
  assert.deepEqual(updateStudyPreferences(start, { dailyReviewLimit: null }), {
    dailyNewWordGoal: 7,
  });
  // A notebook that never saved preferences starts from the default goal.
  assert.deepEqual(
    updateStudyPreferences(undefined, { dailyReviewLimit: 25 }),
    {
      dailyNewWordGoal: 5,
      dailyReviewLimit: 25,
    },
  );
  // The input is left alone.
  assert.deepEqual(start, { dailyNewWordGoal: 7, dailyReviewLimit: 40 });
  // Fitted weights and what they achieved go together and come off together.
  const fitted = updateStudyPreferences(start, {
    fsrsWeights: [...FSRS_WEIGHTS],
    fsrsFit: {
      day: "2026-10-19",
      reviews: 900,
      cards: 120,
      before: 0.43,
      after: 0.4,
    },
  });
  assert.equal(fitted.fsrsFit.reviews, 900);
  assert.deepEqual(
    updateStudyPreferences(fitted, { fsrsWeights: null, fsrsFit: null }),
    start,
  );
  // Nonsense is refused with the usual messages.
  assert.throws(
    () => updateStudyPreferences(start, { dailyReviewLimit: 0 }),
    /1–1000/,
  );
  assert.throws(
    () => updateStudyPreferences(start, { desiredRetention: 0.5 }),
    /%70–%97/,
  );
  assert.throws(
    () => updateStudyPreferences(start, { fsrsWeights: [1, 2, 3] }),
    /parametreleri geçersiz/,
  );
});
