import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDictionaryService } from "../scripts/dictionary.mjs";
import { spellings, tidyWord } from "../scripts/dictionary-de.mjs";
import { germanEntries, plainText } from "../scripts/wiktionary-de.mjs";
import { validateNotebook } from "../src/model.ts";
import { addRelatedCards, mergeLookup } from "../src/word-enrichment.ts";

const { pages } = JSON.parse(
  await readFile(
    new URL("./fixtures/wiktionary-de.json", import.meta.url),
    "utf8",
  ),
);
const entry = (title) => germanEntries(title, pages[title])[0];

// A stand-in for the Wiktionary API that knows the fixture pages.
async function service(t, options = {}) {
  const directory = await mkdtemp(join(tmpdir(), "dilhane-de-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const requests = [];
  const translated = [];
  const lookup = createDictionaryService({
    directory,
    fetcher: async (url) => {
      const { hostname, searchParams } = new URL(url);
      requests.push([hostname, searchParams.get("titles")]);
      return new Response(
        JSON.stringify({
          query: {
            pages: searchParams
              .get("titles")
              .split("|")
              .map((title) =>
                pages[title]
                  ? {
                      title,
                      revisions: [
                        { slots: { main: { content: pages[title] } } },
                      ],
                    }
                  : { title, missing: true },
              ),
          },
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    },
    translate: async (texts, language) => {
      translated.push([language, ...texts]);
      return texts.map((text) => (text ? `tr(${text.length})` : ""));
    },
    ...options,
  });
  return {
    requests,
    translated,
    find: (word, more = {}) => lookup({ word, language: "de", ...more }),
  };
}
const card = (word, more = {}) => ({
  id: "1",
  word,
  meaning: "",
  type: "",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  level: "",
  ...more,
});

test("a noun page gives article, plural, cases and Turkish", () => {
  const found = entry("Bahnhof");
  assert.equal(found.type, "noun");
  assert.deepEqual(found.noun, { article: "der", plural: "Bahnhöfe" });
  for (const form of ["Bahnhofs", "Bahnhöfen"])
    assert.ok(found.forms.includes(form), form);
  assert.ok(found.turkish.includes("istasyon"));
  assert.match(found.definition, /^Ort, an dem Züge halten/);
  assert.match(found.example, /Bahnhof/);
  assert.doesNotMatch(found.definition + found.example, /[{}[\]<>]|''/);
});

test("a verb page gives the forms learners memorise", () => {
  const { base, present, past, participle, auxiliary, regularity } =
    entry("gehen").verbForms;
  assert.deepEqual(
    [base, present, past, participle, auxiliary, regularity],
    ["gehen", "geht", "ging", "gegangen", "sein", "irregular"],
  );
  assert.equal(entry("aufstehen").verbForms.present, "steht auf");
});

test("inflected pages name their dictionary form", () => {
  assert.equal(entry("Häuser").base, "Haus");
  assert.equal(entry("ging").base, "gehen");
  assert.equal(entry("aufgestanden").base, "aufstehen");
  assert.deepEqual(entry("schön").forms, ["schön", "schöner", "schönsten"]);
});

test("pages without German or without text give nothing", () => {
  assert.deepEqual(germanEntries("x", undefined), []);
  assert.deepEqual(
    germanEntries("x", "== x ({{Sprache|Englisch}}) ==\n=== y ==="),
    [],
  );
});

test("wiki markup becomes plain text", () => {
  assert.equal(
    plainText(
      "{{K|ugs.|ft={{x|y}}}} das ''[[Haus|Häuschen]]''<ref>Quelle [[a]]</ref>&nbsp;dort <!-- z -->.",
    ),
    "das Häuschen dort.",
  );
});

test("spellings follow the type and the place in the sentence", () => {
  assert.deepEqual(spellings("essen", "", ""), ["essen", "Essen"]);
  assert.deepEqual(spellings("Essen", "", ""), ["Essen", "essen"]);
  assert.deepEqual(spellings("essen", "noun", ""), ["Essen", "essen"]);
  assert.deepEqual(spellings("Gehen", "", "„Gehen wir nach Hause?“"), [
    "gehen",
    "Gehen",
  ]);
  assert.deepEqual(spellings("Zug", "", "Der Zug kommt."), ["Zug", "zug"]);
});

test("a lookup sends the word alone and names its source", async (t) => {
  const { find, requests, translated } = await service(t);
  const found = await find("der bahnhof", { example: "Mein geheimer Satz." });
  assert.equal(found.word, "Bahnhof");
  assert.equal(found.meaning, "gar, istasyon");
  assert.deepEqual(found.noun, { article: "der", plural: "Bahnhöfe" });
  assert.equal(found.type, "noun");
  assert.equal(found.example, "Mein geheimer Satz.");
  assert.match(found.sources, /Almanca Vikisözlük \(CC BY-SA 4\.0\)/);
  assert.match(found.sources, /de\.wiktionary\.org\/wiki\/Bahnhof/);
  assert.deepEqual(requests, [["de.wiktionary.org", "Bahnhof"]]);
  // The sentence went to the translator on this computer only.
  assert.deepEqual(translated, [["de", "", "Mein geheimer Satz."]]);
  await find("der bahnhof", { example: "Mein geheimer Satz." });
  assert.equal(requests.length, 1, "the second answer comes from the cache");
});

test("an inflected word is described by its dictionary form", async (t) => {
  const { find } = await service(t);
  const house = await find("Häuser");
  assert.equal(house.word, "Häuser");
  assert.equal(house.base, "Haus");
  assert.match(house.meaning, /ev/);
  const went = await find("ging");
  assert.equal(went.base, "gehen");
  assert.equal(went.verbForms.auxiliary, "sein");
});

test("without a Turkish entry the word itself is translated and marked", async (t) => {
  const { find, translated } = await service(t);
  const found = await find("kalt");
  assert.equal(found.meaning, "tr(4)");
  assert.match(found.sources, /Türkçe: Argos Translate \(otomatik çeviri/);
  assert.equal(translated[0][1], "kalt");
  const { find: untranslated } = await service(t, {
    translate: async () => {
      throw new Error("Türkçe çeviri kurulmamış.");
    },
  });
  const empty = await untranslated("kalt");
  assert.equal(empty.meaning, "");
  assert.match(empty.warnings.join(" "), /Türkçe karşılık bulunamadı/);
});

test("a machine translated word is tidied", () => {
  assert.equal(tidyWord("Soğuk Soğuk Soğuk"), "soğuk");
  assert.equal(tidyWord("İstasyon."), "istasyon");
  assert.equal(tidyWord("gecikme;"), "gecikme");
  assert.equal(tidyWord("çok çok güzel"), "çok çok güzel");
});

test("offline mode sends nothing", async (t) => {
  const { find, requests } = await service(t, { allowNetwork: () => false });
  const found = await find("Bahnhof");
  assert.deepEqual(requests, []);
  assert.match(found.warnings.join(" "), /Çevrimdışı mod açık/);
});

test("unknown words, bad input and other languages", async (t) => {
  const { find } = await service(t);
  assert.match(
    (await find("Quxbar")).warnings.join(" "),
    /Almanca Vikisözlük’te bulunamadı/,
  );
  await assert.rejects(find("a|b"), /Almanca kelime/);
  await assert.rejects(find("casa", { language: "es" }), /otomatik sözlük yok/);
});

test("a lookup completes a German card without touching the learner's text", async (t) => {
  const { find } = await service(t);
  const station = mergeLookup(card("bahnhof"), await find("bahnhof"), "de");
  assert.equal(station.word, "Bahnhof");
  assert.deepEqual(station.noun, { article: "der", plural: "Bahnhöfe" });
  assert.ok(station.forms.includes("Bahnhöfen"));
  const own = mergeLookup(
    card("Bahnhof", {
      meaning: "tren garı",
      noun: { article: "die", plural: "" },
    }),
    await find("Bahnhof"),
    "de",
  );
  assert.equal(own.meaning, "tren garı");
  assert.deepEqual(own.noun, { article: "die", plural: "Bahnhöfe" });
  validateNotebook({
    version: 1,
    stories: [],
    words: [station, { ...own, id: "2" }],
    grammar: [],
  });
});

test("an inflected card becomes its dictionary form only when it is free", async (t) => {
  const { find } = await service(t);
  const result = await find("Häuser");
  assert.equal(mergeLookup(card("Häuser"), result, "de").word, "Haus");
  const taken = mergeLookup(card("Häuser"), result, "de", [
    card("Haus", { id: "2" }),
  ]);
  assert.equal(taken.word, "Häuser");
  assert.equal(taken.noun, undefined);
  const meant = card("Häuser", { meaning: "evler" });
  assert.equal(mergeLookup(meant, result, "de").word, "Häuser");
});

test("related German cards keep their capitals", () => {
  let id = 1;
  const parent = card("Bahnhof", { synonyms: "Haltestelle, schöne Straße" });
  const data = { version: 1, stories: [], words: [parent], grammar: [] };
  assert.deepEqual(
    addRelatedCards(data, parent, () => String(++id), "de").words.map(
      ({ word }) => word,
    ),
    ["Bahnhof", "Haltestelle", "schöne Straße"],
  );
});
