import test from "node:test";
import assert from "node:assert/strict";
import {
  deskCodes,
  emptyDesk,
  englishLibrary,
  mergeLibraries,
  validateLibrary,
  withDesk,
  withoutDesk,
} from "../src/library.ts";
import { LANGUAGE_CODES, LANGUAGES } from "../src/languages.ts";
import { validateNotebook } from "../src/model.ts";

const word = (id, extra = {}) => ({
  id,
  word: id,
  meaning: "",
  type: "",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const desk = (...words) => validateNotebook({ ...emptyDesk(), words });
const ids = (notebook) => notebook.words.map((item) => item.id).join(" ");

test("a notebook from before there were several languages is the English desk", () => {
  const old = {
    ...emptyDesk(),
    words: [word("a", { review: { due: 5, interval: 1, repetitions: 1 } })],
  };
  const library = validateLibrary(old);
  assert.deepEqual(deskCodes(library), ["en"]);
  assert.deepEqual(library.desks.en, validateNotebook(old));
  assert.deepEqual(validateLibrary(library), library);
});

test("every desk is checked and unknown contents are refused", () => {
  const two = withDesk(englishLibrary(desk(word("a"))), "de", desk());
  assert.deepEqual(deskCodes(validateLibrary(two)), ["en", "de"]);
  for (const bad of [
    null,
    "x",
    { version: 2 },
    { version: 2, desks: [] },
    { version: 2, desks: {} },
    { version: 2, desks: { xx: emptyDesk() } },
    { version: 2, desks: { constructor: emptyDesk() } },
    { version: 2, desks: { en: emptyDesk(), de: { version: 1 } } },
    { version: 3, desks: { en: emptyDesk() } },
  ])
    assert.throws(() => validateLibrary(bad), Error, JSON.stringify(bad));
  assert.throws(
    () =>
      validateLibrary(
        withDesk(two, "de", { ...emptyDesk(), words: [{ id: "x" }] }),
      ),
    /geçersiz/,
  );
});

test("a language can be removed, but not the last one", () => {
  const two = withDesk(englishLibrary(desk()), "de", desk(word("Haus")));
  const german = withoutDesk(two, "en");
  assert.deepEqual(deskCodes(german), ["de"]);
  assert.equal(ids(german.desks.de), "Haus");
  assert.deepEqual(deskCodes(two), ["en", "de"]);
  assert.throws(() => withoutDesk(german, "de"), /Son kalan dil/);
});

test("two devices working in different languages keep both changes", () => {
  const base = withDesk(englishLibrary(desk(word("a"))), "de", desk());
  const mine = withDesk(base, "de", desk(word("Haus")));
  const theirs = withDesk(base, "en", desk(word("a"), word("b")));
  const merged = validateLibrary(mergeLibraries(base, mine, theirs));
  assert.equal(ids(merged.desks.en), "a b");
  assert.equal(ids(merged.desks.de), "Haus");
});

test("the same language started on two devices becomes one desk", () => {
  const base = englishLibrary(desk());
  const merged = validateLibrary(
    mergeLibraries(
      base,
      withDesk(base, "de", desk(word("Haus"))),
      withDesk(base, "de", desk(word("Baum"))),
    ),
  );
  assert.equal(ids(merged.desks.de), "Baum Haus");
});

test("removing a language never drops records another device just added to it", () => {
  const base = withDesk(englishLibrary(desk()), "de", desk(word("Haus")));
  const removed = withoutDesk(base, "de");
  assert.deepEqual(deskCodes(mergeLibraries(base, removed, base)), ["en"]);
  assert.deepEqual(deskCodes(mergeLibraries(base, base, removed)), ["en"]);
  const edited = withDesk(base, "de", desk(word("Haus"), word("Baum")));
  assert.throws(() => mergeLibraries(base, removed, edited), /başka bir cihaz/);
  assert.throws(() => mergeLibraries(base, edited, removed), /başka bir cihaz/);
});

test("the language table is complete and English supports everything", () => {
  assert.deepEqual(Object.keys(LANGUAGES), [...LANGUAGE_CODES]);
  for (const code of LANGUAGE_CODES) {
    assert.equal(LANGUAGES[code].code, code);
    assert.match(LANGUAGES[code].locale, new RegExp(`^${code}-[A-Z]{2}$`));
    assert.ok(LANGUAGES[code].name);
  }
  assert.ok(!Object.values(LANGUAGES.en).includes(false));
  const { dictionary, translation, inflection, levels, packs } = LANGUAGES.de;
  assert.deepEqual(
    { dictionary, translation, inflection, levels, packs },
    {
      dictionary: true,
      translation: true,
      inflection: "de",
      levels: false,
      packs: false,
    },
  );
});
