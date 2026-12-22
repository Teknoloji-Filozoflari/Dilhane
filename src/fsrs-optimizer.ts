// Fits the FSRS-5 weights to a person's own answers.
//
// The log of every word's answers is replayed through the scheduler's memory
// model. For each answer that came a day or more after the previous one the
// model predicts the chance of recalling the word; the weights are moved to
// make those predictions match what really happened (the log loss), while a
// pull towards the published defaults keeps a small log from producing wild
// numbers (a maximum a posteriori fit with Gaussian priors).
//
// A fifth of the cards is held back and never used for fitting: the new
// weights are only recommended if they predict those cards clearly better
// than the defaults do.
import {
  FSRS_WEIGHTS,
  WEIGHT_BOUNDS,
  checkWeights,
  type Rating,
} from "./fsrs.ts";
import type { Word } from "./model.ts";

export type Review = {
  rating: Rating;
  // Whole days since the card's previous answer; 0 for the first answer and
  // for a repeat on the same day.
  days: number;
};
export type Sequence = { id: string; reviews: Review[] };
export type Evaluation = {
  // Mean log loss of the recall predictions (lower is better).
  loss: number;
  // Mean predicted and actual recall: they agree when the model is calibrated.
  predicted: number;
  observed: number;
  // Answers that were predicted (those a day or more after the previous one).
  count: number;
};
export type FitResult =
  | {
      status: "too-few";
      reviews: number;
      cards: number;
      neededReviews: number;
      neededCards: number;
    }
  | { status: "cancelled" }
  | {
      status: "done";
      // True when the fitted weights beat the defaults on cards held back.
      improved: boolean;
      // The fitted weights when `improved`, otherwise the defaults.
      weights: number[];
      // On the cards held back: the defaults, and the weights fitted to the rest.
      before: Evaluation;
      after: Evaluation;
      reviews: number;
      cards: number;
      // The time budget ended the search before it settled.
      truncated: boolean;
    };
export type FitOptions = {
  signal?: AbortSignal;
  onProgress?: (fraction: number) => void;
  // Stops the search after this long and keeps the best weights found.
  timeBudgetMs?: number;
};

export const MIN_REVIEWS = 300;
export const MIN_CARDS = 50;
// Beyond this many answers more data hardly helps, but every step slows down.
export const MAX_REVIEWS = 12_000;
const DAY = 86_400_000;
const DECAY = -0.5;
const FACTOR = 19 / 81;
const SCALE = 1e-6;
const MAX_STABILITY = 36_500;
// Weights 3 and 16 belong to an "easy" answer the app does not have.
const FREE = FSRS_WEIGHTS.map((_, index) => index).filter(
  (index) => index !== 3 && index !== 16,
);
// How far a weight may plausibly move: one unit of the Gaussian prior.
const SPREAD: Record<number, number> = {
  0: 0.2,
  1: 0.6,
  2: 1.6,
  4: 1,
  5: 0.3,
  6: 0.5,
  7: 0.02,
  8: 0.5,
  9: 0.08,
  10: 0.4,
  11: 0.6,
  12: 0.04,
  13: 0.12,
  14: 0.6,
  15: 0.12,
  17: 0.25,
  18: 0.25,
};

const ratingOf = { again: 1, hard: 2, good: 3 } as const;
const dayIndex = (day: string) =>
  Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY);

// Each card's answers in order, with the days between them, taken from the
// answer log of the scheduled ("Tekrar et") words. Cards with a single answer
// say nothing about forgetting and are left out.
export function reviewSequences(words: Word[]): Sequence[] {
  const result: Sequence[] = [];
  for (const word of words) {
    const log = (word.answerHistory ?? [])
      .filter((answer) => answer.engine === "legacy")
      // Calendar days sort as text; the sort is stable, so same-day answers
      // keep the order in which they were given.
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    if (log.length < 2) continue;
    result.push({
      id: word.id,
      reviews: log.map((answer, index) => ({
        rating: ratingOf[answer.outcome],
        days:
          index === 0
            ? 0
            : Math.max(0, dayIndex(answer.day) - dayIndex(log[index - 1].day)),
      })),
    });
  }
  return result;
}

// All answers of a set of cards in flat arrays, so that replaying them for
// each candidate weight set does not allocate.
type Packed = {
  ratings: Uint8Array;
  days: Float64Array;
  // Card k holds the answers starts[k] .. starts[k + 1] - 1.
  starts: Uint32Array;
  // How many answers of each card are predicted.
  counts: Uint32Array;
  cards: number;
  // Answers that count towards the loss.
  predicted: number;
};
function pack(sequences: Sequence[]): Packed {
  const total = sequences.reduce((sum, card) => sum + card.reviews.length, 0);
  const ratings = new Uint8Array(total);
  const days = new Float64Array(total);
  const starts = new Uint32Array(sequences.length + 1);
  const counts = new Uint32Array(sequences.length);
  let at = 0;
  let predicted = 0;
  sequences.forEach((card, index) => {
    starts[index] = at;
    card.reviews.forEach((review, position) => {
      ratings[at] = review.rating;
      days[at] = review.days;
      if (position > 0 && review.days >= 1) {
        counts[index]++;
        predicted++;
      }
      at++;
    });
  });
  starts[sequences.length] = at;
  return {
    ratings,
    days,
    starts,
    counts,
    cards: sequences.length,
    predicted,
  };
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

// The scheduler's own memory model (see fsrs.ts), written out on plain numbers
// so that a replay allocates nothing. A test compares it with nextState().
// With `perCard`, the summed loss of each card is stored there as well.
function evaluate(
  data: Packed,
  w: ArrayLike<number>,
  perCard?: Float64Array,
): Evaluation {
  const hardPenalty = w[15];
  const growth = Math.exp(w[8]);
  const easyDifficulty = clamp(w[4] - Math.exp(w[5] * 3) + 1, 1, 10);
  let loss = 0;
  let predicted = 0;
  let observed = 0;
  let count = 0;
  perCard?.fill(0);
  for (let card = 0; card < data.cards; card++) {
    const first = data.starts[card];
    const end = data.starts[card + 1];
    let rating = data.ratings[first];
    let s = w[rating - 1];
    let d = clamp(w[4] - Math.exp(w[5] * (rating - 1)) + 1, 1, 10);
    for (let at = first + 1; at < end; at++) {
      rating = data.ratings[at];
      const t = data.days[at];
      const nextD = clamp(
        w[7] * easyDifficulty +
          (1 - w[7]) * (d + (-w[6] * (rating - 3) * (10 - d)) / 9),
        1,
        10,
      );
      if (t < 1) {
        s = clamp(
          s * Math.exp(w[17] * (rating - 3 + w[18])),
          0.01,
          MAX_STABILITY,
        );
      } else {
        const r = Math.pow(1 + (FACTOR * t) / s, DECAY);
        const p = clamp(r, SCALE, 1 - SCALE);
        const recalled = rating > 1;
        const cost = -Math.log(recalled ? p : 1 - p);
        loss += cost;
        if (perCard) perCard[card] += cost;
        predicted += r;
        observed += recalled ? 1 : 0;
        count++;
        s = recalled
          ? clamp(
              s *
                (growth *
                  (11 - d) *
                  Math.pow(s, -w[9]) *
                  (Math.exp(w[10] * (1 - r)) - 1) *
                  (rating === 2 ? hardPenalty : 1) +
                  1),
              0.01,
              MAX_STABILITY,
            )
          : clamp(
              Math.min(
                s,
                w[11] *
                  Math.pow(d, -w[12]) *
                  (Math.pow(s + 1, w[13]) - 1) *
                  Math.exp(w[14] * (1 - r)),
              ),
              0.01,
              MAX_STABILITY,
            );
      }
      d = nextD;
    }
  }
  return {
    loss: count ? loss / count : 0,
    predicted: count ? predicted / count : 0,
    observed: count ? observed / count : 0,
    count,
  };
}

// Scores a weight set on a person's answers.
export function score(sequences: Sequence[], weights: ArrayLike<number>) {
  return evaluate(pack(sequences), weights);
}

// How much usable history a set of sequences holds: the answers that can be
// predicted, and the cards they come from.
export function historySize(sequences: Sequence[]) {
  const usable = sequences.filter((card) => card.reviews.length >= 2);
  return { reviews: pack(usable).predicted, cards: usable.length };
}

// A fixed, well-mixed number for a card id: the same card always lands in the
// same place, whatever else is in the notebook.
function mix(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

// Keeps a fixed share of the cards when there are more answers than needed.
export function thinSequences(sequences: Sequence[]): Sequence[] {
  const total = sequences.reduce(
    (sum, card) => sum + Math.max(0, card.reviews.length - 1),
    0,
  );
  if (total <= MAX_REVIEWS) return sequences;
  const keep = MAX_REVIEWS / total;
  return sequences.filter((card) => mix(`keep|${card.id}`) / 2 ** 32 < keep);
}

const toWeights = (z: Float64Array) => {
  const weights = FSRS_WEIGHTS.slice() as number[];
  FREE.forEach((index, slot) => {
    weights[index] = clamp(
      FSRS_WEIGHTS[index] + SPREAD[index] * z[slot],
      WEIGHT_BOUNDS[index][0],
      WEIGHT_BOUNDS[index][1],
    );
  });
  return weights;
};
const toPoint = (weights: ArrayLike<number>) =>
  Float64Array.from(
    FREE,
    (index) => (weights[index] - FSRS_WEIGHTS[index]) / SPREAD[index],
  );
const HIGH = Float64Array.from(
  FREE,
  (index) => (WEIGHT_BOUNDS[index][1] - FSRS_WEIGHTS[index]) / SPREAD[index],
);

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

type Run = {
  options: FitOptions;
  deadline: number;
  report: (fraction: number) => void;
};

// Adam on the standardised weights, with finite-difference gradients (the
// model has no closed-form gradient worth writing out for 17 numbers).
async function descend(
  data: Packed,
  start: Float64Array,
  iterations: number,
  run: Run,
): Promise<{ point: Float64Array; truncated: boolean; cancelled: boolean }> {
  const n = Math.max(1, data.predicted);
  const objective = (z: Float64Array) => {
    let pull = 0;
    for (const value of z) pull += value * value;
    return evaluate(data, toWeights(z)).loss + pull / (2 * n);
  };
  const size = start.length;
  const point = Float64Array.from(start);
  const m = new Float64Array(size);
  const v = new Float64Array(size);
  let value = objective(point);
  let best = Float64Array.from(point);
  let bestValue = value;
  let stale = 0;
  let sliceStart = Date.now();
  const step = 1e-3;
  for (let t = 1; t <= iterations; t++) {
    if (run.options.signal?.aborted)
      return { point: best, truncated: false, cancelled: true };
    if (Date.now() > run.deadline)
      return { point: best, truncated: true, cancelled: false };
    const gradient = new Float64Array(size);
    for (let j = 0; j < size; j++) {
      const original = point[j];
      // Step inwards at an upper bound, where a step outwards changes nothing.
      const forward = original + step <= HIGH[j];
      point[j] = forward ? original + step : original - step;
      const other = objective(point);
      point[j] = original;
      gradient[j] = forward ? (other - value) / step : (value - other) / step;
    }
    const rate = 0.05 / (1 + t / 100);
    for (let j = 0; j < size; j++) {
      m[j] = 0.9 * m[j] + 0.1 * gradient[j];
      v[j] = 0.999 * v[j] + 0.001 * gradient[j] * gradient[j];
      const mHat = m[j] / (1 - Math.pow(0.9, t));
      const vHat = v[j] / (1 - Math.pow(0.999, t));
      point[j] -= (rate * mHat) / (Math.sqrt(vHat) + 1e-8);
    }
    // Keep every weight inside its allowed range.
    point.set(toPoint(toWeights(point)));
    value = objective(point);
    if (value < bestValue - 1e-9) {
      bestValue = value;
      best = Float64Array.from(point);
      stale = 0;
    } else if (++stale >= 25) break;
    run.report(t / iterations);
    // Let the page breathe: never hold the thread for more than a moment.
    if (Date.now() - sliceStart > 25) {
      await tick();
      sliceStart = Date.now();
    }
  }
  return { point: best, truncated: false, cancelled: false };
}

// How much better the weights `after` are than `before` on a set of cards, and
// how sure that is. Answers of one card are not independent, so the spread is
// taken between cards.
function gain(data: Packed, before: Float64Array, after: Float64Array) {
  let difference = 0;
  let answers = 0;
  for (let card = 0; card < data.cards; card++) {
    difference += before[card] - after[card];
    answers += data.counts[card];
  }
  if (!answers) return { mean: 0, error: Infinity };
  const mean = difference / answers;
  let squares = 0;
  let cards = 0;
  for (let card = 0; card < data.cards; card++) {
    if (!data.counts[card]) continue;
    const off = before[card] - after[card] - mean * data.counts[card];
    squares += off * off;
    cards++;
  }
  return {
    mean,
    error:
      cards > 1
        ? Math.sqrt((cards / (cards - 1)) * squares) / answers
        : Infinity,
  };
}

// Fits weights to the answer sequences and says whether they are worth using.
export async function fitWeights(
  sequences: Sequence[],
  options: FitOptions = {},
): Promise<FitResult> {
  const usable = sequences.filter((card) => card.reviews.length >= 2);
  const everything = pack(usable);
  if (everything.predicted < MIN_REVIEWS || usable.length < MIN_CARDS)
    return {
      status: "too-few",
      reviews: everything.predicted,
      cards: usable.length,
      neededReviews: MIN_REVIEWS,
      neededCards: MIN_CARDS,
    };
  const used = thinSequences(usable);
  // A fifth of the cards, picked by a fixed hash of their id, is held back to
  // check the result on cards the fit has not seen.
  const ranked = used
    .map((card) => ({ card, key: mix(`split|${card.id}`) }))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.card);
  const heldCount = Math.round(ranked.length / 5);
  const held = ranked.slice(0, heldCount);
  const train = ranked.slice(heldCount);
  const all = pack(used);
  const trainData = pack(train);
  const heldData = pack(held);
  const deadline = Date.now() + (options.timeBudgetMs ?? 25_000);
  let lastReport = -1;
  const report = (offset: number, span: number) => (fraction: number) => {
    const total = Math.min(1, offset + span * fraction);
    if (total - lastReport < 0.01) return;
    lastReport = total;
    options.onProgress?.(total);
  };
  const first = await descend(trainData, new Float64Array(FREE.length), 250, {
    options,
    deadline,
    report: report(0, 0.7),
  });
  if (first.cancelled) return { status: "cancelled" };
  const candidate = toWeights(first.point);
  const defaultLosses = new Float64Array(heldData.cards);
  const fittedLosses = new Float64Array(heldData.cards);
  const before = evaluate(heldData, FSRS_WEIGHTS, defaultLosses);
  const after = evaluate(heldData, candidate, fittedLosses);
  const { mean, error } = gain(heldData, defaultLosses, fittedLosses);
  // The held-back cards decide: a small or uncertain gain is not worth
  // changing how a person's words are scheduled.
  const improved =
    held.length >= 10 &&
    heldData.predicted >= 30 &&
    mean >= Math.max(0.002, 0.01 * before.loss) &&
    mean >= 1.64 * error;
  let weights = candidate;
  let truncated = first.truncated;
  if (improved) {
    // The weights are worth having: use every card to settle them.
    const second = await descend(all, toPoint(candidate), 120, {
      options,
      deadline: Math.max(deadline, Date.now() + 3000),
      report: report(0.7, 0.3),
    });
    if (second.cancelled) return { status: "cancelled" };
    weights = toWeights(second.point);
    truncated ||= second.truncated;
  }
  options.onProgress?.(1);
  return {
    status: "done",
    improved,
    weights: checkWeights(improved ? weights : FSRS_WEIGHTS.slice()),
    before,
    after,
    reviews: everything.predicted,
    cards: usable.length,
    truncated,
  };
}
