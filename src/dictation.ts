// Dictation: a sentence is read aloud and the learner types what they heard.
// The typed text is lined up with the original word by word, ignoring case
// and punctuation, so one slip does not turn every following word wrong.
import { germanKey } from "./german.ts";
import type { LanguageCode } from "./languages.ts";
import type { Word } from "./model.ts";
import type { Evaluation } from "./word-practice.ts";

export type DictationToken = {
  // The word as written in the sentence.
  expected: string;
  // What was typed in its place, when something was.
  typed?: string;
  // correct: same word; close: a spelling slip; wrong: another word;
  // missing: nothing typed for it.
  status: "correct" | "close" | "wrong" | "missing";
};
export type DictationResult = {
  tokens: DictationToken[];
  // Typed words that match nothing in the sentence.
  extra: string[];
  correct: number;
  close: number;
  // 0–1: a close word counts half, an extra word takes half a word away.
  accuracy: number;
  exact: boolean;
};

const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
const NUMBERS: Record<string, string> = Object.fromEntries(
  [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
    "twenty",
  ].map((name, index) => [String(index), name]),
);
for (const [digits, name] of [
  ["30", "thirty"],
  ["40", "forty"],
  ["50", "fifty"],
  ["60", "sixty"],
  ["70", "seventy"],
  ["80", "eighty"],
  ["90", "ninety"],
  ["100", "hundred"],
])
  NUMBERS[digits] = name;

// The words of a text as written, without the punctuation around them.
export function dictationWords(text: string): string[] {
  return text.normalize("NFC").match(WORD) ?? [];
}
// What two spellings are compared by: case, curly quotes and spoken numbers
// ("3" is read aloud as "three") do not count as differences.
export function dictationKey(
  word: string,
  language: LanguageCode = "en",
): string {
  if (language === "de") return germanKey(word);
  const key = word.toLowerCase().replaceAll("’", "'");
  if (language !== "en") return key;
  return NUMBERS[key] ?? key;
}

// Edit distance where swapping two neighbouring letters costs one.
function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [
    i,
    ...Array<number>(b.length).fill(0),
  ]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  return rows[a.length][b.length];
}
// A spelling slip: one letter off in a short word, up to a quarter of the
// letters in a longer one.
export function nearMiss(expected: string, typed: string): boolean {
  const longest = Math.max(expected.length, typed.length);
  // Very short words differ too easily: "is" and "it" are different words.
  if (longest < 4) return false;
  return distance(expected, typed) <= Math.max(1, Math.floor(longest / 4));
}

export function compareDictation(
  sentence: string,
  typedText: string,
  language: LanguageCode = "en",
): DictationResult {
  const key = (word: string) => dictationKey(word, language);
  const original = dictationWords(sentence);
  const typed = dictationWords(typedText);
  const keys = original.map(key);
  const heard = typed.map(key);
  const n = original.length;
  const m = typed.length;
  const pair = (i: number, j: number) =>
    keys[i] === heard[j] ? 2 : nearMiss(keys[i], heard[j]) ? 1 : -1;
  // Global alignment: matches score, mismatches and gaps cost.
  const score = Array.from({ length: n + 1 }, () =>
    Array<number>(m + 1).fill(0),
  );
  for (let i = 1; i <= n; i++) score[i][0] = -i;
  for (let j = 1; j <= m; j++) score[0][j] = -j;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      score[i][j] = Math.max(
        score[i - 1][j - 1] + pair(i - 1, j - 1),
        score[i - 1][j] - 1,
        score[i][j - 1] - 1,
      );
  const tokens: DictationToken[] = [];
  const extra: string[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (
      i > 0 &&
      j > 0 &&
      score[i][j] === score[i - 1][j - 1] + pair(i - 1, j - 1)
    ) {
      const value = pair(i - 1, j - 1);
      tokens.push({
        expected: original[i - 1],
        typed: typed[j - 1],
        status: value === 2 ? "correct" : value === 1 ? "close" : "wrong",
      });
      i--;
      j--;
    } else if (i > 0 && (j === 0 || score[i][j] === score[i - 1][j] - 1)) {
      tokens.push({ expected: original[i - 1], status: "missing" });
      i--;
    } else {
      extra.push(typed[j - 1]);
      j--;
    }
  }
  tokens.reverse();
  extra.reverse();
  const correct = tokens.filter((token) => token.status === "correct").length;
  const close = tokens.filter((token) => token.status === "close").length;
  return {
    tokens,
    extra,
    correct,
    close,
    accuracy: n
      ? Math.max(0, (correct + 0.5 * close - 0.5 * extra.length) / n)
      : 0,
    exact: n > 0 && correct === n && !extra.length,
  };
}

// The words of `sentence` that are the practised word itself.
function targetRange(
  word: Word,
  sentence: string,
  language: LanguageCode,
): [number, number] | null {
  const spell = (text: string) => dictationKey(text, language);
  const target = dictationWords(word.word).map(spell);
  const keys = dictationWords(sentence).map(spell);
  if (!target.length) return null;
  for (let start = 0; start + target.length <= keys.length; start++)
    if (target.every((key, offset) => keys[start + offset] === key))
      return [start, start + target.length];
  return null;
}

// How well the practised word itself was heard, and the answer that implies:
// the word right and most of the sentence right is a correct answer, a
// spelling slip or a weaker sentence leaves the verdict to the learner, and a
// missed word is a miss.
export function gradeDictation(
  word: Word,
  sentence: string,
  typedText: string,
  language: LanguageCode = "en",
): {
  result: DictationResult;
  target: "correct" | "close" | "wrong";
  evaluation: Evaluation;
} {
  const result = compareDictation(sentence, typedText, language);
  const range = targetRange(word, sentence, language);
  const hit = range ? result.tokens.slice(range[0], range[1]) : [];
  const target = !hit.length
    ? "wrong"
    : hit.every((token) => token.status === "correct")
      ? "correct"
      : hit.every(
            (token) => token.status === "correct" || token.status === "close",
          )
        ? "close"
        : "wrong";
  const evaluation: Evaluation =
    target === "wrong"
      ? "incorrect"
      : target === "correct" && result.accuracy >= 0.8
        ? "correct"
        : "uncertain";
  return { result, target, evaluation };
}
