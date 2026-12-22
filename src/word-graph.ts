// The map of the notebook: words tied by synonyms, antonyms and word families,
// and the stories they occur in. Everything is worked out from the cards and
// the story texts; nothing extra is stored.
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";
import type { Notebook } from "./model.ts";
import { normalizeWord } from "./word-enrichment.ts";
import { familyTree, madeWords } from "./word-family.ts";
import type { LanguageCode } from "./languages.ts";
import { createWordFinder } from "./word-forms.ts";
import { cardFor, indexWords, linkNames } from "./word-links.ts";

export type EdgeKind = "synonym" | "antonym" | "family" | "story";
// "found": every story a word occurs in. "saved": only the ones it was saved
// from. "none": words among themselves.
export type StoryLinks = "found" | "saved" | "none";
export type GraphNode = {
  id: string;
  kind: "word" | "story";
  // The id of the card or the story.
  ref: string;
  label: string;
  degree: number;
  // A family member without a card yet; `ref` is the word, `root` what it is
  // made from.
  missing?: boolean;
  root?: string;
};
export type GraphEdge = { source: string; target: string; kind: EdgeKind };
export type WordGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  // Words without any link; they are counted but not drawn.
  alone: number;
};
export type PlacedNode = GraphNode & { x: number; y: number };

const wordNode = (id: string) => `w:${id}`;
const missingNode = (name: string) => `n:${normalizeWord(name)}`;
const MISSING_SHOWN = 6;
const storyNode = (id: string) => `s:${id}`;

export function buildWordGraph(
  data: Pick<Notebook, "words" | "stories">,
  storyLinks: StoryLinks = "found",
  language: LanguageCode = "en",
): WordGraph {
  const edges = new Map<string, GraphEdge>();
  const connect = (source: string, target: string, kind: EdgeKind) => {
    if (source === target) return;
    // One line between two words: the first relation found names it.
    const key = [source, target].sort().join("|");
    if (!edges.has(key)) edges.set(key, { source, target, kind });
  };
  const index = indexWords(data.words);
  for (const word of data.words) {
    const tie = (names: string[], kind: EdgeKind) => {
      for (const name of names) {
        if (normalizeWord(name) === normalizeWord(word.word)) continue;
        const card = cardFor(index, name, word);
        if (card) connect(wordNode(word.id), wordNode(card.id), kind);
      }
    };
    tie(linkNames(word.synonyms), "synonym");
    tie(linkNames(word.antonyms), "antonym");
    tie(
      (word.family ?? []).map((member) => member.word),
      "family",
    );
  }
  const missing = new Map<string, { name: string; root: string }>();
  const made = madeWords(data.words);
  const drawn = new Set<string>();
  for (const card of data.words) {
    if (!card.rootWord || drawn.has(normalizeWord(card.word))) continue;
    const tree = familyTree(card.word, data.words, index, made);
    const roots = new Set(tree.map((node) => node.root));
    // A large family would crowd out the learner's own words.
    const spare = tree
      .filter((node) => !node.cards.length && !roots.has(node.name))
      .slice(MISSING_SHOWN);
    const ids = new Map<string, string[]>();
    for (const node of tree) {
      if (spare.includes(node)) continue;
      drawn.add(normalizeWord(node.name));
      const own = node.cards.length
        ? node.cards.map((item) => wordNode(item.id))
        : [missingNode(node.name)];
      if (!node.cards.length)
        missing.set(own[0], { name: node.name, root: node.root ?? "" });
      ids.set(node.name, own);
      for (const above of ids.get(node.root ?? "") ?? [])
        for (const id of own) connect(above, id, "family");
    }
  }
  if (storyLinks !== "none") {
    const stories = new Set(data.stories.map((story) => story.id));
    for (const word of data.words)
      for (const id of [
        word.storyId,
        ...(word.storyIds ?? []),
        ...(word.contexts ?? []).map((context) => context.storyId),
      ])
        if (stories.has(id)) connect(wordNode(word.id), storyNode(id), "story");
    if (storyLinks === "found") {
      const finder = createWordFinder(data.words, language);
      for (const story of data.stories)
        for (const match of finder.find(story.text))
          connect(wordNode(match.word.id), storyNode(story.id), "story");
    }
  }
  const degree = new Map<string, number>();
  for (const { source, target } of edges.values())
    for (const id of [source, target])
      degree.set(id, (degree.get(id) ?? 0) + 1);
  const linked = data.words.filter((word) => degree.has(wordNode(word.id)));
  return {
    nodes: [
      ...linked.map((word) => ({
        id: wordNode(word.id),
        kind: "word" as const,
        ref: word.id,
        label: word.word.trim(),
        degree: degree.get(wordNode(word.id))!,
      })),
      ...[...missing]
        .filter(([id]) => degree.has(id))
        .map(([id, { name, root }]) => ({
          id,
          kind: "word" as const,
          ref: name,
          label: name,
          degree: degree.get(id)!,
          missing: true,
          root,
        })),
      ...data.stories
        .filter((story) => degree.has(storyNode(story.id)))
        .map((story) => ({
          id: storyNode(story.id),
          kind: "story" as const,
          ref: story.id,
          label: story.title,
          degree: degree.get(storyNode(story.id))!,
        })),
    ],
    edges: [...edges.values()],
    alone: data.words.length - linked.length,
  };
}

export const nodeRadius = (node: Pick<GraphNode, "kind" | "degree">) =>
  node.kind === "story"
    ? Math.min(20, 10 + Math.sqrt(node.degree))
    : Math.min(11, 4.5 + Math.sqrt(node.degree));

// Places the nodes once. The same notebook always gives the same picture, so
// a word stays where the learner remembers it. `run` works for about the given
// time and tells whether it is done; the page stays usable in between.
export function startLayout(graph: WordGraph) {
  type Point = SimulationNodeDatum & GraphNode;
  const points: Point[] = graph.nodes.map((node) => ({ ...node }));
  const simulation = forceSimulation(points)
    .force(
      "link",
      forceLink<Point, { source: string; target: string; kind: EdgeKind }>(
        graph.edges.map((edge) => ({ ...edge })),
      )
        .id((node) => node.id)
        .distance((edge) => (edge.kind === "story" ? 80 : 55)),
    )
    .force("charge", forceManyBody<Point>().strength(-170).distanceMax(500))
    .force(
      "collide",
      forceCollide<Point>((node) => nodeRadius(node) + 9),
    )
    // Keeps groups without a link between them from drifting apart.
    .force("x", forceX<Point>().strength(0.05))
    .force("y", forceY<Point>().strength(0.07))
    .stop();
  // Large notebooks settle for a rougher picture rather than a long wait.
  let left = Math.round(
    Math.max(60, Math.min(300, 90000 / (points.length + 1))),
  );
  // Fewer steps have to cool down faster to come to rest.
  simulation.alphaDecay(1 - 0.001 ** (1 / left));
  return {
    run(milliseconds: number): boolean {
      const end = Date.now() + milliseconds;
      while (left > 0) {
        simulation.tick();
        left--;
        if (Date.now() >= end) break;
      }
      return left === 0;
    },
    nodes: (): PlacedNode[] =>
      points.map(({ index: _i, vx: _vx, vy: _vy, x = 0, y = 0, ...node }) => ({
        ...node,
        x,
        y,
      })),
  };
}
export function layoutGraph(graph: WordGraph): PlacedNode[] {
  const layout = startLayout(graph);
  while (!layout.run(1000));
  return layout.nodes();
}

export type View = { k: number; x: number; y: number };
export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 4;
export const clampZoom = (k: number) =>
  Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, k));
// The view that shows all nodes in a frame of the given size.
export function fitView(
  nodes: Pick<PlacedNode, "x" | "y">[],
  width: number,
  height: number,
): View {
  if (!nodes.length || !width || !height) return { k: 1, x: 0, y: 0 };
  const xs = nodes.map((node) => node.x);
  const ys = nodes.map((node) => node.y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const margin = 44;
  const k = clampZoom(
    Math.min(
      1.6,
      (width - 2 * margin) / Math.max(1, right - left),
      (height - 2 * margin) / Math.max(1, bottom - top),
    ),
  );
  return {
    k,
    x: width / 2 - (k * (left + right)) / 2,
    y: height / 2 - (k * (top + bottom)) / 2,
  };
}
// Zooms around a point of the frame, which stays in place.
export function zoomAt(view: View, factor: number, x: number, y: number): View {
  const k = clampZoom(view.k * factor);
  const ratio = k / view.k;
  return { k, x: x - (x - view.x) * ratio, y: y - (y - view.y) * ratio };
}

export const LABEL_SIZE = 13;
export const shortLabel = (label: string) =>
  label.length > 26 ? label.slice(0, 25).trimEnd() + "…" : label;
// The names that fit at this zoom without covering each other. Stories and the
// best connected words go first, after the ones in `first` (in that order).
export function visibleLabels(
  nodes: PlacedNode[],
  k: number,
  first: readonly string[] = [],
): Set<string> {
  const shown = new Set<string>();
  // Taken strips per row of labels, so only close neighbours are compared.
  const rows = new Map<number, [number, number, number][]>();
  const order = new Map(first.map((id, i) => [id, first.length - i]));
  const rank = (node: PlacedNode) =>
    (order.get(node.id) ?? 0) * 1e6 +
    (node.kind === "story" ? 1e3 : 0) +
    node.degree;
  for (const node of [...nodes].sort((a, b) => rank(b) - rank(a))) {
    const half = (shortLabel(node.label).length * LABEL_SIZE * 0.56) / 2 + 3;
    const x = node.x * k;
    const y = node.y * k + nodeRadius(node) * nodeScale(k) + LABEL_SIZE;
    const height = LABEL_SIZE + 4;
    const row = Math.round(y / height);
    const near = [row - 1, row, row + 1].flatMap((at) => rows.get(at) ?? []);
    const free = near.every(
      ([left, right, top]) =>
        x + half < left || x - half > right || Math.abs(top - y) >= height,
    );
    if (!free) continue;
    shown.add(node.id);
    rows.set(row, [...(rows.get(row) ?? []), [x - half, x + half, y]]);
  }
  return shown;
}
// Nodes grow a little slower than the map, so zooming in opens up space.
export const nodeScale = (k: number) =>
  Math.max(0.55, Math.min(1.5, Math.sqrt(k)));

export function neighbours(edges: GraphEdge[]): Map<string, GraphEdge[]> {
  const map = new Map<string, GraphEdge[]>();
  for (const edge of edges)
    for (const id of [edge.source, edge.target])
      map.set(id, [...(map.get(id) ?? []), edge]);
  return map;
}
