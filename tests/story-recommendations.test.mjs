import test from "node:test";
import assert from "node:assert/strict";
import { emptyNotebook } from "../src/backup-core.ts";
import { lemmaCandidates } from "../src/lemma.ts";
import { isLearnedCard, knownWordSet } from "../src/known-words.ts";
import {
  bandOf,
  recommendStories,
  textCoverage,
  wordTest,
} from "../src/story-recommendations.ts";

const TODAY = "2026-10-21";
const card = (word, extra = {}) => ({
  id: `id-${word}`,
  word,
  meaning: "anlam",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const learned = (word, extra = {}) =>
  card(word, {
    memorization: {
      addedOn: "2026-10-01",
      learnedOn: "2026-10-02",
      reviews: [],
    },
    ...extra,
  });
const FRUIT = [
  "apple",
  "banana",
  "cherry",
  "grape",
  "lemon",
  "mango",
  "melon",
  "peach",
  "pear",
  "plum",
];
const STRANGE = [
  "blorf",
  "quenk",
  "dribb",
  "zumpt",
  "frelk",
  "wobbs",
  "yarnt",
  "glimk",
];
// A story of `size` words of which `missing` are words nobody here knows.
function story(id, title, size, missing, extra = {}) {
  const words = Array.from({ length: size }, (_, i) =>
    i < missing ? STRANGE[i % STRANGE.length] : FRUIT[i % FRUIT.length],
  );
  return {
    id,
    title,
    text: words.join(" "),
    level: "A2",
    read: false,
    ...extra,
  };
}
function notebook(stories) {
  const data = emptyNotebook();
  data.words = FRUIT.map((word) => learned(word));
  data.stories = stories;
  return data;
}

test("the shared lemma helper still finds base forms", () => {
  assert.ok(lemmaCandidates("stopped").includes("stop"));
  assert.ok(lemmaCandidates("studies").includes("study"));
  assert.ok(lemmaCandidates("children").includes("child"));
});

test("only cards with a recorded first learning count as known", () => {
  assert.equal(isLearnedCard(learned("tree"), TODAY), true);
  assert.equal(isLearnedCard(card("tree"), TODAY), false);
  assert.equal(
    isLearnedCard(
      card("tree", { studyActivity: { firstLearnedOn: "2026-10-05" } }),
      TODAY,
    ),
    true,
  );
  // Learned after today does not exist yet.
  assert.equal(
    isLearnedCard(
      card("tree", { studyActivity: { firstLearnedOn: "2026-10-30" } }),
      TODAY,
    ),
    false,
  );
  const scheduled = { due: 1, interval: 1, repetitions: 1 };
  // An old card that was already scheduled before first-learning days existed.
  assert.equal(isLearnedCard(card("tree", { review: scheduled }), TODAY), true);
  // A new card that was only started is not learned yet.
  assert.equal(
    isLearnedCard(
      card("tree", {
        review: scheduled,
        studyActivity: { startedOn: "2026-10-20" },
      }),
      TODAY,
    ),
    false,
  );
  const known = knownWordSet(
    [
      learned("House"),
      learned("give up"),
      card("sea"),
      learned("rain", { id: "second", type: "verb" }),
    ],
    TODAY,
  );
  // Phrases say nothing certain about their separate words.
  assert.deepEqual([...known].sort(), ["house", "rain"]);
});

test("known words match their inflected forms and the basic words", () => {
  const knows = wordTest(new Set(["read", "stop", "study", "well", "known"]));
  for (const word of [
    "the",
    "of",
    "don't",
    "i'm",
    "reads",
    "stopped",
    "studies",
    "reading",
  ])
    assert.equal(knows(word), true, word);
  // Both parts of a compound must be known.
  assert.equal(knows("well-known"), true);
  assert.equal(knows("well-fed"), false);
  // Function words do not leak into other words through suffix stripping.
  assert.equal(knows("uses"), false);
  assert.equal(knows("ones"), false);
  assert.equal(knows("harbour"), false);
});

test("coverage leaves names out and lists the unknown words by frequency", () => {
  const knows = wordTest(new Set(["garden", "quiet", "read", "book"]));
  const result = textCoverage(
    "Emma reads a book in the garden. Emma's mother says the garden is quiet. Quiet mornings are lovely, and lovely mornings are rare. Quiet.",
    knows,
  );
  // Emma and Emma's are names: capitalised and never written in lower case.
  assert.equal(result.counted, 22);
  assert.equal(result.known, 15);
  assert.ok(Math.abs(result.ratio - 15 / 22) < 1e-9);
  assert.deepEqual(result.unknown, [
    "lovely",
    "mornings",
    "mother",
    "rare",
    "says",
  ]);
  // A capitalised word that also appears in lower case is an ordinary word.
  const sentence = textCoverage("Rare birds are rare. Rare.", knows);
  assert.deepEqual(sentence.unknown, ["rare", "birds"]);
  assert.equal(sentence.counted, 5);
  // Nothing but names: nothing to judge, no division by zero.
  const names = textCoverage("Emma Tom Anna", knows);
  assert.deepEqual([names.counted, names.ratio], [0, 0]);
});

test("coverage bands follow the 90, 95 and 98 percent marks", () => {
  assert.equal(bandOf(0.98), "easy");
  assert.equal(bandOf(0.9799), "comfortable");
  assert.equal(bandOf(0.95), "comfortable");
  assert.equal(bandOf(0.9499), "stretch");
  assert.equal(bandOf(0.9), "stretch");
  assert.equal(bandOf(0.8999), "hard");
});

test("unread stories are ordered by how close they are to the comfortable target", () => {
  const data = notebook([
    story("hard", "Hard one", 100, 40),
    story("easy", "Easy one", 100, 1),
    story("good", "Good one", 100, 3),
    story("stretch", "Stretch one", 100, 8),
    story("read", "Already read", 100, 3, { read: true }),
    story("short", "Too short", 10, 0),
  ]);
  const advice = recommendStories(data, TODAY);
  assert.equal(advice.knownWords, 10);
  // The read story and the one that is too short are not judged at all.
  assert.equal(advice.considered, 4);
  assert.deepEqual(
    advice.list.map((row) => [row.story.id, row.band]),
    [
      ["good", "comfortable"],
      ["easy", "easy"],
      ["stretch", "stretch"],
    ],
  );
  assert.deepEqual(advice.list[0].coverage.unknown, [
    "blorf",
    "dribb",
    "quenk",
  ]);
  assert.ok(Math.abs(advice.list[0].coverage.ratio - 0.97) < 1e-9);
  assert.equal(recommendStories(data, TODAY, 4).list.at(-1).band, "hard");
  assert.equal(recommendStories(data, TODAY, 1).list.length, 1);
});

test("equal coverage is ordered by title and an empty library recommends nothing", () => {
  const data = notebook([story("b", "Bee", 100, 3), story("a", "Ant", 100, 3)]);
  assert.deepEqual(
    recommendStories(data, TODAY).list.map((row) => row.story.id),
    ["a", "b"],
  );
  const empty = notebook([]);
  assert.deepEqual(recommendStories(empty, TODAY), {
    knownWords: 10,
    considered: 0,
    list: [],
  });
  // Nothing learned yet: no ranking at all rather than a meaningless one.
  const fresh = notebook([story("a", "Ant", 100, 3)]);
  fresh.words = [];
  assert.deepEqual(recommendStories(fresh, TODAY), {
    knownWords: 0,
    considered: 0,
    list: [],
  });
});
