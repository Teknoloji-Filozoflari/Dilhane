import { isLanguage, LANGUAGE_CODES, type LanguageCode } from "./languages.ts";
import { validateNotebook, type Notebook } from "./model.ts";
import { mergeDocuments } from "./notebook-merge.ts";

// Everything that is stored: one notebook ("desk") per learned language. The
// screens only ever see the desk of the language that is open.
export type Library = {
  version: 2;
  desks: Partial<Record<LanguageCode, Notebook>>;
};

export const emptyDesk = (): Notebook => ({
  version: 1,
  stories: [],
  words: [],
  grammar: [],
});
export const englishLibrary = (notebook: Notebook): Library => ({
  version: 2,
  desks: { en: notebook },
});

// Accepts a stored library, or a notebook from before there were several
// languages: that one is the English desk.
export function validateLibrary(value: unknown): Library {
  if (!value || typeof value !== "object")
    throw new Error("Yedek dosyası geçersiz.");
  const { version, desks } = value as { version?: unknown; desks?: unknown };
  if (version !== 2) return englishLibrary(validateNotebook(value));
  if (!desks || typeof desks !== "object" || Array.isArray(desks))
    throw new Error("Defterdeki diller okunamadı.");
  const codes = Object.keys(desks);
  if (!codes.length) throw new Error("Defterde hiç dil yok.");
  if (!codes.every(isLanguage))
    throw new Error("Defterde bu sürümün tanımadığı bir dil var.");
  const checked: Library = { version: 2, desks: {} };
  for (const code of LANGUAGE_CODES)
    if (codes.includes(code))
      checked.desks[code] = validateNotebook(
        (desks as Record<string, unknown>)[code],
      );
  return checked;
}

export const deskCodes = (library: Library): LanguageCode[] =>
  LANGUAGE_CODES.filter((code) => library.desks[code]);
export const withDesk = (
  library: Library,
  code: LanguageCode,
  notebook: Notebook,
): Library => ({
  version: 2,
  desks: { ...library.desks, [code]: notebook },
});
export function withoutDesk(library: Library, code: LanguageCode): Library {
  const desks = { ...library.desks };
  delete desks[code];
  if (!Object.keys(desks).length)
    throw new Error("Son kalan dil kaldırılamaz.");
  return { version: 2, desks };
}

// See notebook-merge.ts: a change made here is moved onto a newer copy.
export const mergeLibraries = (
  base: Library,
  mine: Library,
  theirs: Library,
): Library => mergeDocuments(base, mine, theirs);
