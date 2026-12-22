import type { Word } from "./model.ts";
import {
  addDays,
  calendarDay,
  memorizationDue,
  nextMemorizationDate,
} from "./memorization.ts";
import { hasMemory } from "./review.ts";

const DAY = 86_400_000;
// When a card comes up next, in as few words as a list row has room for.
// Empty for a card that is not being studied.
export function nextStudy(word: Word, now = Date.now()): string {
  const today = calendarDay(new Date(now));
  const plan = word.memorization;
  if (plan && !plan.learnedOn) return "yeni";
  const days: string[] = [];
  const step = plan && nextMemorizationDate(plan);
  // A step that is late but was answered today waits until tomorrow.
  if (step)
    days.push(
      step > today || memorizationDue(plan, today) ? step : addDays(today, 1),
    );
  if (word.review)
    days.push(
      hasMemory(word.review) ? calendarDay(new Date(word.review.due)) : today,
    );
  if (!days.length) return "";
  const next = days.sort()[0];
  const left = Math.round((Date.parse(next) - Date.parse(today)) / DAY);
  return left <= 0 ? "bugün" : left === 1 ? "yarın" : `${left} gün`;
}
