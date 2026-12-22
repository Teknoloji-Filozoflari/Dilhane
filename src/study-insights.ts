import { addDays } from "./memorization.ts";
import { weekStart } from "./learning.ts";

// What was recorded on one calendar day. progressReport fills it from the same
// de-duplicated records as every other statistic. The app stores the day of an
// answer, never its time of day, so every view here works with whole days.
export type DayActivity = {
  // Recorded answers: word cards (learning and review), grammar and exam
  // mistakes. They are the base of the accuracy numbers.
  answers: number;
  right: number;
  // Finished reviews after the first learning (the weekly goal counts these).
  reviews: number;
  reviewsRight: number;
  // Old completed memory-review days that never stored individual answers.
  legacy: number;
  // Items whose first learning was recorded that day.
  learned: number;
  // The day has any word study record, the rule the streak uses.
  studied: boolean;
};
export type Daily = Record<string, DayActivity>;
export const emptyDay = (): DayActivity => ({
  answers: 0,
  right: 0,
  reviews: 0,
  reviewsRight: 0,
  legacy: 0,
  learned: 0,
  studied: false,
});

// A day's size on the heat map: answers plus old completions that have no
// per-answer record.
export const records = (day?: DayActivity) =>
  day ? day.answers + day.legacy : 0;
export const isActive = (day?: DayActivity) =>
  !!day && (records(day) > 0 || day.learned > 0 || day.studied);

// Whole calendar days from `from` to `to`; negative when `to` is earlier.
export function daysBetween(from: string, to: string): number {
  const time = (day: string) => Date.parse(`${day}T12:00:00Z`);
  return Math.round((time(to) - time(from)) / 86_400_000);
}

export type HeatCell = {
  day: string;
  // Recorded answers and completions that day.
  count: number;
  // Studied, even when no individual answer was stored (old records).
  active: boolean;
  // 0 = nothing recorded; 1–4 scale with the busiest day shown.
  level: 0 | 1 | 2 | 3 | 4;
  today: boolean;
  // Days after today in the current week: drawn blank.
  future: boolean;
};
export type Heatmap = {
  // Columns are weeks (Monday first), rows are Monday to Sunday.
  weeks: HeatCell[][];
  from: string;
  to: string;
  total: number;
  activeDays: number;
  busiest: { day: string; count: number } | null;
};

export const HEATMAP_WEEKS = 16;

export function heatmap(
  daily: Daily,
  today: string,
  weeks = HEATMAP_WEEKS,
): Heatmap {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  let max = 0;
  let total = 0;
  let activeDays = 0;
  let busiest: Heatmap["busiest"] = null;
  for (let i = 0; i < weeks * 7; i++) {
    const day = addDays(first, i);
    if (day > today) break;
    const count = records(daily[day]);
    total += count;
    if (isActive(daily[day])) activeDays++;
    if (count > max) {
      max = count;
      busiest = { day, count };
    }
  }
  const columns = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d): HeatCell => {
      const day = addDays(first, w * 7 + d);
      const count = records(daily[day]);
      const active = day <= today && isActive(daily[day]);
      return {
        day,
        count: day <= today ? count : 0,
        active,
        level: !active
          ? 0
          : count
            ? (Math.min(4, Math.max(1, Math.ceil((count / max) * 4))) as
                1 | 2 | 3 | 4)
            : 1,
        today: day === today,
        future: day > today,
      };
    }),
  );
  return { weeks: columns, from: first, to: today, total, activeDays, busiest };
}

export type Period = {
  days: number;
  activeDays: number;
  learned: number;
  reviews: number;
  reviewsRight: number;
  answers: number;
  right: number;
  // Share of recorded answers that were right; null without any answer.
  percent: number | null;
};

// Totals for the calendar days start..end, both included.
export function periodTotals(daily: Daily, start: string, end: string): Period {
  const result: Period = {
    days: 0,
    activeDays: 0,
    learned: 0,
    reviews: 0,
    reviewsRight: 0,
    answers: 0,
    right: 0,
    percent: null,
  };
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const row = daily[day];
    result.days++;
    if (!row) continue;
    if (isActive(row)) result.activeDays++;
    result.learned += row.learned;
    result.reviews += row.reviews;
    result.reviewsRight += row.reviewsRight;
    result.answers += row.answers;
    result.right += row.right;
  }
  result.percent = result.answers
    ? Math.round((result.right / result.answers) * 100)
    : null;
  return result;
}

export type WeeklySummary = {
  week: string;
  // Days of this week so far, today included (1–7).
  elapsed: number;
  current: Period;
  // The same weekdays of the week before, so a Wednesday is not compared with
  // a full week.
  previous: Period;
  // The whole week before.
  previousFull: Period;
};

export function weeklySummary(daily: Daily, today: string): WeeklySummary {
  const week = weekStart(today);
  const elapsed = daysBetween(week, today) + 1;
  const before = addDays(week, -7);
  return {
    week,
    elapsed,
    current: periodTotals(daily, week, today),
    previous: periodTotals(daily, before, addDays(before, elapsed - 1)),
    previousFull: periodTotals(daily, before, addDays(week, -1)),
  };
}
