import test from "node:test";
import assert from "node:assert/strict";
import { tokenize } from "../src/model.ts";
import {
  germanForms,
  germanKey,
  splitArticle,
  withArticle,
} from "../src/german.ts";
import { validateNotebook } from "../src/model.ts";
import { createWordFinder, findInExample } from "../src/word-forms.ts";

const card = (word, type, more = {}) => ({ word, type, ...more });
const verb = (word, present, past, participle, more = {}) =>
  card(word, "verb", {
    verbForms: { base: word, present, past, participle, regularity: "" },
    ...more,
  });
const linked = (cards, text, language = "de") =>
  createWordFinder(cards, language)
    .find(text)
    .map((match) => [text.slice(match.start, match.end), match.word.word]);

test("umlauts, ß and other alphabets are letters of a word", () => {
  const words = (text) =>
    tokenize(text)
      .filter((token) => token.isWord)
      .map((token) => token.text);
  assert.deepEqual(words("Häuser, schön – Straße!"), [
    "Häuser",
    "schön",
    "Straße",
  ]);
  assert.deepEqual(words("Привет, мир."), ["Привет", "мир"]);
  assert.deepEqual(words("well-known don’t 42"), ["well-known", "don’t"]);
});

test("a typed article is separated from its noun only", () => {
  assert.deepEqual(splitArticle("der  Bahnhof"), {
    article: "der",
    word: "Bahnhof",
  });
  assert.deepEqual(splitArticle("Die Straße"), {
    article: "die",
    word: "Straße",
  });
  for (const text of ["die", "das heißt", "der eine Bahnhof", "Derby"])
    assert.deepEqual(splitArticle(text), { article: "", word: text });
  assert.equal(
    withArticle({ word: "Haus", noun: { article: "das", plural: "Häuser" } }),
    "das Haus",
  );
  assert.equal(withArticle({ word: "gehen" }), "gehen");
});

test("saving keeps the German fields and refuses broken ones", () => {
  const saved = (more) =>
    validateNotebook({
      version: 1,
      stories: [],
      grammar: [],
      words: [
        {
          ...{ id: "1", word: "Zug", meaning: "tren", type: "noun" },
          ...{ synonyms: "", antonyms: "", example: "", translation: "" },
          ...{ storyId: "", ...more },
        },
      ],
    }).words[0];
  const fields = {
    noun: { article: "der", plural: "Züge" },
    forms: ["Zug", "Zügen"],
    verbForms: {
      base: "gehen",
      past: "ging",
      participle: "gegangen",
      regularity: "irregular",
      present: "geht",
      auxiliary: "sein",
    },
  };
  const { noun, forms, verbForms } = saved(fields);
  assert.deepEqual({ noun, forms, verbForms }, fields);
  assert.throws(
    () => saved({ noun: { article: "the", plural: "" } }),
    /çekimi/,
  );
  assert.throws(() => saved({ forms: [5] }), /çekimi/);
  assert.throws(
    () => saved({ verbForms: { ...fields.verbForms, present: 5 } }),
    /fiil/,
  );
});

test("spellings without a German keyboard are the same", () => {
  for (const text of ["Straße", "strasse", "STRASSE", " Strasse "])
    assert.equal(germanKey(text), "strasse");
  assert.equal(germanKey("schön"), germanKey("schoen"));
  assert.notEqual(germanKey("schon"), germanKey("schön"));
});

test("inflected nouns lead to their card", () => {
  const house = card("Haus", "noun", {
    noun: { article: "das", plural: "Häuser" },
  });
  assert.deepEqual(
    linked([house], "Die Häuser, in den Häusern, des Hauses, im Hause."),
    [
      ["Häuser", "Haus"],
      ["Häusern", "Haus"],
      ["Hauses", "Haus"],
      ["Hause", "Haus"],
    ],
  );
  assert.equal(germanForms(house).get("hauses"), 4);
});

test("a capital tells a noun from the same letters elsewhere", () => {
  const way = card("Weg", "noun", { noun: { article: "der", plural: "Wege" } });
  assert.deepEqual(linked([way], "Der Weg ist weg."), [["Weg", "Weg"]]);
  const gone = card("weg", "adverb");
  assert.deepEqual(linked([way, gone], "Der Weg ist weg."), [
    ["Weg", "Weg"],
    ["weg", "weg"],
  ]);
});

test("strong, separable and regular verbs are recognised", () => {
  const cards = [
    verb("gehen", "geht", "ging", "gegangen"),
    verb("aufstehen", "steht auf", "stand auf", "aufgestanden"),
    verb("fahren", "fährt", "fuhr", "gefahren"),
    card("arbeiten", "verb"),
    card("besuchen", "verb"),
  ];
  const text =
    "Wir gingen. Du fährst. Er ist aufgestanden, als sie aufstand, um aufzustehen. " +
    "Sie arbeitete, du arbeitest, ich habe gearbeitet. Er besuchte sie und hat sie besucht.";
  assert.deepEqual(linked(cards, text), [
    ["gingen", "gehen"],
    ["fährst", "fahren"],
    ["aufgestanden", "aufstehen"],
    ["aufstand", "aufstehen"],
    ["aufzustehen", "aufstehen"],
    ["arbeitete", "arbeiten"],
    ["arbeitest", "arbeiten"],
    ["gearbeitet", "arbeiten"],
    ["besuchte", "besuchen"],
    ["besucht", "besuchen"],
  ]);
});

test("adjectives are found with their endings and comparison", () => {
  const cards = [
    card("schön", "adjective", { forms: ["schöner", "schönsten"] }),
    card("dunkel", "adjective"),
    card("müde", "adjective"),
  ];
  assert.deepEqual(
    linked(
      cards,
      "Ein schönes Haus, das schönste Haus, dunkle und müden Augen.",
    ),
    [
      ["schönes", "schön"],
      ["schönste", "schön"],
      ["dunkle", "dunkel"],
      ["müden", "müde"],
    ],
  );
});

test("a language without rules matches the same spelling", () => {
  const cards = [card("maison", "noun"), card("s'il vous plaît", "phrase")];
  assert.deepEqual(
    linked(cards, "La Maison et les maisons, s'il vous plaît.", "fr"),
    [
      ["Maison", "maison"],
      ["s'il vous plaît", "s'il vous plaît"],
    ],
  );
  assert.equal(
    findInExample("La maison.", card("maison", "noun"), "", "fr").length,
    1,
  );
});
