import type { Word } from "./model.ts";
import { calendarDay } from "./memorization.ts";
import { hasMemory, lastReviewAt } from "./review.ts";
import { relearningToday, reviewQueue } from "./review-queue.ts";

export const MAX_SPREAD_DAYS = 180;
export type CatchUp = {
  words: Word[];
  // Cards pushed to a later day.
  moved: number;
  // Days after today that now hold some of the backlog.
  days: number;
  // Cards left for today.
  today: number;
};

function startOfDay(now: number, offset: number) {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() + offset);
  return day.getTime();
}

// After a break many cards are due at once. This keeps the most forgotten ones
// for today (up to `perDay`, counting what was already reviewed today) and
// gives the rest, in the same order, to the following days. Only the due
// date moves: the memory of each card and the time it was last answered are
// untouched, so the next answer is judged against the real time that passed.
export function spreadBacklog(
  words: Word[],
  now: number,
  perDay: number,
): CatchUp {
  if (!Number.isInteger(perDay) || perDay < 1 || perDay > 1000)
    throw Error("Günlük tekrar sayısı 1–1000 arasında tam sayı olmalı.");
  const today = calendarDay(new Date(now));
  const queue = reviewQueue(words, now, null);
  // Fresh cards, relearning cards and cards without FSRS state stay as they
  // are: they cannot be postponed (or must not be).
  const candidates = queue.cards.filter(
    (word) =>
      word.review && hasMemory(word.review) && !relearningToday(word, today),
  );
  const keep = Math.max(0, perDay - queue.done);
  const later = candidates.slice(keep);
  const days = Math.ceil(later.length / perDay);
  if (days > MAX_SPREAD_DAYS)
    throw Error(
      `Bu gecikmeyi ${MAX_SPREAD_DAYS} günde eritmek için günlük tekrar sayısını artır.`,
    );
  const target = new Map(
    later.map((word, index) => [
      word.id,
      startOfDay(now, 1 + Math.floor(index / perDay)),
    ]),
  );
  return {
    words: later.length
      ? words.map((word) =>
          target.has(word.id)
            ? {
                ...word,
                review: {
                  ...word.review!,
                  lastReview: lastReviewAt(word.review!),
                  due: target.get(word.id)!,
                },
              }
            : word,
        )
      : words,
    moved: later.length,
    days,
    today: Math.min(keep, candidates.length),
  };
}

// How many days a daily amount needs to clear what is due now.
export function daysToCatchUp(due: number, perDay: number) {
  return perDay > 0 ? Math.ceil(due / perDay) : 0;
}
