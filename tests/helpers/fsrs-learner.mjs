// A pretend learner whose memory follows known FSRS weights, for tests of the
// parameter fit. Everything is seeded, so every run sees the same answers.
import {
  FSRS_WEIGHTS,
  initialState,
  intervalDays,
  nextState,
  retrievability,
} from "../../src/fsrs.ts";

export const random = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// People answer when a card is due or later, and the answers follow the
// learner's own memory (their `weights`), which the app does not know.
export function learner(weights, seed, cards, answers) {
  const next = random(seed);
  return Array.from({ length: cards }, (_, index) => {
    const pick = next();
    let rating = pick < 0.15 ? 1 : pick < 0.3 ? 2 : 3;
    let state = initialState(rating, weights);
    const reviews = [{ rating, days: 0 }];
    for (let step = 1; step < answers; step++) {
      const days = Math.max(
        1,
        Math.round(intervalDays(state.stability, 0.9) * (0.8 + 1.7 * next())),
      );
      const recalled = next() < retrievability(days, state.stability);
      rating = recalled ? (next() < 0.12 ? 2 : 3) : 1;
      reviews.push({ rating, days });
      state = nextState(state, days, rating, weights);
      if (rating === 1) {
        // A missed word comes back the same day.
        reviews.push({ rating: 3, days: 0 });
        state = nextState(state, 0, 3, weights);
      }
    }
    return { id: `card-${seed}-${index}`, reviews };
  });
}

// A learner who forgets differently from what the defaults assume.
export const different = FSRS_WEIGHTS.slice();
different[2] = 5.5;
different[8] = 1.1;
different[9] = 0.25;
different[10] = 0.6;
different[11] = 1.2;
different[13] = 0.5;

const outcomes = { 1: "again", 2: "hard", 3: "good" };
// The same learner as notebook words with an answer log, ending on `today`
// (YYYY-MM-DD, UTC). Reading the log back gives the same sequences.
export function learnerWords(sequences, today) {
  const end = Date.parse(`${today}T00:00:00Z`);
  return sequences.map(({ id, reviews }) => {
    const span = reviews.reduce((sum, review) => sum + review.days, 0);
    let day = end - span * 86_400_000;
    return {
      id,
      word: id,
      meaning: "anlam",
      type: "noun",
      synonyms: "",
      antonyms: "",
      example: "",
      translation: "",
      storyId: "",
      answerHistory: reviews.map((review, index) => {
        day += review.days * 86_400_000;
        return {
          id: `${id}-${index}`,
          day: new Date(day).toISOString().slice(0, 10),
          outcome: outcomes[review.rating],
          activity: "review",
          engine: "legacy",
        };
      }),
    };
  });
}
