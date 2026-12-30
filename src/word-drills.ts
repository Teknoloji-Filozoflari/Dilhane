// Short exercises on the form of a word: the article of a German noun and the
// principal parts of a verb. They only train the form, so they leave the
// repetition schedule of the card alone: knowing "der" is not knowing the word.
import { germanKey, isGermanArticle, type GermanArticle } from "./german.ts";
import type { LanguageCode } from "./languages.ts";
import type { VerbForms, Word } from "./model.ts";
import { lookupVerbForms } from "./verb-forms.ts";
import { isVerbType, wordTypeKey } from "./word-types.ts";

export type DrillKind = "article" | "forms";
export const DRILL_ROUND = 10;

type FormCard = Pick<Word, "word" | "type"> &
  Partial<Pick<Word, "noun" | "verbForms">>;
const variants = (form: string) =>
  form
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);

export const articleOf = (word: FormCard): GermanArticle | "" =>
  isGermanArticle(word.noun?.article) ? word.noun.article : "";

// The forms on the card. English cards without them get those of the built-in
// table, and "give up" those of "give".
export function verbFormsOf(
  word: FormCard,
  language: LanguageCode,
): VerbForms | null {
  if (!isVerbType(word.type)) return null;
  const own = word.verbForms;
  if (own?.past.trim() && own.participle.trim()) return own;
  if (language !== "en") return null;
  const [verb, ...rest] = word.word.trim().toLowerCase().split(/\s+/);
  const found = lookupVerbForms(verb);
  if (!found || found.base !== verb) return null;
  const whole = (form: string) =>
    variants(form)
      .map((part) => [part, ...rest].join(" "))
      .join(" / ");
  return {
    ...found,
    base: whole(found.base),
    past: whole(found.past),
    participle: whole(found.participle),
  };
}

const HELPERS: Record<string, string> = { haben: "hat", sein: "ist" };
const perfect = (forms: VerbForms) =>
  [HELPERS[forms.auxiliary ?? ""], forms.participle].filter(Boolean).join(" ");

// "went · gone", "geht · ging · ist gegangen": shown next to the verb itself.
export function formsTag(word: FormCard, language: LanguageCode): string {
  const forms = verbFormsOf(word, language);
  if (!forms) return "";
  return (
    language === "de"
      ? [forms.present, forms.past, perfect(forms)]
      : [forms.past, forms.participle]
  )
    .filter(Boolean)
    .join(" · ");
}

export type FormQuestion = { label: string; example: string; answer: string };
export function formQuestions(
  word: FormCard,
  language: LanguageCode,
): FormQuestion[] {
  const forms = verbFormsOf(word, language);
  if (!forms) return [];
  return language === "de"
    ? [
        {
          label: "Präteritum",
          example: "machen → machte",
          answer: forms.past,
        },
        {
          label: "Perfekt",
          example: "machen → hat gemacht",
          answer: perfect(forms),
        },
      ]
    : [
        { label: "V2 (geçmiş zaman)", example: "", answer: forms.past },
        {
          label: "V3 (past participle)",
          example: "",
          answer: forms.participle,
        },
      ];
}

const key = (value: string, language: LanguageCode) =>
  language === "de"
    ? germanKey(value).replace(/^(?:er|ich) /, "")
    : value.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

// "was" and "was / were" both answer "was / were". The helper verb of the
// German perfect may be left out, but a wrong one is a mistake.
export function formCorrect(
  answer: string,
  expected: string,
  language: LanguageCode,
): boolean {
  const typed = variants(answer).map((part) => key(part, language));
  const right = variants(expected).flatMap((part) => {
    const whole = key(part, language);
    return language === "de"
      ? [whole, whole.replace(/^(?:hat|ist) /, "")]
      : [whole];
  });
  return !!typed.length && typed.every((part) => right.includes(part));
}

export function drillWords<W extends FormCard>(
  words: W[],
  kind: DrillKind,
  language: LanguageCode,
): W[] {
  return words.filter((word) =>
    kind === "article"
      ? wordTypeKey(word.type) === "noun" && !!articleOf(word)
      : formQuestions(word, language).length > 0,
  );
}

// The ids of one round, drawn at random.
export function drillRound(
  words: Pick<Word, "id">[],
  random: () => number = Math.random,
): string[] {
  const ids = words.map((word) => word.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, DRILL_ROUND);
}
