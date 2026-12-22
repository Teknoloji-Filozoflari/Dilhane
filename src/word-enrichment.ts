import { germanKey } from "./german.ts";
import type { LanguageCode } from "./languages.ts";
import type { Notebook, NounForms, VerbForms, Word } from "./model";
import { lookupVerbForms } from "./verb-forms.ts";
import { isVerbType } from "./word-types.ts";

export type WordLookup = {
  word: string;
  meaning: string;
  definition: string;
  type: string;
  synonyms: string;
  antonyms: string;
  example: string;
  translation: string;
  level: string;
  levelSource: string;
  sources: string;
  warnings: string[];
  // German: article and plural, principal parts and the inflected spellings.
  noun?: NounForms;
  verbForms?: VerbForms;
  forms?: string[];
  // The dictionary form when an inflected one was looked up.
  base?: string;
};
export const normalizeWord = (value: string) =>
  value.trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ");
export function relatedWords(
  word: Pick<Word, "word" | "synonyms" | "antonyms">,
): string[] {
  const items = `${word.synonyms},${word.antonyms}`
    .replace(/\([^)]*\)/g, "")
    .split(/[,;\n]+/)
    .map(normalizeWord);
  return [...new Set(items)].filter(
    (value) =>
      value !== normalizeWord(word.word) &&
      /^[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+)*$/u.test(value) &&
      value.length <= 100,
  );
}
// Fills only what the learner left empty. A German card saved as it stood in a
// text ("Häuser", "ging") becomes the dictionary form, unless its meaning was
// already written for the form itself or that word has a card.
function fillGerman(next: Word, result: WordLookup, taken: Set<string>) {
  const untouched = !next.meaning.trim();
  if (result.base && untouched && !taken.has(germanKey(result.base)))
    next.word = result.base;
  // "bahnhof" is spelled "Bahnhof"; any other difference is the learner's.
  else if (next.word.toLowerCase() === result.word.toLowerCase())
    next.word = result.word;
  if (result.base && next.word !== result.base) {
    // The card keeps its form; article and plural would belong to the base.
    next.verbForms ??= result.verbForms;
    return;
  }
  if (result.noun)
    next.noun = {
      article: next.noun?.article || result.noun.article,
      plural: next.noun?.plural || result.noun.plural,
    };
  if (result.forms?.length) next.forms = result.forms;
  if (result.verbForms) {
    const own = next.verbForms;
    next.verbForms = {
      base: own?.base || result.verbForms.base,
      past: own?.past || result.verbForms.past,
      participle: own?.participle || result.verbForms.participle,
      regularity: own?.regularity || result.verbForms.regularity,
      present: own?.present || result.verbForms.present,
      auxiliary: own?.auxiliary || result.verbForms.auxiliary,
    };
  }
}
export function mergeLookup(
  current: Word,
  result: WordLookup,
  language: LanguageCode = "en",
  // The other cards of the notebook.
  others: readonly Word[] = [],
): Word {
  const next = { ...current };
  if (language === "de")
    fillGerman(
      next,
      result,
      new Set(others.map((word) => germanKey(word.word))),
    );
  for (const field of [
    "meaning",
    "definition",
    "type",
    "example",
    "sources",
  ] as const) {
    if (!next[field]?.trim() && result[field]) next[field] = result[field];
  }
  // A dictionary example translation must never be paired with the user's different example.
  if (
    !next.translation &&
    normalizeWord(next.example) === normalizeWord(result.example)
  )
    next.translation = result.translation;
  if (!current.example?.trim() && result.example && result.sources)
    next.sources = [
      ...new Set(
        [current.sources, result.sources]
          .filter(Boolean)
          .flatMap((source) => source!.split("\n")),
      ),
    ].join("\n");
  if (!next.level) {
    next.level = result.level || "";
    next.levelSource = result.levelSource;
  }
  if (language === "en" && isVerbType(next.type)) {
    const forms = lookupVerbForms(next.word);
    if (forms && !next.verbForms?.past && !next.verbForms?.participle)
      next.verbForms = forms;
  }
  return next;
}
// Capitals matter outside English: "Bahnhof" must not become "bahnhof".
const asWritten = (word: Pick<Word, "synonyms" | "antonyms">, name: string) =>
  `${word.synonyms},${word.antonyms}`
    .replace(/\([^)]*\)/g, "")
    .split(/[,;\n]+/)
    .map((item) => item.trim().replace(/\s+/g, " "))
    .find((item) => normalizeWord(item) === name) ?? name;
export function addRelatedCards(
  data: Notebook,
  parent: Word,
  makeId: () => string,
  language: LanguageCode = "en",
): Notebook {
  const seen = new Set(data.words.map((word) => normalizeWord(word.word)));
  const added: Word[] = [];
  for (const name of relatedWords(parent)) {
    if (seen.has(name)) continue;
    seen.add(name);
    added.push({
      id: makeId(),
      word: language === "en" ? name : asWritten(parent, name),
      meaning: "",
      type: parent.type,
      synonyms: "",
      antonyms: "",
      example: "",
      translation: "",
      storyId: "",
      level: "",
      generatedFrom: parent.word,
    });
  }
  return { ...data, words: [...data.words, ...added] };
}
