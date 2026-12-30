import { germanKey, isGermanArticle, withArticle } from "./german.ts";
import type { Language, LanguageCode } from "./languages.ts";
import type { Word } from "./model.ts";
import { wordContexts } from "./word-context.ts";
export const PRACTICE_MODES = [
  ["classic", "Klasik kart"],
  ["en-tr", "Kelime → Türkçe"],
  ["tr-en", "Türkçe → Kelime"],
  ["written", "Yazılı cevap"],
  ["cloze", "Boşluk doldurma"],
  ["dictation", "Dikte"],
  // On the form of a word (see word-drills); these leave the schedule alone.
  ["article", "Artikel"],
  ["forms", "Fiil hâlleri"],
] as const;
export const practiceModes = (inflection: Language["inflection"]) =>
  PRACTICE_MODES.filter(
    ([key]) =>
      (key !== "article" || inflection === "de") &&
      (key !== "forms" || inflection !== "none"),
  );
// "İngilizce → Türkçe" in the language that is being learned. The names en-tr
// and tr-en are older than the other languages and stand for either direction.
export const practiceLabel = (mode: PracticeMode, language: string) =>
  PRACTICE_MODES.find(([key]) => key === mode)![1].replace("Kelime", language);
export type PracticeMode = (typeof PRACTICE_MODES)[number][0];
export type Direction = "en-tr" | "tr-en";
export type Evaluation = "correct" | "incorrect" | "uncertain";
export function normalizeAnswer(value: string, language: LanguageCode | "tr") {
  if (language === "de") return germanKey(value);
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase(language);
}
// German nouns may be answered with or without their article.
const plainAnswer = (value: string, language: LanguageCode | "tr") =>
  normalizeAnswer(value, language).replace(
    language === "de" ? /^(?:der|die|das) (?=\S+$)/ : /^$/,
    "",
  );
// The right word with the wrong article: gives the word as it should be.
export function articleSlip(word: Word, answer: string): string | null {
  const article = word.noun?.article;
  const [typed, noun, ...rest] = normalizeAnswer(answer, "de").split(" ");
  return article &&
    noun &&
    !rest.length &&
    isGermanArticle(typed) &&
    typed !== article &&
    noun === normalizeAnswer(word.word, "de")
    ? withArticle(word)
    : null;
}
function alternatives(value: string) {
  // Only explicit list delimiters. Slashes, parentheses and prose are ambiguous.
  return value
    .split(/[;,\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
}
export function meanings(word: Word): string[] {
  return [
    ...new Set(
      [
        word.meaning,
        ...(word.senses ?? []).map((sense) => sense.meaning),
        ...wordContexts(word).map((context) => context.meaning),
      ].flatMap(alternatives),
    ),
  ];
}
export function evaluateAnswer(
  word: Word,
  answer: string,
  direction: Direction,
  cloze = false,
  learned: LanguageCode = "en",
): Evaluation {
  const language = direction === "en-tr" ? "tr" : learned;
  const normalized = plainAnswer(answer, language);
  if (!normalized) return "incorrect";
  if (language === "de" && articleSlip(word, answer)) return "uncertain";
  const expected = direction === "en-tr" ? meanings(word) : [word.word];
  if (expected.some((value) => plainAnswer(value, language) === normalized))
    return "correct";
  if (
    direction === "tr-en" &&
    !cloze &&
    alternatives(word.synonyms).some(
      (value) => plainAnswer(value, learned) === normalized,
    )
  )
    return "uncertain";
  // Recognize a component of a composite explanation as uncertain, never as an
  // exact answer. Do not use edit distance, substring matching or strip negation.
  if (
    direction === "en-tr" &&
    expected.some((value) =>
      value
        .split(/[()/]/)
        .some((part) => normalizeAnswer(part, "tr") === normalized),
    )
  )
    return "uncertain";
  return "incorrect";
}
export function clozeExample(
  word: Word,
): { sentence: string; original: string; translation: string } | null {
  return clozeExamples(word)[0] ?? null;
}
export function clozeExamples(word: Word): {
  sentence: string;
  original: string;
  translation: string;
  meaning?: string;
  source?: string;
}[] {
  const escaped = word.word
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  if (!escaped) return [];
  const pattern = new RegExp(
    `(^|[^\\p{L}\\p{N}_'-])(${escaped})(?=$|[^\\p{L}\\p{N}_'-])`,
    "giu",
  );
  const examples: {
    example: string;
    translation: string;
    meaning?: string;
    source?: string;
  }[] = [
    ...wordContexts(word).map((context) => ({
      example: context.sentence,
      translation: context.translation,
      meaning: context.meaning,
      source:
        context.kind === "personal" ? "Kendi örneğim" : context.storyTitle,
    })),
    { example: word.example, translation: word.translation },
    ...(word.senses ?? []),
    ...(word.examples ?? []),
  ];
  const result: ReturnType<typeof clozeExamples> = [];
  for (const example of examples) {
    if (!example.example.trim()) continue;
    const sentence = example.example.replace(pattern, "$1_____");
    if (
      sentence !== example.example &&
      !result.some(
        (item) =>
          item.original === example.example &&
          item.meaning === ("meaning" in example ? example.meaning : undefined),
      )
    )
      result.push({
        sentence,
        original: example.example,
        translation: example.translation,
        ...(example.meaning !== undefined
          ? { meaning: example.meaning, source: example.source }
          : {}),
      });
  }
  return result;
}

// Includes content as well as both schedules: a stale prompt must not be scored
// against an edited meaning or consume a different repetition step.
export function practiceSnapshot(word: Word): string {
  return JSON.stringify([
    word.word,
    word.noun,
    word.meaning,
    word.senses,
    word.synonyms,
    word.example,
    word.examples,
    word.review,
    word.memorization,
    word.contexts,
    word.answerHistory,
  ]);
}
