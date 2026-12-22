import test from "node:test";
import assert from "node:assert/strict";
import { emptyNotebook } from "../src/backup-core.ts";
import { progressReport } from "../src/progress.ts";
import {
  daysBetween,
  emptyDay,
  heatmap,
  isActive,
  periodTotals,
  records,
  weeklySummary,
} from "../src/study-insights.ts";
import { grammarCards, historyStamp, recordLearning } from "../src/learning.ts";

const day = (patch = {}) => ({ ...emptyDay(), ...patch });
const cell = (map, date) =>
  map.weeks.flat().find((entry) => entry.day === date);

test("a day counts answers and old completions, and is active with any study record", () => {
  assert.equal(records(undefined), 0);
  assert.equal(records(day({ answers: 4, legacy: 2 })), 6);
  assert.equal(isActive(undefined), false);
  assert.equal(isActive(day()), false);
  assert.equal(isActive(day({ studied: true })), true);
  assert.equal(isActive(day({ learned: 1 })), true);
  assert.equal(isActive(day({ legacy: 1 })), true);
  assert.equal(daysBetween("2026-10-19", "2026-10-21"), 2);
  assert.equal(daysBetween("2026-10-21", "2026-10-19"), -2);
  assert.equal(daysBetween("2026-03-28", "2026-03-30"), 2);
});

test("the heat map is a Monday-first week grid ending in the current week", () => {
  const map = heatmap(
    {
      "2026-10-21": day({ answers: 20 }),
      "2026-10-20": day({ answers: 5 }),
      "2026-10-19": day({ legacy: 1 }),
      "2026-10-14": day({ studied: true }),
      "2026-10-13": day({ answers: 10 }),
      "2026-10-12": day({ answers: 11 }),
      // A record after today cannot be shown or counted.
      "2026-10-22": day({ answers: 99 }),
    },
    "2026-10-21",
    4,
  );
  assert.equal(map.weeks.length, 4);
  assert.ok(map.weeks.every((week) => week.length === 7));
  assert.equal(map.from, "2026-09-28");
  assert.equal(map.to, "2026-10-21");
  assert.equal(map.weeks[0][0].day, "2026-09-28");
  assert.equal(map.weeks[3][0].day, "2026-10-19");
  assert.equal(map.weeks[3][6].day, "2026-10-25");
  assert.deepEqual(
    map.weeks
      .flat()
      .filter((entry) => entry.today)
      .map((e) => e.day),
    ["2026-10-21"],
  );
  assert.deepEqual(
    map.weeks
      .flat()
      .filter((entry) => entry.future)
      .map((e) => e.day),
    ["2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25"],
  );
  assert.deepEqual(
    [cell(map, "2026-10-22").count, cell(map, "2026-10-22").level],
    [0, 0],
  );
  // The scale follows the busiest day shown: 20 is level 4.
  assert.equal(cell(map, "2026-10-21").level, 4);
  assert.equal(cell(map, "2026-10-13").level, 2);
  assert.equal(cell(map, "2026-10-12").level, 3);
  assert.equal(cell(map, "2026-10-20").level, 1);
  assert.equal(cell(map, "2026-10-19").level, 1);
  // A studied day without stored answers is visible but has no count.
  assert.deepEqual(
    [
      cell(map, "2026-10-14").count,
      cell(map, "2026-10-14").active,
      cell(map, "2026-10-14").level,
    ],
    [0, true, 1],
  );
  assert.deepEqual(
    [cell(map, "2026-10-15").active, cell(map, "2026-10-15").level],
    [false, 0],
  );
  assert.equal(map.total, 20 + 5 + 1 + 10 + 11);
  assert.equal(map.activeDays, 6);
  assert.deepEqual(map.busiest, { day: "2026-10-21", count: 20 });
});

test("an empty history gives an empty map without dividing by zero", () => {
  const map = heatmap({}, "2026-10-21");
  assert.equal(map.weeks.length, 16);
  assert.equal(map.total, 0);
  assert.equal(map.activeDays, 0);
  assert.equal(map.busiest, null);
  assert.ok(map.weeks.flat().every((entry) => entry.level === 0));
  const studiedOnly = heatmap(
    { "2026-10-20": day({ studied: true }) },
    "2026-10-21",
  );
  assert.equal(cell(studiedOnly, "2026-10-20").level, 1);
  assert.equal(studiedOnly.busiest, null);
});

test("the weekly summary compares the same weekdays of last week", () => {
  const daily = {
    "2026-10-19": day({
      answers: 4,
      right: 3,
      reviews: 2,
      reviewsRight: 2,
      learned: 1,
    }),
    "2026-10-21": day({
      answers: 6,
      right: 6,
      reviews: 4,
      reviewsRight: 4,
      learned: 2,
    }),
    "2026-10-12": day({
      answers: 10,
      right: 5,
      reviews: 6,
      reviewsRight: 3,
    }),
    "2026-10-13": day({ studied: true }),
    "2026-10-14": day({ learned: 1 }),
    // Thursday of last week is still ahead of "today", so it only counts in
    // the full-week total.
    "2026-10-15": day({ answers: 100, right: 100 }),
  };
  const summary = weeklySummary(daily, "2026-10-21");
  assert.equal(summary.week, "2026-10-19");
  assert.equal(summary.elapsed, 3);
  assert.deepEqual(summary.current, {
    days: 3,
    activeDays: 2,
    learned: 3,
    reviews: 6,
    reviewsRight: 6,
    answers: 10,
    right: 9,
    percent: 90,
  });
  assert.deepEqual(summary.previous, {
    days: 3,
    activeDays: 3,
    learned: 1,
    reviews: 6,
    reviewsRight: 3,
    answers: 10,
    right: 5,
    percent: 50,
  });
  assert.equal(summary.previousFull.days, 7);
  assert.equal(summary.previousFull.answers, 110);
  assert.equal(summary.previousFull.activeDays, 4);
  // Monday has one elapsed day; Sunday has seven.
  assert.equal(weeklySummary({}, "2026-10-19").elapsed, 1);
  assert.equal(weeklySummary({}, "2026-10-25").elapsed, 7);
  assert.equal(periodTotals({}, "2026-10-19", "2026-10-21").percent, null);
});

const stamp = new Date("2026-10-21T12:00:00+03:00").getTime();
const answer = (id, date, outcome = "good", activity = "review") => ({
  id,
  day: date,
  outcome,
  activity,
  engine: "memory",
});
const card = (id, name, extra = {}) => ({
  id,
  word: name,
  meaning: "anlam",
  type: "verb",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});

function notebook() {
  let data = emptyNotebook();
  data.stories = [
    {
      id: "demo",
      title: "Demo",
      text: "x",
      level: "A1",
      read: false,
      sample: true,
    },
  ];
  data.words = [
    card("a", "remember", {
      memorization: {
        addedOn: "2026-10-18",
        learnedOn: "2026-10-19",
        reviews: ["2026-10-20"],
      },
      answerHistory: [
        answer("a1", "2026-10-19", "good", "learn"),
        answer("a2", "2026-10-20", "good", "review"),
      ],
    }),
    // The same word imported twice must not double its answers.
    card("a-copy", " Remember ", {
      memorization: {
        addedOn: "2026-10-18",
        learnedOn: "2026-10-19",
        reviews: ["2026-10-20"],
      },
      answerHistory: [
        answer("a1", "2026-10-19", "good", "learn"),
        answer("a2", "2026-10-20", "good", "review"),
      ],
    }),
    card("b", "forget", {
      answerHistory: [answer("b1", "2026-10-21", "again", "review")],
    }),
    // An old card whose memory reviews were recorded without answers.
    card("c", "borrow", {
      memorization: {
        addedOn: "2026-10-01",
        learnedOn: "2026-10-10",
        reviews: ["2026-10-11"],
      },
    }),
    // Cards that only belong to sample stories are not the learner's work.
    card("demo-word", "garden", {
      storyId: "demo",
      answerHistory: [answer("d1", "2026-10-21", "good", "review")],
    }),
  ];
  data.grammar = [
    {
      id: "g",
      title: "Present",
      body: "She reads.",
      exercises: [
        {
          id: "choice",
          mode: "choice",
          prompt: "Pick.",
          options: ["She reads.", "She read."],
          answer: "She reads.",
          explanation: "Third person.",
        },
      ],
    },
  ];
  const cards = grammarCards(data);
  data = recordLearning(
    data,
    cards[0],
    "",
    false,
    "miss",
    historyStamp(data, cards[0]),
    stamp - 2 * 86_400_000,
  );
  data = recordLearning(
    data,
    cards[1],
    "She reads.",
    true,
    "hit",
    historyStamp(data, cards[1]),
    stamp - 2 * 86_400_000,
  );
  return data;
}

test("daily activity is built from the same de-duplicated records as the report", () => {
  const report = progressReport(notebook(), stamp);
  const daily = report.daily;
  assert.equal(report.today, "2026-10-21");
  // 19 Oct: first learning (one item despite the duplicate card) + 2 grammar answers.
  assert.equal(daily["2026-10-19"].answers, 3);
  assert.equal(daily["2026-10-19"].right, 2);
  assert.equal(daily["2026-10-19"].learned, 1);
  // 20 Oct: one successful review.
  assert.equal(daily["2026-10-20"].answers, 1);
  assert.equal(daily["2026-10-20"].reviewsRight, 1);
  // 21 Oct: one missed review; the sample-story card does not count.
  assert.equal(daily["2026-10-21"].answers, 1);
  assert.equal(daily["2026-10-21"].right, 0);
  // 11 Oct: an old completed memory review without any answer record.
  assert.equal(daily["2026-10-11"].legacy, 1);
  assert.equal(daily["2026-10-11"].answers, 0);
  assert.equal(daily["2026-10-11"].reviews, 1);
  assert.equal(daily["2026-10-10"].studied, true);
  assert.equal(daily["2026-10-10"].learned, 1);
  // Whatever the day, the totals add up to the numbers the panel already shows.
  const sum = (key) =>
    Object.values(daily).reduce((total, row) => total + row[key], 0);
  assert.equal(sum("answers"), report.accuracy.total);
  assert.equal(sum("right"), report.accuracy.right);
  assert.equal(sum("learned"), report.learned);
  const summary = weeklySummary(daily, report.today);
  assert.equal(summary.current.reviews, report.weeklyReviews.answered);
  assert.equal(summary.current.reviewsRight, report.weeklyReviews.successful);
  assert.equal(summary.current.learned, report.weekLearned);
  assert.equal(summary.current.activeDays, 3);
});

test("records after today never reach the daily activity", () => {
  const data = notebook();
  data.words[2].answerHistory.push(
    answer("b2", "2026-10-30", "good", "review"),
  );
  const report = progressReport(data, stamp);
  assert.equal(report.daily["2026-10-30"], undefined);
});
