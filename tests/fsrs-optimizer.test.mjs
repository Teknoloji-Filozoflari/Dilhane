import test from "node:test";
import assert from "node:assert/strict";
import {
  FSRS_WEIGHTS,
  WEIGHT_BOUNDS,
  checkWeights,
  initialState,
  nextState,
  retrievability,
} from "../src/fsrs.ts";
import {
  MAX_REVIEWS,
  MIN_CARDS,
  MIN_REVIEWS,
  fitWeights,
  historySize,
  reviewSequences,
  score,
  thinSequences,
} from "../src/fsrs-optimizer.ts";
import {
  different,
  learner,
  learnerWords,
  random,
} from "./helpers/fsrs-learner.mjs";

// The scheduler's own functions, replayed answer by answer.
function reference(sequences, w) {
  let loss = 0;
  let predicted = 0;
  let observed = 0;
  let count = 0;
  for (const { reviews } of sequences) {
    let state = initialState(reviews[0].rating, w);
    for (const { rating, days } of reviews.slice(1)) {
      if (days >= 1) {
        const r = retrievability(days, state.stability);
        const p = Math.min(1 - 1e-6, Math.max(1e-6, r));
        loss -= Math.log(rating > 1 ? p : 1 - p);
        predicted += r;
        observed += rating > 1 ? 1 : 0;
        count++;
      }
      state = nextState(state, days, rating, w);
    }
  }
  return {
    loss: loss / count,
    predicted: predicted / count,
    observed: observed / count,
    count,
  };
}

const word = (id, answerHistory) => ({
  id,
  word: id,
  meaning: "anlam",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...(answerHistory ? { answerHistory } : {}),
});
const answer = (day, outcome, engine = "legacy") => ({
  id: `${engine}-${day}-${outcome}-${Math.random()}`,
  day,
  outcome,
  activity: "review",
  engine,
});

test("answer logs become card sequences with the days between answers", () => {
  const sequences = reviewSequences([
    // Out of order on purpose: same-day answers keep the order they were given.
    word("a", [
      answer("2026-01-10", "good"),
      answer("2026-01-01", "again"),
      answer("2026-01-01", "good"),
      answer("2026-01-04", "hard"),
      answer("2026-01-02", "good", "memory"),
    ]),
    word("b", [
      answer("2026-01-01", "good"),
      answer("2026-01-02", "good", "memory"),
      answer("2026-01-03", "good", "memory"),
    ]),
    word("c"),
  ]);
  assert.deepEqual(sequences, [
    {
      id: "a",
      reviews: [
        { rating: 1, days: 0 },
        { rating: 3, days: 0 },
        { rating: 2, days: 3 },
        { rating: 3, days: 6 },
      ],
    },
  ]);
});

test("a learner written as notebook words reads back as the same sequences", () => {
  const data = learner(different, 9, 30, 8);
  const words = learnerWords(data, "2026-10-19");
  assert.deepEqual(reviewSequences(words), data);
  const last = words.flatMap((word) => word.answerHistory.map((a) => a.day));
  assert.ok(last.every((day) => day <= "2026-10-19"));
});

test("the replay is the scheduler's own model", () => {
  const next = random(5);
  const data = [
    ...learner(FSRS_WEIGHTS, 1, 40, 8),
    ...learner(different, 2, 40, 8),
  ];
  const perturbed = FSRS_WEIGHTS.map((value, index) => {
    const [low, high] = WEIGHT_BOUNDS[index];
    return Math.min(high, Math.max(low, value * (0.7 + 0.6 * next())));
  });
  for (const weights of [FSRS_WEIGHTS, different, perturbed]) {
    const expected = reference(data, weights);
    const actual = score(data, weights);
    assert.equal(actual.count, expected.count);
    for (const key of ["loss", "predicted", "observed"])
      assert.ok(
        Math.abs(actual[key] - expected[key]) < 1e-9,
        `${key}: ${actual[key]} vs ${expected[key]}`,
      );
  }
});

test("a log with nothing to predict scores zero rather than NaN", () => {
  const result = score(
    [
      {
        id: "x",
        reviews: [
          { rating: 3, days: 0 },
          { rating: 3, days: 0 },
        ],
      },
    ],
    FSRS_WEIGHTS,
  );
  assert.deepEqual(result, { loss: 0, predicted: 0, observed: 0, count: 0 });
});

test("the size of the usable history counts predictable answers", () => {
  const data = learner(different, 3, 20, 8);
  const expected = data.reduce(
    (sum, card) =>
      sum + card.reviews.filter((r, index) => index > 0 && r.days >= 1).length,
    0,
  );
  assert.deepEqual(historySize(data), { reviews: expected, cards: 20 });
  assert.deepEqual(historySize([]), { reviews: 0, cards: 0 });
  // Cards with a single answer say nothing and are not counted.
  assert.deepEqual(
    historySize([{ id: "x", reviews: [{ rating: 3, days: 0 }] }]),
    { reviews: 0, cards: 0 },
  );
});

test("too little history is refused with what is needed", async () => {
  const few = await fitWeights(learner(different, 3, 10, 8));
  assert.equal(few.status, "too-few");
  assert.equal(few.neededReviews, MIN_REVIEWS);
  assert.equal(few.neededCards, MIN_CARDS);
  assert.equal(few.cards, 10);
  // Plenty of answers, but on too few words to hold some back.
  const narrow = await fitWeights(learner(different, 3, 20, 30));
  assert.equal(narrow.status, "too-few");
  assert.ok(narrow.reviews >= MIN_REVIEWS);
  assert.ok(narrow.cards < MIN_CARDS);
});

test("weights are fitted to a learner who differs from the defaults", async () => {
  const data = learner(different, 1, 300, 8);
  const result = await fitWeights(data, { timeBudgetMs: 120_000 });
  assert.equal(result.status, "done");
  assert.equal(result.truncated, false);
  assert.equal(result.improved, true);
  // Cards the fit never saw are predicted better ...
  assert.ok(
    result.after.loss < result.before.loss - 0.01,
    JSON.stringify(result),
  );
  // ... the weights are acceptable to the scheduler ...
  assert.deepEqual(checkWeights(result.weights), result.weights);
  // ... the "easy" weights the app cannot use stay put ...
  assert.equal(result.weights[3], FSRS_WEIGHTS[3]);
  assert.equal(result.weights[16], FSRS_WEIGHTS[16]);
  // ... and over all the answers they come close to the learner's real ones.
  const fitted = score(data, result.weights).loss;
  const defaults = score(data, FSRS_WEIGHTS).loss;
  const truth = score(data, different).loss;
  assert.ok(fitted < defaults - 0.01, `${fitted} vs ${defaults}`);
  assert.ok(fitted < truth + 0.03, `${fitted} vs ${truth}`);
  // Growth after a success was the clearest difference: it moved the right way.
  assert.ok(
    result.weights[2] > FSRS_WEIGHTS[2] + 0.5,
    String(result.weights[2]),
  );
});

test("a learner who matches the defaults keeps them", async () => {
  const data = learner(FSRS_WEIGHTS, 4, 200, 8);
  const result = await fitWeights(data, { timeBudgetMs: 120_000 });
  assert.equal(result.status, "done");
  assert.equal(result.improved, false);
  assert.deepEqual(result.weights, [...FSRS_WEIGHTS]);
});

test("the same history always gives the same weights", async () => {
  const data = learner(different, 21, 120, 8);
  const options = { timeBudgetMs: 120_000 };
  const first = await fitWeights(data, options);
  const second = await fitWeights(structuredClone(data), options);
  assert.deepEqual(second, first);
  // The held-back cards depend on the card ids, not on their order.
  const shuffled = await fitWeights([...data].reverse(), options);
  assert.equal(shuffled.status, "done");
  assert.equal(shuffled.improved, first.improved);
  assert.ok(
    Math.abs(shuffled.before.loss - first.before.loss) < 1e-9,
    "same cards held back",
  );
});

test("a fit can be cancelled before or while it runs", async () => {
  const data = learner(different, 31, 120, 8);
  const early = new AbortController();
  early.abort();
  assert.deepEqual(await fitWeights(data, { signal: early.signal }), {
    status: "cancelled",
  });
  const late = new AbortController();
  const result = await fitWeights(data, {
    signal: late.signal,
    onProgress: (fraction) => {
      if (fraction > 0.1) late.abort();
    },
  });
  assert.deepEqual(result, { status: "cancelled" });
});

test("progress only moves forward and ends at one", async () => {
  const seen = [];
  const result = await fitWeights(learner(different, 41, 120, 8), {
    onProgress: (fraction) => seen.push(fraction),
    timeBudgetMs: 120_000,
  });
  assert.equal(result.status, "done");
  assert.equal(seen.at(-1), 1);
  assert.ok(seen.length > 2 && seen.length <= 110, String(seen.length));
  seen.forEach((fraction, index) => {
    assert.ok(fraction >= 0 && fraction <= 1);
    if (index) assert.ok(fraction >= seen[index - 1]);
  });
});

test("when time runs out the best weights so far are kept and flagged", async () => {
  const data = learner(different, 51, 120, 8);
  const result = await fitWeights(data, { timeBudgetMs: -1 });
  assert.equal(result.status, "done");
  assert.equal(result.truncated, true);
  // Nothing was learnt, so the defaults stand.
  assert.equal(result.improved, false);
  assert.deepEqual(result.weights, [...FSRS_WEIGHTS]);
});

test("very long histories are thinned the same way every time", () => {
  const data = learner(different, 61, 3200, 6);
  const total = data.reduce((sum, card) => sum + card.reviews.length - 1, 0);
  assert.ok(total > MAX_REVIEWS * 1.2, String(total));
  const kept = thinSequences(data);
  const keptAnswers = kept.reduce(
    (sum, card) => sum + card.reviews.length - 1,
    0,
  );
  assert.ok(
    keptAnswers > MAX_REVIEWS * 0.85 && keptAnswers < MAX_REVIEWS * 1.15,
    String(keptAnswers),
  );
  assert.deepEqual(
    thinSequences(data).map((card) => card.id),
    kept.map((card) => card.id),
  );
  const ids = new Set(data.map((card) => card.id));
  assert.ok(kept.every((card) => ids.has(card.id)));
  // Short histories are left alone.
  const short = data.slice(0, 100);
  assert.equal(thinSequences(short), short);
});
