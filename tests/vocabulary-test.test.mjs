import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeWord, parseCsv } from "../scripts/cefr.mjs";
import { lemmaCandidates, wordLevel } from "../scripts/text-level.mjs";
import { cardVocabulary } from "../src/known-words.ts";
import {
  updateStudyPreferences,
  validateStudyPreferences,
} from "../src/daily-study.ts";
import {
  BAND_SAMPLES,
  BAND_SIZES,
  PSEUDO_WORDS,
} from "../src/vocabulary-test-data.ts";
import {
  BANDS,
  LIST_SIZE,
  MAX_SAVED_TESTS,
  PSEUDO_PER_TEST,
  WORDS_PER_BAND,
  addVocabularyResult,
  buildTest,
  scoreTest,
  validateVocabularyTests,
} from "../src/vocabulary-test.ts";

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const DAY = "2026-10-21";
const table = (name) =>
  readFileSync(new URL(`../resources/cefr/${name}`, import.meta.url), "utf8");
// The curated lists, as the generator reads them: single plain words of three
// or more letters at the lowest level any sense has.
function curated() {
  const rank = (level) => BANDS.indexOf(level);
  const lowest = new Map();
  for (const [headword, , level] of [
    ...parseCsv(table("cefrj-vocabulary-profile-1.5.csv")).slice(1),
    ...parseCsv(table("octanove-vocabulary-profile-c1c2-1.0.csv")).slice(1),
  ])
    for (const spelling of (headword ?? "").split("/")) {
      const word = normalizeWord(spelling);
      if (!/^[a-z]{3,}$/.test(word) || !BANDS.includes(level)) continue;
      const before = lowest.get(word);
      if (!before || rank(level) < rank(before)) lowest.set(word, level);
    }
  return lowest;
}

test("the word samples match the CEFR tables they were drawn from", () => {
  const lists = curated();
  for (const band of BANDS) {
    const size = [...lists.values()].filter((level) => level === band).length;
    assert.equal(
      BAND_SIZES[band],
      size,
      `${band} size changed; rebuild the data`,
    );
    const sample = BAND_SAMPLES[band];
    assert.equal(sample.length, 40);
    assert.equal(new Set(sample).size, sample.length);
    for (const word of sample) assert.equal(lists.get(word), band, word);
  }
  assert.equal(
    LIST_SIZE,
    Object.values(BAND_SIZES).reduce((a, b) => a + b, 0),
  );
});

test("no made-up word is a real word, in WordNet or in a CEFR table", () => {
  const wordnet = new Set(
    Object.keys(
      JSON.parse(
        readFileSync(
          new URL("../resources/offline-wordnet.json", import.meta.url),
          "utf8",
        ),
      ),
    ).map((key) => key.split("|")[0]),
  );
  assert.equal(PSEUDO_WORDS.length, 30);
  assert.equal(new Set(PSEUDO_WORDS).size, PSEUDO_WORDS.length);
  assert.ok(PSEUDO_WORDS.length > PSEUDO_PER_TEST);
  for (const word of PSEUDO_WORDS) {
    assert.match(word, /^[a-z]{5,9}$/);
    for (const base of lemmaCandidates(word)) {
      assert.equal(wordnet.has(base), false, `${word} (${base}) is in WordNet`);
      assert.equal(wordLevel(base), "", `${word} (${base}) has a CEFR level`);
    }
  }
});

test("a test asks eight words per band and sixteen made-up words in random order", () => {
  const items = buildTest(seeded(1));
  assert.equal(items.length, BANDS.length * WORDS_PER_BAND + PSEUDO_PER_TEST);
  assert.equal(new Set(items.map((item) => item.word)).size, items.length);
  for (const band of BANDS) {
    const asked = items.filter((item) => item.band === band);
    assert.equal(asked.length, WORDS_PER_BAND);
    for (const item of asked) assert.ok(BAND_SAMPLES[band].includes(item.word));
  }
  const pseudo = items.filter((item) => item.band === "pseudo");
  assert.equal(pseudo.length, PSEUDO_PER_TEST);
  for (const item of pseudo) assert.ok(PSEUDO_WORDS.includes(item.word));
  // The same seed repeats; another seed gives another test.
  assert.deepEqual(buildTest(seeded(1)), items);
  assert.notDeepEqual(buildTest(seeded(2)), items);
  // Made-up words are mixed in, not parked at the end.
  assert.ok(items.slice(0, 32).some((item) => item.band === "pseudo"));
});

// Answers as a reader who knows `share` of each band and claims `claims` of the
// made-up words.
function answer(items, share, claims = 0) {
  const seen = {};
  return items.map((item) => {
    const n = (seen[item.band] = (seen[item.band] ?? 0) + 1);
    return item.band === "pseudo" ? n <= claims : n <= share;
  });
}
const outcome = (share, claims = 0) => {
  const items = buildTest(seeded(5));
  return scoreTest(items, answer(items, share, claims), DAY);
};

test("an honest reader who knows everything or nothing", () => {
  const all = outcome(WORDS_PER_BAND);
  assert.equal(all.reliable, true);
  assert.equal(all.result.estimate, 8550);
  assert.equal(all.result.high, LIST_SIZE);
  assert.ok(all.result.low < all.result.estimate);
  assert.deepEqual(all.result.pseudo, [0, PSEUDO_PER_TEST]);
  assert.deepEqual(all.result.bands.A1, [WORDS_PER_BAND, WORDS_PER_BAND]);
  const none = outcome(0);
  assert.equal(none.result.estimate, 0);
  assert.equal(none.result.low, 0);
  assert.ok(none.result.high > 0, "eight misses still leave some doubt");
});

test("half of every band is half of the lists, within a believable range", () => {
  const { result } = outcome(WORDS_PER_BAND / 2);
  // 4 of 8 in every band, no made-up word claimed: 0.5 * 8562 = 4281 words.
  // The 80% range adds the sampling error of each band (sd about 600) and of
  // the 16 made-up words (about 230 more in variance terms): 4281 +/- 824.
  assert.equal(result.estimate, 4300);
  assert.equal(result.low, 3450);
  assert.equal(result.high, 5100);
  assert.equal(result.day, DAY);
  // Two made-up words claimed (2 of 16) lowers the estimate and keeps a range
  // at least as wide.
  const claimed = outcome(WORDS_PER_BAND / 2, 2).result;
  assert.equal(claimed.estimate, 3650);
  assert.ok(claimed.high - claimed.low >= result.high - result.low);
});

test("claiming made-up words lowers the estimate and too many void it", () => {
  const honest = outcome(6).result;
  const claims = outcome(6, 2).result;
  assert.ok(claims.estimate < honest.estimate);
  assert.deepEqual(claims.pseudo, [2, PSEUDO_PER_TEST]);
  // Saying yes to everything cannot reach the top: corrected, it is still 100%
  // of a band only when the made-up words were refused too.
  const everything = outcome(WORDS_PER_BAND, PSEUDO_PER_TEST);
  assert.deepEqual(everything, {
    reliable: false,
    falseAlarms: PSEUDO_PER_TEST,
    asked: PSEUDO_PER_TEST,
  });
  // Exactly at the limit still counts: 6 of 16 is 37.5%, 7 of 16 is not.
  assert.equal(outcome(8, 6).reliable, true);
  assert.equal(outcome(8, 7).reliable, false);
});

test("more known words never lower the estimate", () => {
  let last = -1;
  for (let share = 0; share <= WORDS_PER_BAND; share++) {
    const { estimate } = outcome(share).result;
    assert.ok(estimate >= last);
    last = estimate;
  }
});

test("an incomplete test is refused", () => {
  const items = buildTest(seeded(3));
  assert.throws(() => scoreTest(items, [true], DAY), /eksik/);
  assert.throws(
    () => scoreTest(items, answer(items, 3), "2026-13-40"),
    /eksik/,
  );
  assert.throws(
    () =>
      scoreTest(
        items.filter((item) => item.band !== "A1"),
        answer(
          items.filter((item) => item.band !== "A1"),
          3,
        ),
        DAY,
      ),
    /eksik/,
  );
});

test("saved results are validated strictly and kept newest-last up to twelve", () => {
  const { result } = outcome(4);
  assert.deepEqual(validateVocabularyTests([result]), [result]);
  assert.deepEqual(validateVocabularyTests([]), []);
  const bad = [
    "x",
    [null],
    [{ ...result, day: "2026-02-30" }],
    [{ ...result, estimate: LIST_SIZE + 1 }],
    [{ ...result, estimate: 10.5 }],
    [{ ...result, low: result.estimate + 50 }],
    [{ ...result, high: result.estimate - 50 }],
    [{ ...result, bands: { ...result.bands, B1: [9, 8] } }],
    [{ ...result, bands: { ...result.bands, B1: [-1, 8] } }],
    [{ ...result, bands: { A1: [1, 8] } }],
    [{ ...result, pseudo: [1] }],
    Array.from({ length: MAX_SAVED_TESTS + 1 }, () => result),
  ];
  for (const value of bad)
    assert.throws(() => validateVocabularyTests(value), /geçersiz/);
  let saved;
  for (let i = 0; i < MAX_SAVED_TESTS + 3; i++)
    saved = addVocabularyResult(saved, {
      ...result,
      estimate: 100 + i * 50,
      low: 0,
      high: 9000,
    });
  assert.equal(saved.length, MAX_SAVED_TESTS);
  assert.equal(saved.at(-1).estimate, 100 + (MAX_SAVED_TESTS + 2) * 50);
  assert.equal(saved[0].estimate, 100 + 3 * 50);
  assert.equal(addVocabularyResult(undefined, result).length, 1);
});

test("results live in the study preferences without disturbing the rest", () => {
  const { result } = outcome(5);
  const prefs = updateStudyPreferences(
    { dailyNewWordGoal: 7, weeklyReviewGoal: 20 },
    { vocabularyTests: [result] },
  );
  assert.deepEqual(prefs, {
    dailyNewWordGoal: 7,
    weeklyReviewGoal: 20,
    vocabularyTests: [result],
  });
  assert.deepEqual(
    validateStudyPreferences(JSON.parse(JSON.stringify(prefs))),
    prefs,
  );
  // Other preference edits keep the results; null drops them.
  assert.deepEqual(
    updateStudyPreferences(prefs, { dailyNewWordGoal: 3 }).vocabularyTests,
    [result],
  );
  assert.equal(
    "vocabularyTests" in
      updateStudyPreferences(prefs, { vocabularyTests: null }),
    false,
  );
  assert.equal(
    "vocabularyTests" in
      validateStudyPreferences({ dailyNewWordGoal: 5, vocabularyTests: [] }),
    false,
  );
  assert.throws(
    () =>
      validateStudyPreferences({ dailyNewWordGoal: 5, vocabularyTests: [{}] }),
    /geçersiz/,
  );
});

const card = (word, extra = {}) => ({
  id: `id-${word}-${extra.type ?? ""}`,
  word,
  meaning: "anlam",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const learned = {
  memorization: { addedOn: "2026-10-01", learnedOn: "2026-10-02", reviews: [] },
};

test("cards prove a floor: learned one-word cards, once each, by level", () => {
  const result = cardVocabulary(
    [
      card("house", { ...learned, level: "A1" }),
      card(" House ", { ...learned, level: "A1", type: "verb" }),
      card("garden", { ...learned, level: "A2" }),
      card("quiet", { ...learned, level: "B1" }),
      card("mystery", { ...learned }),
      card("odd", { ...learned, level: "Z9" }),
      card("give up", { ...learned, level: "B1" }),
      card("sea", { level: "A1" }),
    ],
    DAY,
  );
  assert.deepEqual(result, {
    total: 5,
    byLevel: { A1: 1, A2: 1, B1: 1, "": 2 },
  });
  assert.deepEqual(cardVocabulary([], DAY), { total: 0, byLevel: {} });
});

test("saved results survive a notebook round trip and a bad record is refused", async () => {
  const { validateNotebook } = await import("../src/model.ts");
  const { result } = outcome(5);
  const notebook = {
    version: 1,
    words: [],
    stories: [],
    grammar: [],
    studyPreferences: { dailyNewWordGoal: 5, vocabularyTests: [result] },
  };
  const back = validateNotebook(JSON.parse(JSON.stringify(notebook)));
  assert.deepEqual(back.studyPreferences.vocabularyTests, [result]);
  notebook.studyPreferences.vocabularyTests[0] = { ...result, day: "nope" };
  assert.throws(() => validateNotebook(notebook), /geçersiz/);
});
