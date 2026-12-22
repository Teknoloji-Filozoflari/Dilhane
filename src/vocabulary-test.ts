import { isCalendarDay } from "./memorization.ts";
import {
  BAND_SAMPLES,
  BAND_SIZES,
  PSEUDO_WORDS,
} from "./vocabulary-test-data.ts";

// A yes/no vocabulary-size test. The reader sees words drawn at random from
// each CEFR band of the app's own word lists and says whether each one is
// known. Made-up words are mixed in: every "known" claimed for one measures
// over-claiming, and the estimate is corrected for it.
export const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Band = (typeof BANDS)[number];
export const WORDS_PER_BAND = 8;
export const PSEUDO_PER_TEST = 16;
// Past this share of made-up words claimed as known, the answers say more
// about guessing than about vocabulary, so no estimate is given.
export const MAX_FALSE_ALARMS = 0.4;
// Results kept in the notebook, newest last.
export const MAX_SAVED_TESTS = 12;
export const LIST_SIZE = BANDS.reduce((sum, band) => sum + BAND_SIZES[band], 0);
// 80% two-sided normal interval.
const Z = 1.2816;

export type TestItem = { word: string; band: Band | "pseudo" };

function shuffle<T>(items: T[], random: () => number): T[] {
  const rows = [...items];
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows;
}

// Eight words per band and sixteen made-up words, in random order.
export function buildTest(random: () => number = Math.random): TestItem[] {
  const items: TestItem[] = [];
  for (const band of BANDS)
    for (const word of shuffle([...BAND_SAMPLES[band]], random).slice(
      0,
      WORDS_PER_BAND,
    ))
      items.push({ word, band });
  for (const word of shuffle([...PSEUDO_WORDS], random).slice(
    0,
    PSEUDO_PER_TEST,
  ))
    items.push({ word, band: "pseudo" });
  return shuffle(items, random);
}

export type VocabularyResult = {
  day: string;
  // Words of the lists the reader is estimated to know, to the nearest 50,
  // with an approximate 80% range.
  estimate: number;
  low: number;
  high: number;
  // Per band: words claimed known, words asked.
  bands: Record<Band, [number, number]>;
  // Made-up words claimed known, made-up words asked.
  pseudo: [number, number];
};
export type Outcome =
  | { reliable: true; result: VocabularyResult }
  | { reliable: false; falseAlarms: number; asked: number };

const nearest50 = (value: number) => Math.round(value / 50) * 50;

// answers[i] is true when the reader said item i is known.
export function scoreTest(
  items: TestItem[],
  answers: boolean[],
  day: string,
): Outcome {
  if (answers.length !== items.length || !isCalendarDay(day))
    throw Error("Kelime testi cevapları eksik.");
  const bands = Object.fromEntries(
    BANDS.map((band) => [band, [0, 0]]),
  ) as Record<Band, [number, number]>;
  const pseudo: [number, number] = [0, 0];
  items.forEach((item, i) => {
    const row = item.band === "pseudo" ? pseudo : bands[item.band];
    row[1]++;
    if (answers[i]) row[0]++;
  });
  if (!pseudo[1] || BANDS.some((band) => !bands[band][1]))
    throw Error("Kelime testi eksik.");
  const f = pseudo[0] / pseudo[1];
  if (f > MAX_FALSE_ALARMS)
    return { reliable: false, falseAlarms: pseudo[0], asked: pseudo[1] };
  let estimate = 0;
  let variance = 0;
  // How far the estimate moves per unit of f: the made-up words are a sample
  // too, and the same correction applies to every band.
  let slope = 0;
  for (const band of BANDS) {
    const [yes, asked] = bands[band];
    // Hit rate corrected for guessing: (h - f) / (1 - f).
    const raw = (yes / asked - f) / (1 - f);
    estimate += BAND_SIZES[band] * Math.min(1, Math.max(0, raw));
    if (raw > 0 && raw < 1)
      slope += (BAND_SIZES[band] * (yes / asked - 1)) / (1 - f) ** 2;
    // Smoothed so that 0 or all hits do not claim perfect certainty.
    const p = (yes + 1) / (asked + 2);
    variance +=
      (BAND_SIZES[band] / (1 - f)) ** 2 * ((p * (1 - p)) / (asked + 2));
  }
  const pf = (pseudo[0] + 1) / (pseudo[1] + 2);
  variance += slope ** 2 * ((pf * (1 - pf)) / (pseudo[1] + 2));
  const margin = Z * Math.sqrt(variance);
  return {
    reliable: true,
    result: {
      day,
      estimate: Math.min(LIST_SIZE, nearest50(estimate)),
      low: Math.max(0, nearest50(estimate - margin)),
      high: Math.min(LIST_SIZE, nearest50(estimate + margin)),
      bands,
      pseudo,
    },
  };
}

// Strict check for results that come back from the notebook file.
export function validateVocabularyTests(value: unknown): VocabularyResult[] {
  const fail = () => Error("Kelime testi kaydı geçersiz.");
  if (!Array.isArray(value) || value.length > MAX_SAVED_TESTS) throw fail();
  const pair = (row: unknown, maxAsked: number): [number, number] => {
    if (
      !Array.isArray(row) ||
      row.length !== 2 ||
      !Number.isInteger(row[0]) ||
      !Number.isInteger(row[1]) ||
      row[1] < 1 ||
      row[1] > maxAsked ||
      row[0] < 0 ||
      row[0] > row[1]
    )
      throw fail();
    return [row[0], row[1]];
  };
  const whole = (n: unknown) =>
    typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= LIST_SIZE;
  return value.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw fail();
    const entry = row as VocabularyResult;
    if (
      !isCalendarDay(entry.day) ||
      !whole(entry.estimate) ||
      !whole(entry.low) ||
      !whole(entry.high) ||
      entry.low > entry.estimate ||
      entry.estimate > entry.high ||
      !entry.bands ||
      typeof entry.bands !== "object"
    )
      throw fail();
    return {
      day: entry.day,
      estimate: entry.estimate,
      low: entry.low,
      high: entry.high,
      bands: Object.fromEntries(
        BANDS.map((band) => [band, pair(entry.bands[band], 50)]),
      ) as Record<Band, [number, number]>,
      pseudo: pair(entry.pseudo, 100),
    };
  });
}

export function addVocabularyResult(
  saved: VocabularyResult[] | undefined,
  result: VocabularyResult,
): VocabularyResult[] {
  return [...(saved ?? []), result].slice(-MAX_SAVED_TESTS);
}
