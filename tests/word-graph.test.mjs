import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWordGraph,
  clampZoom,
  fitView,
  layoutGraph,
  neighbours,
  startLayout,
  visibleLabels,
  zoomAt,
} from "../src/word-graph.ts";

const card = (id, word, extra = {}) => ({
  id,
  word,
  type: "adjective",
  synonyms: "",
  antonyms: "",
  storyId: "",
  ...extra,
});
const data = {
  words: [
    card("big", "big", { synonyms: "large", antonyms: "small", storyId: "s1" }),
    card("large", "large", { synonyms: "big" }),
    card("small", "small"),
    card("call", "call", { type: "verb" }),
    card("place", "place", {
      type: "noun",
      family: [{ word: "replace", type: "verb" }],
    }),
    card("replace", "replace", { type: "verb" }),
    card("alone", "nowhere", { synonyms: "missing" }),
  ],
  stories: [
    { id: "s1", title: "One", text: "A bigger house." },
    { id: "s2", title: "Two", text: "She called. It was small." },
    { id: "s3", title: "Empty", text: "Nothing." },
  ],
};
const lines = (graph) =>
  graph.edges.map((e) => `${e.source}-${e.kind}-${e.target}`).sort();

test("cards, families and stories become one graph", () => {
  const graph = buildWordGraph(data);
  assert.deepEqual(lines(graph), [
    "w:big-antonym-w:small",
    "w:big-story-s:s1",
    // Named on both cards, drawn once.
    "w:big-synonym-w:large",
    // The stories a word occurs in, inflected too.
    "w:call-story-s:s2",
    "w:place-family-w:replace",
    "w:small-story-s:s2",
  ]);
  assert.equal(graph.alone, 1);
  assert.equal(graph.nodes.length, 8);
  assert.equal(graph.nodes.find((n) => n.id === "w:big").degree, 3);
  assert.equal(neighbours(graph.edges).get("s:s2").length, 2);
});

test("story links can be limited to saved ones or left out", () => {
  assert.deepEqual(
    lines(buildWordGraph(data, "saved")).filter((l) => l.includes("story")),
    ["w:big-story-s:s1"],
  );
  const none = buildWordGraph(data, "none");
  assert.ok(none.nodes.every((node) => node.kind === "word"));
  assert.equal(none.alone, 2);
  assert.deepEqual(buildWordGraph({ words: [], stories: [] }), {
    nodes: [],
    edges: [],
    alone: 0,
  });
});

test("the layout is stable, spread out and can run in steps", () => {
  const graph = buildWordGraph(data);
  const nodes = layoutGraph(graph);
  assert.deepEqual(layoutGraph(graph), nodes);
  for (const [i, a] of nodes.entries())
    for (const b of nodes.slice(i + 1))
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 15, `${a.id} ${b.id}`);
  const steps = startLayout(graph);
  assert.equal(steps.run(0), false);
  while (!steps.run(0));
  assert.deepEqual(steps.nodes(), nodes);
});

test("the view fits all nodes and zooms around a point", () => {
  const nodes = layoutGraph(buildWordGraph(data));
  const view = fitView(nodes, 600, 400);
  for (const { x, y } of nodes) {
    assert.ok(x * view.k + view.x >= 0 && x * view.k + view.x <= 600);
    assert.ok(y * view.k + view.y >= 0 && y * view.k + view.y <= 400);
  }
  assert.deepEqual(fitView([], 600, 400), { k: 1, x: 0, y: 0 });
  const closer = zoomAt(view, 1.5, 100, 50);
  const under = (v) => [(100 - v.x) / v.k, (50 - v.y) / v.k];
  under(closer).forEach((value, i) =>
    assert.ok(Math.abs(value - under(view)[i]) < 1e-9),
  );
  assert.equal(clampZoom(99), 4);
});

test("names never cover each other, and the ones asked for go first", () => {
  const node = (id, x, degree, kind = "word") => ({
    id,
    kind,
    ref: id,
    label: "neighbour",
    degree,
    x,
    y: 0,
  });
  const nodes = [node("a", 0, 1), node("b", 20, 5), node("c", 400, 1)];
  assert.deepEqual([...visibleLabels(nodes, 1)].sort(), ["b", "c"]);
  assert.deepEqual([...visibleLabels(nodes, 10)].sort(), ["a", "b", "c"]);
  assert.deepEqual([...visibleLabels(nodes, 1, ["a", "b"])].sort(), ["a", "c"]);
});
