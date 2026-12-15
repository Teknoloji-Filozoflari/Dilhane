import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { normalizeWord, parseCsv } from "./cefr.mjs";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
// A reader follows a text comfortably when about 95% of its running words are
// familiar; the estimate is the lowest level that covers that share.
export const COMFORT_COVERAGE = 0.95;
const MIN_RATED_WORDS = 20;
const rank = (level) => LEVELS.indexOf(level);
const lower = (a, b) => (!a ? b : !b ? a : rank(a) <= rank(b) ? a : b);

function lowestLevels(rows) {
  const map = new Map();
  for (const [word, level] of rows) {
    if (!LEVELS.includes(level)) continue;
    map.set(word, lower(map.get(word), level));
  }
  return map;
}

let tables;
// Curated lists (CEFR-J, Octanove) first; the computed Words-CEFR-Dataset covers
// inflected forms and rarer words. A word's easiest sense decides its level.
function loadTables() {
  if (tables) return tables;
  const csv = (name) =>
    readFileSync(new URL(`../resources/cefr/${name}`, import.meta.url), "utf8");
  const curated = lowestLevels(
    [
      ...parseCsv(csv("cefrj-vocabulary-profile-1.5.csv")).slice(1),
      ...parseCsv(csv("octanove-vocabulary-profile-c1c2-1.0.csv")).slice(1),
    ].flatMap(([headword, , level]) =>
      (headword ?? "")
        .split("/")
        .map((spelling) => [normalizeWord(spelling), level]),
    ),
  );
  const computed = lowestLevels(
    gunzipSync(
      readFileSync(
        new URL("../resources/cefr/computed-levels.csv.gz", import.meta.url),
      ),
    )
      .toString("utf8")
      .trim()
      .split("\n")
      .map((line) => {
        const [word, , level] = line.split(",");
        return [normalizeWord(word), level];
      }),
  );
  tables = { curated, computed };
  return tables;
}

const irregular = new Map(
  Object.entries({
    am: "be",
    is: "be",
    are: "be",
    was: "be",
    were: "be",
    been: "be",
    has: "have",
    had: "have",
    did: "do",
    done: "do",
    does: "do",
    went: "go",
    gone: "go",
    made: "make",
    said: "say",
    saw: "see",
    seen: "see",
    took: "take",
    taken: "take",
    came: "come",
    got: "get",
    gave: "give",
    given: "give",
    knew: "know",
    known: "know",
    thought: "think",
    told: "tell",
    found: "find",
    felt: "feel",
    left: "leave",
    kept: "keep",
    brought: "bring",
    bought: "buy",
    began: "begin",
    begun: "begin",
    ran: "run",
    sat: "sit",
    stood: "stand",
    wrote: "write",
    written: "write",
    spoke: "speak",
    spoken: "speak",
    ate: "eat",
    eaten: "eat",
    drank: "drink",
    children: "child",
    men: "man",
    women: "woman",
    people: "person",
    feet: "foot",
    teeth: "tooth",
    mice: "mouse",
    better: "good",
    best: "good",
    worse: "bad",
    worst: "bad",
  }),
);

// Base forms a running word may come from, most likely first.
export function lemmaCandidates(word) {
  const w = word.replace(/['’]s$/, "").replace(/['’]$/, "");
  const out = [w];
  const add = (value) => value.length > 1 && out.push(value);
  if (irregular.has(w)) add(irregular.get(w));
  const doubled = (stem) =>
    /([bdgklmnprt])\1$/.test(stem) ? stem.slice(0, -1) : stem;
  if (w.endsWith("ies")) add(w.slice(0, -3) + "y");
  if (w.endsWith("es")) add(w.slice(0, -2));
  if (w.endsWith("s") && !w.endsWith("ss")) add(w.slice(0, -1));
  if (w.endsWith("ied")) add(w.slice(0, -3) + "y");
  if (w.endsWith("ed")) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
    add(doubled(w.slice(0, -2)));
  }
  if (w.endsWith("ing")) {
    add(w.slice(0, -3));
    add(w.slice(0, -3) + "e");
    add(doubled(w.slice(0, -3)));
  }
  if (w.endsWith("ier")) add(w.slice(0, -3) + "y");
  if (w.endsWith("iest")) add(w.slice(0, -4) + "y");
  if (w.endsWith("er")) add(doubled(w.slice(0, -2)));
  if (w.endsWith("est")) add(doubled(w.slice(0, -3)));
  if (w.endsWith("ily")) add(w.slice(0, -3) + "y");
  if (w.endsWith("ly")) add(w.slice(0, -2));
  return [...new Set(out)];
}

export function wordLevel(word) {
  const { curated, computed } = loadTables();
  const key = normalizeWord(word).replace(/’/g, "'");
  const candidates = lemmaCandidates(key);
  for (const candidate of candidates)
    if (curated.has(candidate)) return curated.get(candidate);
  if (computed.has(key)) return computed.get(key);
  for (const candidate of candidates)
    if (computed.has(candidate)) return computed.get(candidate);
  return "";
}

// Estimates a text's CEFR level from the share of its running words each level
// covers, and lists the level of every distinct word for highlighting.
export function analyzeText(text) {
  const words = {};
  const counts = Object.fromEntries(LEVELS.map((level) => [level, 0]));
  let rated = 0;
  let unrated = 0;
  const pattern = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
  for (const match of text.matchAll(pattern)) {
    const token = match[0];
    const key = token.toLowerCase();
    if (!(key in words)) {
      const level =
        wordLevel(key) ||
        // Hyphenated compounds count as hard as their hardest known part.
        (key.includes("-")
          ? key
              .split("-")
              .map(wordLevel)
              .reduce((a, b) => (!a || !b ? "" : rank(a) >= rank(b) ? a : b))
          : "");
      words[key] = level;
    }
    const level = words[key];
    if (level) {
      counts[level]++;
      rated++;
    } else unrated++;
  }
  // Names and unlisted words are left out of the estimate rather than guessed.
  for (const key of Object.keys(words)) if (!words[key]) delete words[key];
  let covered = 0;
  const coverage = {};
  let estimate = "";
  for (const level of LEVELS) {
    covered += counts[level];
    coverage[level] = rated ? Math.round((1000 * covered) / rated) / 10 : 0;
    if (!estimate && rated && covered / rated >= COMFORT_COVERAGE)
      estimate = level;
  }
  return {
    estimate: rated >= MIN_RATED_WORDS ? estimate : "",
    rated,
    unrated,
    coverage,
    words,
  };
}
