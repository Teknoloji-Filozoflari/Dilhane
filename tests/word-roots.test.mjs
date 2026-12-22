import test from "node:test";
import assert from "node:assert/strict";
import { applyEditor } from "../src/notebook/services/editor.ts";
import { emptyNotebook } from "../src/backup-types.ts";
import { validateNotebook } from "../src/model.ts";
import { indexWords } from "../src/word-links.ts";
import {
  addMadeWord,
  familyQuestions,
  familyTree,
  rejectRoot,
  setRoot,
  withRoot,
} from "../src/word-family.ts";
import { buildWordGraph } from "../src/word-graph.ts";
import {
  derivedWords,
  likelyRoot,
  listedRoot,
  splitWord,
} from "../src/word-roots.ts";

const card = (word, extra = {}) => ({
  id: extra.id ?? word,
  word,
  meaning: `${word} tr`,
  type: "verb",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const book = (...words) => ({ ...emptyNotebook(), words });
const outline = (nodes) =>
  nodes.map(
    (n) => `${"-".repeat(n.depth)}${n.name}${n.cards.length ? "*" : ""}`,
  );
const none = () => false;

test("a word is cut at the part added to its root", () => {
  const cut = (word, root) => {
    const parts = splitWord(word, root);
    return (
      parts && [parts.pieces.map((p) => p.text).join("|"), parts.affix.text]
    );
  };
  assert.deepEqual(cut("replace", "place"), ["re|place", "re-"]);
  assert.deepEqual(cut("Displace", "place"), ["Dis|place", "dis-"]);
  assert.deepEqual(cut("replacement", "replace"), ["replace|ment", "-ment"]);
  assert.deepEqual(cut("happiness", "happy"), ["happi|ness", "-ness"]);
  assert.deepEqual(cut("decision", "decide"), ["decis|ion", "-ion"]);
  assert.deepEqual(cut("runner", "run"), ["runn|er", "-er"]);
  // The spelling changed otherwise: linked, but not cut.
  assert.equal(cut("depth", "deep"), null);
  assert.equal(cut("workplace", "place"), null);
});

test("the list knows real roots and leaves chance matches out", () => {
  assert.equal(listedRoot("replace"), "place");
  assert.equal(listedRoot("Replacement"), "replace");
  assert.ok(derivedWords("place").includes("misplace"));
  for (const word of ["recent", "missing", "important", "department", "apply"])
    assert.equal(
      likelyRoot(word, () => true),
      undefined,
      word,
    );
  // Every listed word is made from another one, without going in circles.
  for (const start of ["unhappiness", "impossibility", "interactive"]) {
    const path = [];
    for (let at = start; at; at = listedRoot(at)) {
      assert.ok(!path.includes(at));
      path.push(at);
    }
    assert.ok(path.length > 2, path.join());
  }
  // Other words are only compared with the notebook.
  assert.equal(likelyRoot("replant", none), undefined);
  assert.equal(
    likelyRoot("replant", (word) => word === "plant"),
    "plant",
  );
  assert.equal(
    likelyRoot("blander", (word) => word === "bland"),
    undefined,
  );
});

test("the learner confirms or turns down a family link", () => {
  let data = book(card("place"), card("replace"), card("displace"));
  const ask = (name) => {
    const word = data.words.find((w) => w.word === name);
    return familyQuestions(word, familyTree(name, data.words), data.words).map(
      (q) => `${q.name}<${q.root}`,
    );
  };
  assert.deepEqual(ask("place"), ["replace<place", "displace<place"]);
  assert.deepEqual(ask("displace"), ["displace<place"]);
  // Until then the cards are not in the tree.
  assert.deepEqual(outline(familyTree("place", data.words)), [
    "place*",
    "-misplace",
  ]);
  data = setRoot(data, "replace", "place");
  data = rejectRoot(data, { name: "displace", root: "place" });
  assert.deepEqual(ask("place"), []);
  assert.deepEqual(outline(familyTree("replace", data.words)), [
    "place*",
    "-replace*",
    "--replacement",
    "-misplace",
  ]);
  // The decisions are kept in saves and backups.
  const saved = validateNotebook(JSON.parse(JSON.stringify(data)));
  assert.equal(saved.words[1].rootWord, "place");
  assert.deepEqual(saved.words[2].notRoots, ["place"]);
  // Changing one's mind clears the refusal.
  data = setRoot(data, "displace", "place");
  assert.equal(data.words[2].notRoots, undefined);
  assert.equal(data.words[2].rootWord, "place");
  assert.equal(setRoot(data, "displace", "").words[2].rootWord, undefined);
});

test("invalid links are refused, circles do no harm", () => {
  const bad = (extra) =>
    assert.throws(
      () => validateNotebook(book(card("replace", extra))),
      /kök bağı geçersiz/,
    );
  bad({ rootWord: " " });
  bad({ rootWord: 3 });
  bad({ notRoots: "place" });
  bad({ notRoots: Array(51).fill("a") });
  assert.equal(withRoot(card("place"), "Place").rootWord, undefined);
  const circle = [
    card("alpha", { rootWord: "beta" }),
    card("beta", { rootWord: "alpha" }),
  ];
  assert.equal(familyTree("alpha", circle).length, 2);
  assert.equal(familyTree("beta", circle).length, 2);
});

test("a missing member becomes a card, two cards share a name", () => {
  const data = book(
    card("place", { id: "noun", type: "noun" }),
    card("place", { id: "verb" }),
  );
  const added = addMadeWord(
    data,
    { name: "replacement", root: "replace" },
    () => "new",
  );
  assert.equal(added.card.rootWord, "replace");
  assert.deepEqual(outline(familyTree("replacement", added.data.words)), [
    "place*",
    "-displace",
    "-misplace",
    "-replace",
    "--replacement*",
  ]);
  assert.equal(familyTree("place", added.data.words)[0].cards.length, 2);
  // Adding a word that has a card only links it.
  const again = addMadeWord(
    added.data,
    { name: "Replacement", root: "replace" },
    () => "x",
  );
  assert.equal(again.data.words.length, 3);
  validateNotebook(added.data);
});

test("confirmed families are drawn in the graph, missing members hollow", () => {
  const words = [
    card("place"),
    card("replace", { rootWord: "place" }),
    card("act"),
  ];
  const graph = buildWordGraph({ words, stories: [] });
  const missing = graph.nodes.filter((node) => node.missing);
  assert.deepEqual(missing.map((n) => n.label).sort(), [
    "displace",
    "misplace",
    "replacement",
  ]);
  assert.equal(missing.find((n) => n.label === "replacement").root, "replace");
  assert.ok(graph.edges.every((edge) => edge.kind === "family"));
  assert.equal(graph.edges.length, 4);
  // An unconfirmed family is not drawn.
  assert.equal(graph.alone, 1);
});

test("the form sets, clears and carries a root along", () => {
  const data = book(
    card("plase"),
    card("replace", { rootWord: "plase", notRoots: ["lace"] }),
  );
  const edit = (current, id, values) => {
    const word = current.words.find((w) => w.id === id);
    const text = Object.fromEntries(
      Object.entries(word).filter(([, v]) => typeof v === "string"),
    );
    return applyEditor(
      current,
      { kind: "words", id, values: { ...text, ...values }, importNotes: [] },
      [],
      () => "new",
    ).data;
  };
  const fixed = edit(data, "plase", { word: "place" });
  assert.equal(fixed.words[1].rootWord, "place");
  const cleared = edit(fixed, "replace", { rootWord: "" });
  assert.equal("rootWord" in cleared.words[1], false);
  assert.deepEqual(cleared.words[1].notRoots, ["lace"]);
  assert.equal(indexWords(cleared.words).size, 2);
});
