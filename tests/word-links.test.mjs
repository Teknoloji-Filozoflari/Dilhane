import test from "node:test";
import assert from "node:assert/strict";
import { linkNames, wordLinks } from "../src/word-links.ts";

const card = (id, word, type, synonyms = "", antonyms = "") => ({
  id,
  word,
  type,
  synonyms,
  antonyms,
});
const show = (links) =>
  links.map(({ name, card }) => `${name}${card ? `→${card.id}` : ""}`);

test("typed names are split, cleaned and listed once", () => {
  assert.deepEqual(linkNames("Successive, sequential;  in a row\nsuccessive"), [
    "Successive",
    "sequential",
    "in a row",
  ]);
  assert.deepEqual(linkNames("large (size), , big"), ["large", "big"]);
  assert.deepEqual(linkNames(undefined), []);
});

test("links hold in both directions without touching the cards", () => {
  const words = [
    card("con", "consecutive", "adjective", "successive, sequential", "Broken"),
    card("suc", "successive", "adjective", "following"),
    card("bro", "broken", "adjective"),
  ];
  const before = structuredClone(words);
  assert.deepEqual(show(wordLinks(words[0], words).synonyms), [
    "successive→suc",
    "sequential",
  ]);
  assert.deepEqual(show(wordLinks(words[0], words).antonyms), ["Broken→bro"]);
  assert.deepEqual(show(wordLinks(words[1], words).synonyms), [
    "following",
    "consecutive→con",
  ]);
  assert.deepEqual(show(wordLinks(words[2], words).antonyms), [
    "consecutive→con",
  ]);
  assert.deepEqual(words, before);
});

test("mutual names appear once and a card never links to itself", () => {
  const words = [
    card("a", "begin", "verb", "start, begin"),
    card("b", "start", "verb", "begin"),
  ];
  assert.deepEqual(show(wordLinks(words[0], words).synonyms), ["start→b"]);
  assert.deepEqual(show(wordLinks(words[1], words).synonyms), ["begin→a"]);
});

test("of two cards with one spelling the same type is meant", () => {
  const words = [
    card("noun", "close", "noun"),
    card("verb", "close", "verb"),
    card("shut", "shut", "verb", "close"),
  ];
  assert.deepEqual(show(wordLinks(words[2], words).synonyms), ["close→verb"]);
  assert.deepEqual(show(wordLinks(words[1], words).synonyms), ["shut→shut"]);
  assert.deepEqual(show(wordLinks(words[0], words).synonyms), []);
});
