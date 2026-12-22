// Finds the learner's saved words in running text, inflected forms included,
// and tells the root from its ending ("call" + "ed"). It works from spelling
// rules, so it can be fooled by look-alikes; the common ones are listed below.
import { nearMiss } from "./dictation.ts";
import { germanForms } from "./german.ts";
import { LANGUAGES, type LanguageCode } from "./languages.ts";
import { tokenize, type Word } from "./model.ts";
import { irregularForms } from "./verb-forms.ts";
import { wordTypeKey } from "./word-types.ts";

export type FindableWord = Pick<
  Word,
  "word" | "type" | "verbForms" | "noun" | "forms"
>;
// Spelling → how many of its first letters belong to the saved word.
type Forms = Map<string, number>;
export type WordMatch<W> = {
  word: W;
  start: number;
  end: number;
  // The parts that belong to the saved word itself, endings left out.
  roots: [start: number, end: number][];
};

// Closed-class words take no endings: "his" is not the plural of "hi".
const FUNCTION_TYPES = [
  "pronoun",
  "preposition",
  "conjunction",
  "determiner",
  "interjection",
];
const FUNCTION_WORDS = new Set(
  (
    "a an the this that these those i you he she it we they me him her us " +
    "them my your his its our their and or but if as at by for from in into " +
    "of off on onto out over to up with about so not no yes here there where " +
    "when who whom whose what which how why than then too very all any some " +
    "each every both many much more most can could will would shall should " +
    "may might must ought hi"
  ).split(" "),
);
// Words that only look like a form of another word. Found by generating the
// forms of every word in the CEFR lists and reading the ones that are headwords
// of their own.
const LOOKALIKES: Record<string, string> = {
  bit: "bitter",
  custom: "customs",
  doe: "does",
  even: "evening",
  fee: "feed",
  foreign: "foreigner",
  good: "goods",
  live: "liver",
  mr: "mrs",
  new: "news",
  numb: "number",
  outside: "outsider",
  overall: "overalls",
  own: "owner",
  premise: "premises",
  present: "presenter",
  short: "shorts",
  sometime: "sometimes",
  strange: "stranger",
  teenage: "teenager",
  tight: "tights",
};
// As nouns these have nothing to do with the verb spelled the same way:
// "born" is no form of the animal.
const NOUN_HOMOGRAPHS = new Set(
  "bear fly lead ring spring tear wind".split(" "),
);
const PLURALS: Record<string, string> = {
  child: "children",
  foot: "feet",
  goose: "geese",
  man: "men",
  mouse: "mice",
  ox: "oxen",
  person: "people",
  tooth: "teeth",
  woman: "women",
};
const F_TO_VES = new Set(
  "calf elf half knife leaf life loaf scarf self shelf thief wife wolf".split(
    " ",
  ),
);
const COMPARISONS: Record<string, string[]> = {
  bad: ["worse", "worst"],
  badly: ["worse", "worst"],
  far: ["farther", "farthest", "further", "furthest"],
  good: ["better", "best"],
  well: ["better", "best"],
};

const spelling = (value: string) =>
  value.toLocaleLowerCase("en").replaceAll("’", "'");
const syllables = (word: string) => (word.match(/[aeiouy]+/g) ?? []).length;
// "given" keeps "give" and "written" keeps "writ"; "went" shares nothing with
// "go", so all of it counts as the word.
function sharedRoot(base: string, form: string): number {
  for (const stem of [base, base.replace(/e$/, "")])
    if (form.length > stem.length && form.startsWith(stem)) return stem.length;
  return form.length;
}
// Joins an ending that starts with a vowel: -ed, -ing, -er, -est.
function join(base: string, ending: string): [string, number][] {
  const size = base.length;
  if (/[^aeiou]y$/.test(base) && !ending.startsWith("i"))
    return [[base.slice(0, -1) + "i" + ending, size]];
  if (base.endsWith("e")) {
    if (ending.startsWith("e")) return [[base + ending.slice(1), size]];
    if (base.endsWith("ie"))
      return [[base.slice(0, -2) + "y" + ending, size - 1]];
    if (!/[eoy]e$/.test(base)) return [[base.slice(0, -1) + ending, size - 1]];
  }
  if (base.endsWith("ic")) return [[base + "k" + ending, size]];
  const plain: [string, number] = [base + ending, size];
  if (!/(?:[^aeiou]|qu)[aeiou][bdfgklmnprtvz]$/.test(base)) return [plain];
  const doubled: [string, number] = [base + base.at(-1) + ending, size];
  // "hopped" comes from "hop", "hoped" from "hope". Longer words go either way.
  return syllables(base) === 1 ? [doubled] : [plain, doubled];
}
function withS(base: string): [string, number][] {
  const size = base.length;
  if (/[^aeiou]y$/.test(base)) return [[base.slice(0, -1) + "ies", size]];
  if (F_TO_VES.has(base)) {
    const form = base.replace(/fe?$/, "ves");
    return [[form, form.length - 2]];
  }
  if (/man$/.test(base) && !/(?:hu|ger|ro|tto)man$/.test(base))
    return [[base.slice(0, -3) + "men", size]];
  const forms: [string, number][] = [];
  if (/(?:s|x|z|ch|sh|o)$/.test(base)) forms.push([base + "es", size]);
  if (/(?:[^aeiou]|qu)[aeiou]z$/.test(base)) forms.push([base + "zes", size]);
  if (!/(?:s|x|z|sh)$/.test(base)) forms.push([base + "s", size]);
  return forms;
}

function baseForms(base: string, type: string): Forms {
  const forms: Forms = new Map([[base, base.length]]);
  const add = (list: [string, number][]) => {
    for (const [form, root] of list)
      if (!forms.has(form) && LOOKALIKES[base] !== form) forms.set(form, root);
  };
  const whole = (list: string[]) =>
    add(list.map((form) => [form, sharedRoot(base, form)]));
  if (base === "be") {
    whole(["am", "is", "are", "was", "were", "been", "being"]);
    return forms;
  }
  if (FUNCTION_TYPES.includes(type) || FUNCTION_WORDS.has(base)) return forms;
  if (type === "adjective" || type === "adverb") {
    whole(COMPARISONS[base] ?? []);
    if (!COMPARISONS[base]) add([...join(base, "er"), ...join(base, "est")]);
  }
  if (type === "adverb") return forms;
  if (PLURALS[base]) whole([PLURALS[base]]);
  add(withS(base));
  if (["noun", "pending", "other"].includes(type))
    for (const form of [base, PLURALS[base]])
      if (form) add([[form + "'s", base.length]]);
  if (base === "have") whole(["has"]);
  // The type often comes from a dictionary that lists the noun first ("call"),
  // so nouns take verb endings too.
  const irregular = irregularForms(base);
  if (!(type === "noun" && NOUN_HOMOGRAPHS.has(base))) whole(irregular);
  if (!irregular.length) add(join(base, "ed"));
  add(join(base, "ing"));
  return forms;
}

// Every spelling a saved single word may have in a text. A language without
// rules here is matched by the same spelling only.
export function wordForms(
  card: FindableWord,
  language: LanguageCode = "en",
): Forms {
  const { inflection } = LANGUAGES[language];
  if (inflection === "de") return germanForms(card);
  const word = spelling(card.word.trim());
  if (inflection === "none") return new Map([[word, word.length]]);
  const type = wordTypeKey(card.type);
  const forms = baseForms(word, type);
  // "called" saved as it stands still belongs to "call".
  const base = spelling(card.verbForms?.base.trim() ?? "");
  if (/^[a-z]+$/.test(base) && base !== word) {
    const family = baseForms(base, type);
    if (family.has(word))
      for (const [form, root] of family) forms.set(form, root);
  }
  for (const form of [card.verbForms?.past, card.verbForms?.participle])
    for (const variant of spelling(form ?? "").split(/\s*[/,]\s*/))
      if (/^[a-z]+$/.test(variant) && !forms.has(variant))
        forms.set(variant, sharedRoot(base || word, variant));
  return forms;
}

type Phrase<W> = { word: W; tokens: Forms[]; gaps: string[] };
const gap = (text: string) =>
  /\n\s*\n/.test(text) ? "¶" : text.replace(/\s+/g, " ").trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Single<W> = { word: W; root: number; exact: boolean };
export function createWordFinder<W extends FindableWord>(
  words: readonly W[],
  language: LanguageCode = "en",
) {
  const german = LANGUAGES[language].inflection === "de";
  const singles = new Map<string, Single<W>>();
  // German nouns are capitalised, which tells "der Weg" from "weg".
  const nouns = new Map<string, Single<W>>();
  const single = (token: string) =>
    (/^\p{Lu}/u.test(token) && nouns.get(spelling(token))) ||
    singles.get(spelling(token));
  const phrases = new Map<string, Phrase<W>[]>();
  const others: { word: W; pattern: RegExp }[] = [];
  for (const word of words) {
    const tokens = tokenize(word.word.trim());
    const inner = tokens.filter((token) => token.isWord);
    if (
      !inner.length ||
      tokens.some((token) => !token.isWord && /[\p{L}\p{N}]/u.test(token.text))
    ) {
      // Digits: look for the text as it is written.
      const text = word.word.trim();
      if (/[\p{L}\p{N}]/u.test(text))
        others.push({
          word,
          pattern: new RegExp(
            `(?<![\\p{L}\\p{N}])${text.split(/\s+/).map(escape).join("\\s+")}(?![\\p{L}\\p{N}])`,
            "giu",
          ),
        });
    } else if (inner.length === 1) {
      const exact = spelling(inner[0].text);
      const target =
        german && wordTypeKey(word.type) === "noun" ? nouns : singles;
      for (const [form, root] of wordForms(
        { ...word, word: exact },
        language,
      )) {
        // A card for the very form in the text beats a card for its base.
        const known = target.get(form);
        if (!known || (form === exact && !known.exact))
          target.set(form, { word, root, exact: form === exact });
      }
    } else {
      const forms = inner.map((token) =>
        language === "en"
          ? baseForms(spelling(token.text), "phrase")
          : new Map([[spelling(token.text), token.text.length]]),
      );
      const phrase = {
        word,
        tokens: forms,
        gaps: inner
          .slice(1)
          .map((token, i) =>
            gap(word.word.trim().slice(inner[i].end, token.start)),
          ),
      };
      for (const first of forms[0].keys())
        phrases.set(first, [...(phrases.get(first) ?? []), phrase]);
    }
  }
  // "look at" before "look": the longest saved phrase wins.
  for (const list of phrases.values())
    list.sort((a, b) => b.tokens.length - a.tokens.length);

  function find(text: string): WordMatch<W>[] {
    const tokens = tokenize(text).filter((token) => token.isWord);
    const keys = tokens.map((token) => spelling(token.text));
    const matches: WordMatch<W>[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const phrase = phrases
        .get(keys[i])
        ?.find(({ tokens: forms, gaps }) =>
          forms.every(
            (form, k) =>
              form.has(keys[i + k]) &&
              (!k ||
                gap(text.slice(tokens[i + k - 1].end, tokens[i + k].start)) ===
                  gaps[k - 1]),
          ),
        );
      if (phrase) {
        const last = i + phrase.tokens.length - 1;
        matches.push({
          word: phrase.word,
          start: tokens[i].start,
          end: tokens[last].end,
          roots: phrase.tokens.map((form, k) => [
            tokens[i + k].start,
            tokens[i + k].start + form.get(keys[i + k])!,
          ]),
        });
        i = last;
        continue;
      }
      const found = single(tokens[i].text);
      if (found)
        matches.push({
          word: found.word,
          start: tokens[i].start,
          end: tokens[i].end,
          roots: [[tokens[i].start, tokens[i].start + found.root]],
        });
    }
    for (const { word, pattern } of others)
      for (const found of text.matchAll(pattern)) {
        const start = found.index;
        const end = start + found[0].length;
        if (!matches.some((match) => match.start < end && match.end > start))
          matches.push({ word, start, end, roots: [[start, end]] });
      }
    return matches.sort((a, b) => a.start - b.start);
  }
  return {
    find,
    // The card a single word of a text belongs to, if any.
    card: (token: string) => single(token)?.word,
  };
}

// Where a card's own word stands in one of its example sentences. `selection`
// is what was picked in the story, for cards whose word was changed later. A
// small typo in a long word still counts: the example is known to be about it.
export function findInExample(
  sentence: string,
  card: FindableWord,
  selection = "",
  language: LanguageCode = "en",
): WordMatch<FindableWord>[] {
  const direct = createWordFinder([card], language).find(sentence);
  if (direct.length) return direct;
  if (selection.trim()) {
    const picked = createWordFinder(
      [{ word: selection, type: "preposition" }],
      language,
    ).find(sentence);
    if (picked.length) return picked;
  }
  const word = spelling(card.word.trim());
  if (word.length < 6) return [];
  return tokenize(sentence)
    .filter((token) => token.isWord && nearMiss(word, spelling(token.text)))
    .map(({ start, end }) => ({
      word: card,
      start,
      end,
      roots: [[start, end]],
    }));
}

// Cuts the part of a text that starts at `offset` into root and other pieces.
export function rootPieces(
  text: string,
  offset: number,
  match?: Pick<WordMatch<unknown>, "roots">,
): { text: string; root: boolean }[] {
  const pieces: { text: string; root: boolean }[] = [];
  let at = 0;
  for (const [start, end] of match?.roots ?? []) {
    const from = Math.max(at, start - offset);
    const to = Math.min(text.length, end - offset);
    if (to <= from) continue;
    if (from > at) pieces.push({ text: text.slice(at, from), root: false });
    pieces.push({ text: text.slice(from, to), root: true });
    at = to;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), root: false });
  return pieces;
}
