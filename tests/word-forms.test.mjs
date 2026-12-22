import test from "node:test";
import assert from "node:assert/strict";
import {
  createWordFinder,
  findInExample,
  wordForms,
} from "../src/word-forms.ts";
import { lookupVerbForms } from "../src/verb-forms.ts";

const card = (word, type = "", extra = {}) => ({ word, type, ...extra });
// "call|ed": the saved word's part, then the ending.
const split = (base, type, form) => {
  const root = wordForms(card(base, type)).get(form);
  return root === undefined
    ? null
    : `${form.slice(0, root)}|${form.slice(root)}`;
};
// Marks roots with [] and whole matches with {} in a text.
function show(text, words) {
  const marks = [];
  for (const match of createWordFinder(words).find(text)) {
    marks.push([match.start, "{"], [match.end, "}"]);
    for (const [start, end] of match.roots)
      marks.push([start, "["], [end, "]"]);
  }
  const order = { "]": 0, "}": 1, "{": 2, "[": 3 };
  marks.sort((a, b) => b[0] - a[0] || order[b[1]] - order[a[1]]);
  let out = text;
  for (const [at, mark] of marks) out = out.slice(0, at) + mark + out.slice(at);
  return out;
}

test("endings are told apart from the root, spelling changes included", () => {
  for (const [base, type, form] of [
    ["call", "verb", "call|ed"],
    ["call", "verb", "call|s"],
    ["call", "verb", "call|ing"],
    // Dictionaries often list the noun first, so nouns take verb endings too.
    ["call", "noun", "call|ed"],
    ["hope", "verb", "hope|d"],
    ["hope", "verb", "hop|ing"],
    ["hop", "verb", "hop|ped"],
    ["stop", "verb", "stop|ping"],
    ["visit", "verb", "visit|ed"],
    ["travel", "verb", "travel|led"],
    ["travel", "verb", "travel|ed"],
    ["quit", "verb", "quit|ting"],
    ["fix", "verb", "fix|es"],
    ["play", "verb", "play|ed"],
    ["hurry", "verb", "hurri|es"],
    ["hurry", "verb", "hurri|ed"],
    ["hurry", "verb", "hurry|ing"],
    ["lie", "verb", "ly|ing"],
    ["agree", "verb", "agree|ing"],
    ["picnic", "verb", "picnic|king"],
    ["city", "noun", "citi|es"],
    ["box", "noun", "box|es"],
    ["photo", "noun", "photo|s"],
    ["potato", "noun", "potato|es"],
    ["quiz", "noun", "quiz|zes"],
    ["leaf", "noun", "leav|es"],
    ["knife", "noun", "kniv|es"],
    ["child", "noun", "child|ren"],
    ["policeman", "noun", "policemen|"],
    ["dog", "noun", "dog|'s"],
    ["big", "adjective", "big|ger"],
    ["happy", "adjective", "happi|est"],
    ["nice", "adjective", "nice|r"],
    ["far", "adverb", "far|ther"],
    // Irregular forms count as a whole unless they still show the root.
    ["go", "verb", "go|es"],
    ["go", "verb", "went|"],
    ["go", "verb", "go|ne"],
    ["write", "verb", "wrote|"],
    ["write", "verb", "writ|ten"],
    ["be", "verb", "were|"],
    ["have", "verb", "has|"],
    ["learn", "verb", "learn|t"],
    ["good", "adjective", "best|"],
  ])
    assert.equal(split(base, type, form.replace("|", "")), form, `${base}`);
});

test("look-alikes are not taken for forms of the word", () => {
  for (const [base, type, other] of [
    ["hop", "verb", "hoped"],
    ["star", "verb", "stared"],
    ["plan", "noun", "planed"],
    ["scar", "noun", "scared"],
    ["new", "adjective", "news"],
    ["even", "adverb", "evening"],
    ["even", "adjective", "evening"],
    ["live", "adjective", "liver"],
    ["own", "adjective", "owner"],
    ["numb", "adjective", "number"],
    ["corn", "noun", "corner"],
    ["off", "adverb", "offer"],
    ["but", "", "butter"],
    ["hi", "interjection", "his"],
    ["it", "noun", "its"],
    ["a", "determiner", "as"],
    ["he", "", "hed"],
    ["be", "verb", "bed"],
    ["see", "verb", "seed"],
    ["human", "noun", "humen"],
    ["go", "verb", "goed"],
    ["bear", "noun", "born"],
    ["wind", "noun", "wound"],
    ["quick", "adjective", "quickly"],
    ["place", "noun", "replace"],
  ])
    assert.equal(split(base, type, other), null, `${base} → ${other}`);
  assert.equal(split("bear", "verb", "born"), "born|");
});

test("a card saved in an inflected form still shows its root", () => {
  const called = card("called", "verb", {
    verbForms: lookupVerbForms("called"),
  });
  assert.equal(wordForms(called).get("called"), 4);
  assert.ok(wordForms(called).has("calling"));
  // Forms written on the card by hand are used as they are.
  const forms = wordForms(
    card("shrive", "verb", {
      verbForms: {
        base: "shrive",
        past: "shrove / shrived",
        participle: "shriven",
        regularity: "irregular",
      },
    }),
  );
  assert.equal(forms.get("shrove"), 6);
  assert.equal(forms.get("shriven"), 6);
});

test("text is searched for saved words, forms and phrases", () => {
  const words = [
    card("call", "verb"),
    card("hurry", "verb"),
    card("look at", "phrasal verb"),
    card("look", "verb"),
    card("in front of", "phrase"),
    card("café", "noun"),
  ];
  assert.equal(
    show("Her cat is Called 'Kitty'. He hurries, calling.", words),
    "Her cat is {[Call]ed} 'Kitty'. He {[hurri]es}, {[call]ing}.",
  );
  // The longest saved phrase wins; its own words are found elsewhere.
  assert.equal(
    show("They look at it, looked  at me and look up.", words),
    "They {[look] [at]} it, {[look]ed  [at]} me and {[look]} up.",
  );
  assert.equal(
    show("A tree in\nfront of the café.", words),
    "A tree {[in]\n[front] [of]} the {[café]}.",
  );
  // Punctuation or a new paragraph between the words breaks a phrase.
  assert.equal(
    show("I look. At once. Look\n\nat", words),
    "I {[look]}. At once. {[Look]}\n\nat",
  );
  assert.equal(show("cafés and overlook", words), "{[café]s} and overlook");
});

test("a card for the exact form beats a card for its base", () => {
  const words = [card("build", "verb"), card("building", "noun")];
  const finder = createWordFinder(words);
  assert.equal(finder.card("building"), words[1]);
  assert.equal(finder.card("Buildings"), words[1]);
  assert.equal(finder.card("builds"), words[0]);
  assert.equal(finder.card("bridge"), undefined);
  assert.equal(
    createWordFinder([...words].reverse()).card("building"),
    words[1],
  );
});

test("odd card texts do not break the search", () => {
  const words = ["", "  ", "…", "3D", "(to) go", "C++", "rock 'n' roll"].map(
    (word) => card(word),
  );
  const finder = createWordFinder(words);
  assert.deepEqual(finder.find(""), []);
  assert.deepEqual(
    finder.find("A 3D film, not D. Rock 'n' roll!").map((m) => m.word.word),
    ["3D", "rock 'n' roll"],
  );
});

test("examples point at the card's word even through a typo", () => {
  const word = card("consecutive", "adjective");
  const at = (sentence, target, selection) =>
    findInExample(sentence, target, selection).map(({ start, end }) =>
      sentence.slice(start, end),
    );
  assert.deepEqual(
    at("This is the fifth consevutive weekend that I've worked.", word),
    ["consevutive"],
  );
  assert.deepEqual(at("Three consecutive days.", word), ["consecutive"]);
  // The word on the card was changed; the story selection still helps.
  assert.deepEqual(
    at("They gave up early.", card("abandon", "verb"), "gave up"),
    ["gave up"],
  );
  assert.deepEqual(at("A calm place.", card("palace", "noun")), ["place"]);
  assert.deepEqual(at("Nothing here.", word), []);
  // Short words are too easy to confuse.
  assert.deepEqual(at("He is at home.", card("in")), []);
});

test("verb tables: a base form wins over another verb's past", () => {
  assert.equal(lookupVerbForms("lay").past, "laid");
  assert.equal(lookupVerbForms("bore").past, "bored");
  assert.equal(lookupVerbForms("wound").past, "wounded");
  assert.equal(lookupVerbForms("went").base, "go");
  assert.equal(lookupVerbForms("gotten").base, "get");
  assert.deepEqual(lookupVerbForms("called"), {
    base: "call",
    past: "called",
    participle: "called",
    regularity: "regular",
  });
  assert.equal(lookupVerbForms("table"), undefined);
});
