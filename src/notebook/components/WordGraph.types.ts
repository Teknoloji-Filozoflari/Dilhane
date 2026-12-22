import type { GraphEdge, PlacedNode } from "../../word-graph";

export type WordGraphProps = {
  nodes: PlacedNode[];
  edges: GraphEdge[];
  selected: string | null;
  onSelect: (id: string | null) => void;
};
