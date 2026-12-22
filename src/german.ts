// What the app knows about German spelling: articles, spellings that count as
// the same, and the forms a card's word takes in a text. The dictionary's own
// forms are saved on the card; the rules here add what tables leave out and
// cover cards that were typed by hand.
import type { Word } from "./model.ts";
import { isVerbType, wordTypeKey } from "./word-types.ts";

export const GERMAN_ARTICLES = ["der", "die", "das"] as const;
export type GermanArticle = (typeof GERMAN_ARTICLES)[number];
export const isGermanArticle = (value: unknown): value is GermanArticle =>
  GERMAN_ARTICLES.includes(value as GermanArticle);

// "der Bahnhof" → article and noun. Only a single capitalised word after an
// article is taken for its noun ("das heißt" is not one), or any single word
// when it is known to be a noun, which then gets its capital.
export function splitArticle(
  text: string,
  noun = false,
): { article: GermanArticle | ""; word: string } {
  const word = text.trim().replace(/\s+/g, " ");
  const [, article, name] =
    word.match(/^([Dd](?:er|ie|as)) (\p{L}[\p{L}\p{M}'’-]*)$/u) ?? [];
  if (!article || (!noun && !/^\p{Lu}/u.test(name)))
    return { article: "", word };
  return {
    article: article.toLowerCase() as GermanArticle,
    word: name[0].toUpperCase() + name.slice(1),
  };
}

// Typing without a German keyboard is no mistake: "Strasse" and "schoen" are
// "Straße" and "schön"; neither is a missing capital.
export const germanKey = (text: string) =>
  text
    .normalize("NFC")
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .replaceAll("’", "'")
    .trim()
    .replace(/\s+/g, " ");

type GermanCard = Pick<Word, "word" | "type" | "noun" | "verbForms" | "forms">;
const ADJECTIVE_ENDINGS = ["e", "en", "er", "es", "em"];
const SEPARABLE =
  /^(ab|an|auf|aus|bei|dar|ein|empor|fehl|fest|fort|frei|her|heraus|herein|hin|hinaus|hinein|los|mit|nach|nieder|statt|teil|vor|vorbei|weg|weiter|zu|zurück|zusammen)(?=\p{L}{4})/u;
const INSEPARABLE = /^(be|emp|ent|er|ge|miss|ver|zer)(?=\p{L}{3})/u;

// "steht auf" stands together in a subordinate clause: "aufsteht".
function joined(form: string): string {
  const found = form.match(/^(\S+) (\S+)$/);
  return found ? found[2] + found[1] : form;
}
function pastForms(past: string): string[] {
  if (past.endsWith("e")) return [past, past + "st", past + "n", past + "t"];
  const link = /[dtsßz]$/.test(past) ? "e" : "";
  return [past, `${past}${link}st`, `${past}en`, `${past}${link}t`];
}
function verbFormsByRule(infinitive: string, card: GermanCard): string[] {
  if (!/(?:en|eln|ern|tun|sein)$/.test(infinitive)) return [];
  const stem = infinitive.replace(/e?n$/, "");
  const link = /(?:[dt]|[^aeiouäöülrh][mn])$/.test(stem) ? "e" : "";
  const present = joined(card.verbForms?.present?.trim().toLowerCase() ?? "");
  const past = joined(card.verbForms?.past.trim().toLowerCase() ?? "");
  const participle = card.verbForms?.participle.trim().toLowerCase() ?? "";
  const separable = infinitive.match(SEPARABLE)?.[1] ?? "";
  const inner = stem.slice(separable.length);
  const forms = [
    infinitive,
    stem + "e",
    stem + link + "t",
    stem + link + "st",
    ...(/[sßxz]$/.test(stem) ? [stem + "t"] : []),
    infinitive + "d",
    ...ADJECTIVE_ENDINGS.map((ending) => infinitive + "d" + ending),
    // "aufzustehen"
    ...(separable
      ? [`${separable}zu${infinitive.slice(separable.length)}`]
      : []),
  ];
  // "liest" gives "liest", "fährt" gives "fährst".
  if (present) forms.push(present, present.replace(/t$/, "st"));
  forms.push(...pastForms(past || `${stem}${link}te`));
  const regular =
    INSEPARABLE.test(inner) || stem.endsWith("ier")
      ? `${stem}${link}t`
      : `${separable}ge${inner}${link}t`;
  const third = participle || regular;
  forms.push(third, ...ADJECTIVE_ENDINGS.map((ending) => third + ending));
  return forms;
}
function adjectiveForms(base: string): string[] {
  if (base === "hoch") base = "hoh";
  const stem = /[^aeiou]el$/.test(base)
    ? base.replace(/el$/, "l")
    : /(?:au|eu)er$/.test(base)
      ? base.replace(/er$/, "r")
      : base.replace(/e$/, "");
  return ADJECTIVE_ENDINGS.map((ending) => stem + ending);
}
function nounForms(base: string, card: GermanCard): string[] {
  const plural = card.noun?.plural.trim().toLowerCase() ?? "";
  const forms: string[] = [];
  if (card.noun?.article !== "die")
    forms.push(base + "s", base + "es", base + "e");
  if (plural) forms.push(plural, /[ns]$/.test(plural) ? plural : plural + "n");
  return forms;
}

// Every spelling the card's word may have in a text, in lower case, with how
// many of its first letters belong to the word itself.
export function germanForms(card: GermanCard): Map<string, number> {
  const base = splitArticle(card.word).word.toLowerCase();
  const type = wordTypeKey(card.type);
  const stem = isVerbType(card.type)
    ? base.replace(/e?n$/, "")
    : base.replace(/e$/, "");
  const forms = new Map<string, number>();
  const add = (list: string[]) => {
    for (const form of list)
      if (form && !/\s/.test(form) && !forms.has(form))
        forms.set(
          form,
          form.startsWith(base)
            ? base.length
            : stem.length > 1 && form.startsWith(stem)
              ? stem.length
              : form.length,
        );
  };
  add([base]);
  add((card.forms ?? []).map((form) => joined(form.toLowerCase())));
  if (type === "noun") add(nounForms(base, card));
  else if (isVerbType(card.type)) {
    const infinitive = card.verbForms?.base.trim().toLowerCase() || base;
    add(verbFormsByRule(infinitive, card));
  } else if (type === "adjective") {
    add(adjectiveForms(base));
    // Comparative and superlative come from the dictionary and are declined too.
    for (const form of card.forms ?? [])
      add(adjectiveForms(form.toLowerCase().replace(/sten$/, "st")));
  }
  return forms;
}

// "er geht · ging · ist gegangen": what a learner memorises of a verb.
export function germanVerbLine(word: Pick<Word, "type" | "verbForms">): string {
  const forms = word.verbForms;
  if (!forms || !isVerbType(word.type)) return "";
  const helper = { haben: "hat ", sein: "ist " }[forms.auxiliary ?? ""] ?? "";
  return [
    forms.present && `er ${forms.present}`,
    forms.past,
    forms.participle && helper + forms.participle,
  ]
    .filter(Boolean)
    .join(" · ");
}

// The word as a learner should see it: nouns with their article.
export const withArticle = (
  word: Pick<Word, "word"> & Partial<Pick<Word, "noun">>,
) => (word.noun?.article ? `${word.noun.article} ${word.word}` : word.word);
