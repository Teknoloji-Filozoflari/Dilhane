import type { Word } from "./model.ts";
import {
  DEFAULT_RETENTION,
  FSRS_WEIGHTS,
  intervalDays,
  nextState,
  initialState,
  type FsrsWeights,
} from "./fsrs.ts";

export const DAY = 86_400_000;
const RELEARN_DELAY = 10 * 60_000;
const ratings = { again: 1, hard: 2, good: 3 } as const;
// What a person may tune: how much they want to remember, and (after the
// app has fitted them to their own answers) the weights of the model.
export type SchedulerSettings = {
  retention?: number;
  weights?: FsrsWeights;
};
export function schedulerSettings(preferences?: {
  desiredRetention?: number;
  fsrsWeights?: FsrsWeights;
}): SchedulerSettings {
  return {
    ...(preferences?.desiredRetention !== undefined
      ? { retention: preferences.desiredRetention }
      : {}),
    ...(preferences?.fsrsWeights ? { weights: preferences.fsrsWeights } : {}),
  };
}
// Cards from the old doubling rule have no FSRS state. They start over: due
// now, and their next answer is scheduled like a first answer.
export const hasMemory = (review: NonNullable<Word["review"]>) =>
  review.stability !== undefined && review.difficulty !== undefined;
// When the card was last answered; cards saved before `lastReview` existed
// are placed one interval before their due time.
export const lastReviewAt = (review: NonNullable<Word["review"]>) =>
  review.lastReview ?? review.due - review.interval * DAY;
export function isDue(word: Word, now = Date.now()) {
  return (
    !!word.meaning.trim() &&
    (!word.review || !hasMemory(word.review) || word.review.due <= now)
  );
}
export function reviewWord(
  word: Word,
  result: "again" | "hard" | "good",
  now = Date.now(),
  settings: SchedulerSettings = {},
): Word {
  const { retention = DEFAULT_RETENTION, weights = FSRS_WEIGHTS } = settings;
  const previous = word.review;
  const rating = ratings[result];
  const state =
    previous && hasMemory(previous)
      ? nextState(
          {
            stability: previous.stability!,
            difficulty: previous.difficulty!,
          },
          Math.max(0, (now - lastReviewAt(previous)) / DAY),
          rating,
          weights,
        )
      : initialState(rating, weights);
  const interval =
    result === "again" ? 0 : intervalDays(state.stability, retention);
  return {
    ...word,
    review: {
      due: now + (result === "again" ? RELEARN_DELAY : interval * DAY),
      interval,
      repetitions: result === "again" ? 0 : (previous?.repetitions ?? 0) + 1,
      stability: Math.round(state.stability * 1000) / 1000,
      difficulty: Math.round(state.difficulty * 1000) / 1000,
      lastReview: now,
    },
  };
}
