// The languages that can be learned, and what the app can do in each. Screens
// ask this table instead of comparing language codes.
export const LANGUAGE_CODES = [
  "en",
  "de",
  "es",
  "fr",
  "it",
  "pt",
  "nl",
  "sv",
  "pl",
  "ru",
] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];
export type Language = {
  code: LanguageCode;
  // Turkish name, as shown in the interface.
  name: string;
  // For speech.
  locale: string;
  // Automatic dictionary with Turkish meanings, and sentence translation.
  dictionary: boolean;
  translation: boolean;
  // How an inflected word in a text finds its card; "none" is same spelling.
  inflection: "en" | "de" | "none";
  // CEFR estimate of words and texts, and the vocabulary size test.
  levels: boolean;
  family: boolean;
  packs: boolean;
  // Ready-made grammar: tenses, modality and lessons.
  grammarGuide: boolean;
};
const plain = (code: LanguageCode, name: string, locale: string): Language => ({
  code,
  name,
  locale,
  dictionary: false,
  translation: false,
  inflection: "none",
  levels: false,
  family: false,
  packs: false,
  grammarGuide: false,
});
export const LANGUAGES: Record<LanguageCode, Language> = {
  en: {
    code: "en",
    name: "İngilizce",
    locale: "en-US",
    dictionary: true,
    translation: true,
    inflection: "en",
    levels: true,
    family: true,
    packs: true,
    grammarGuide: true,
  },
  de: {
    ...plain("de", "Almanca", "de-DE"),
    dictionary: true,
    translation: true,
    inflection: "de",
  },
  es: plain("es", "İspanyolca", "es-ES"),
  fr: plain("fr", "Fransızca", "fr-FR"),
  it: plain("it", "İtalyanca", "it-IT"),
  pt: plain("pt", "Portekizce", "pt-PT"),
  nl: plain("nl", "Felemenkçe", "nl-NL"),
  sv: plain("sv", "İsveççe", "sv-SE"),
  pl: plain("pl", "Lehçe", "pl-PL"),
  ru: plain("ru", "Rusça", "ru-RU"),
};
export const isLanguage = (value: unknown): value is LanguageCode =>
  LANGUAGE_CODES.includes(value as LanguageCode);
