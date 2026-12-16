import type { Word } from "./model.ts";
import { calendarDay } from "./memorization.ts";
import { retrievability } from "./fsrs.ts";
import { DAY, hasMemory, isDue, lastReviewAt } from "./review.ts";

// A card without FSRS state (from the old scheduler) has no recall estimate;
// it is placed after the clearly forgotten cards and before the fresh ones.
const UNKNOWN_RECALL = 0.8;

export type ReviewQueue = {
  // The cards to answer now, the most forgotten first.
  cards: Word[];
  // Scheduled cards that are due at all.
  due: number;
  limit: number | null;
  // Scheduled cards already reviewed today; they use up the limit.
  done: number;
  // Due cards the limit leaves for later.
  waiting: number;
  // Due for a day or more.
  overdue: number;
  // Whole days the latest card is overdue.
  oldestDays: number;
};

// The chance of still recalling a scheduled card right now.
export function recallNow(word: Word, now: number): number {
  const review = word.review;
  if (!review || !hasMemory(review)) return UNKNOWN_RECALL;
  return retrievability(
    Math.max(0, now - lastReviewAt(review)) / DAY,
    review.stability!,
  );
}

// A card that was answered "again" today is relearned in the same sitting; it
// never counts against the daily limit.
export function relearningToday(word: Word, today: string) {
  const review = word.review;
  return (
    !!review &&
    review.repetitions === 0 &&
    review.lastReview !== undefined &&
    calendarDay(new Date(review.lastReview)) === today
  );
}

// Orders the due cards and applies the daily limit. Cards that were never
// answered are new words: they follow the scheduled ones and are not limited
// (the new-word goal is a separate setting).
export function reviewQueue(
  words: Word[],
  now: number,
  limit: number | null = null,
): ReviewQueue {
  const today = calendarDay(new Date(now));
  const scheduled = words.filter((word) => word.review);
  const fresh = words.filter((word) => !word.review && isDue(word, now));
  const due = scheduled.filter((word) => isDue(word, now));
  const done = scheduled.filter(
    (word) => word.studyActivity?.lastReviewedOn === today,
  ).length;
  const priority = new Map(due.map((word) => [word.id, recallNow(word, now)]));
  const order = (a: Word, b: Word) =>
    priority.get(a.id)! - priority.get(b.id)! || a.review!.due - b.review!.due;
  const relearning = due.filter((word) => relearningToday(word, today));
  const regular = due
    .filter((word) => !relearningToday(word, today))
    .sort(order);
  const allowance = limit === null ? regular.length : Math.max(0, limit - done);
  const shown = regular.slice(0, allowance);
  const late = due.filter(
    (word) => hasMemory(word.review!) && now - word.review!.due >= DAY,
  );
  return {
    cards: [...relearning.sort(order), ...shown, ...fresh],
    due: due.length,
    limit,
    done,
    waiting: regular.length - shown.length,
    overdue: late.length,
    oldestDays: late.reduce(
      (days, word) =>
        Math.max(days, Math.floor((now - word.review!.due) / DAY)),
      0,
    ),
  };
}
