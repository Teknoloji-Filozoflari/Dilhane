import { useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { Notebook } from "../../model";
import { theme } from "../../theme";
import { addMadeWord } from "../../word-family";
import {
  buildWordGraph,
  neighbours,
  startLayout,
  type EdgeKind,
  type GraphNode,
  type PlacedNode,
  type StoryLinks,
  type WordGraph as Graph,
} from "../../word-graph";
import { Blank, Button, Choices } from "../components/ui";
import { graphDrawable, WordGraph } from "../components/WordGraph";
import { styles } from "../styles";
import { makeId, type Persist } from "../types";
import { useLanguage } from "../language";

const STORY_LINKS: StoryLinks[] = ["found", "saved", "none"];
const LINES: [EdgeKind, string, string, "solid" | "dashed" | "dotted"][] = [
  ["synonym", "Eş anlamlı", theme.graphSynonym, "solid"],
  ["antonym", "Zıt anlamlı", theme.graphAntonym, "dashed"],
  ["family", "Kelime ailesi", theme.graphFamily, "dotted"],
  ["story", "Hikâyede geçiyor", theme.field, "solid"],
];

// Works the layout out in short steps, so a large notebook never blocks the
// page.
function usePlacedNodes(graph: Graph): PlacedNode[] | null {
  const [placed, setPlaced] = useState<{
    graph: Graph;
    nodes: PlacedNode[];
  } | null>(null);
  useEffect(() => {
    const layout = startLayout(graph);
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      if (layout.run(25)) setPlaced({ graph, nodes: layout.nodes() });
      else timer = setTimeout(step, 0);
    };
    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [graph]);
  return placed?.graph === graph ? placed.nodes : null;
}

export function WordGraphScreen({
  data,
  wide,
  busy,
  persist,
  enrichCards,
  onOpenWord,
  onOpenStory,
}: {
  data: Notebook;
  wide: boolean;
  busy: boolean;
  persist: Persist;
  enrichCards: (ids: string[]) => Promise<void>;
  onOpenWord: (id: string) => void;
  onOpenStory: (id: string) => void;
}) {
  const [storyLinks, setStoryLinks] = useState<StoryLinks>("found");
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const { words, stories } = data;
  const { code } = useLanguage();
  const graph = useMemo(
    () => buildWordGraph({ words, stories }, storyLinks, code),
    [words, stories, storyLinks, code],
  );
  const nodes = usePlacedNodes(graph);
  const byId = useMemo(
    () => new Map(graph.nodes.map((node) => [node.id, node])),
    [graph],
  );
  const links = useMemo(() => neighbours(graph.edges), [graph]);
  const node = selected ? byId.get(selected) : undefined;
  const needle = query.trim().toLocaleLowerCase("en");
  const found = needle
    ? graph.nodes.filter((item) =>
        item.label.toLocaleLowerCase("en").includes(needle),
      )
    : [...graph.nodes].sort((a, b) => b.degree - a.degree);
  const kinds = new Set(graph.edges.map((edge) => edge.kind));
  function add(entry: GraphNode) {
    let id = "";
    void persist((current) => {
      const result = addMadeWord(
        current,
        { name: entry.ref, root: entry.root ?? "" },
        makeId,
      );
      id = result.card.id;
      return result.data;
    }).then((saved) => {
      if (!saved) return;
      setSelected(`w:${id}`);
      if (Platform.OS === "web") void enrichCards([id]);
    });
  }
  const item = (id: string) => {
    const target = byId.get(id);
    if (!target) return null;
    return (
      <Pressable
        key={id}
        accessibilityRole="button"
        accessibilityLabel={`${target.label}, ${target.kind === "story" ? "hikâye" : target.missing ? "kartı yok" : "kelime"}, ${target.degree} bağlantı`}
        onPress={() => {
          setSelected(id);
          setQuery("");
        }}
        style={({ pressed }) => [s.item, pressed && { opacity: 0.6 }]}
      >
        <View
          style={[
            s.dot,
            target.kind === "story"
              ? { backgroundColor: theme.graphStory, borderRadius: 3 }
              : target.missing
                ? s.hollow
                : { backgroundColor: theme.accent },
          ]}
        />
        <Text style={s.itemText}>{target.label}</Text>
      </Pressable>
    );
  };
  const word =
    node?.kind === "word"
      ? words.find((entry) => entry.id === node.ref)
      : undefined;
  const panel = (
    <View style={[styles.card, s.panel, wide && s.panelWide]}>
      <TextInput
        accessibilityLabel="Grafikte ara"
        placeholder="Kelime veya hikâye bul…"
        placeholderTextColor={theme.muted}
        value={query}
        onChangeText={setQuery}
        style={s.search}
      />
      {node && !needle ? (
        <>
          <Text accessibilityRole="header" style={styles.h2}>
            {node.label}
          </Text>
          {!!word?.meaning && <Text style={styles.muted}>{word.meaning}</Text>}
          {node.missing && (
            <Text style={styles.muted}>
              Henüz kartın yok.
              {node.root ? ` “${node.root}” ailesinden.` : ""}
            </Text>
          )}
          <View style={s.row}>
            {node.missing ? (
              <Button small disabled={busy} onPress={() => add(node)}>
                Kelimelerime ekle
              </Button>
            ) : (
              <Button
                small
                onPress={() =>
                  node.kind === "word"
                    ? onOpenWord(node.ref)
                    : onOpenStory(node.ref)
                }
              >
                {node.kind === "word" ? "Kartı aç" : "Hikâyeyi aç"}
              </Button>
            )}
            <Button small secondary onPress={() => setSelected(null)}>
              Seçimi bırak
            </Button>
          </View>
          {LINES.map(([kind, label]) => {
            const ends = (links.get(node.id) ?? [])
              .filter((edge) => edge.kind === kind)
              .map((edge) =>
                edge.source === node.id ? edge.target : edge.source,
              );
            return ends.length ? (
              <View key={kind} style={{ gap: 6 }}>
                <Text style={styles.label}>
                  {kind === "story" && node.kind === "story"
                    ? "Bu hikâyedeki kelimeler"
                    : label}
                  {` · ${ends.length}`}
                </Text>
                <View style={s.row}>{ends.slice(0, 40).map(item)}</View>
                {ends.length > 40 && (
                  <Text style={styles.meta}>
                    ve {ends.length - 40} öğe daha
                  </Text>
                )}
              </View>
            ) : null;
          })}
        </>
      ) : (
        <>
          <Text style={styles.label}>
            {needle ? `${found.length} sonuç` : "En çok bağlananlar"}
          </Text>
          <View style={s.row}>
            {found.slice(0, 12).map((entry) => item(entry.id))}
          </View>
        </>
      )}
    </View>
  );
  if (!graph.nodes.length && storyLinks !== "none")
    return (
      <Blank
        title="Henüz bağlantı yok"
        description="Kartlara eş veya zıt anlamlı yazdıkça ya da hikâyelerden kelime kaydettikçe aralarındaki bağlar burada çizilir."
      />
    );
  return (
    <View style={{ gap: 18 }}>
      <Choices
        label="Hikâyeler"
        value={STORY_LINKS.indexOf(storyLinks)}
        options={[
          { value: 0, label: "Kelimenin geçtiği hepsi" },
          { value: 1, label: "Kaydettiğim hikâye" },
          { value: 2, label: "Gösterme" },
        ]}
        onChange={(value) => setStoryLinks(STORY_LINKS[value])}
      />
      <View style={wide ? s.columns : { gap: 16 }}>
        {graphDrawable && (
          <View style={wide ? { flex: 1, minWidth: 0 } : undefined}>
            {nodes ? (
              <WordGraph
                nodes={nodes}
                edges={graph.edges}
                selected={node ? selected : null}
                onSelect={setSelected}
              />
            ) : (
              <View style={s.waiting}>
                <Text accessibilityLiveRegion="polite" style={styles.meta}>
                  Bağlantılar yerleştiriliyor…
                </Text>
              </View>
            )}
            <View style={s.legend}>
              <View style={s.key}>
                <View style={[s.dot, { backgroundColor: theme.accent }]} />
                <Text style={styles.meta}>Kelime</Text>
              </View>
              {graph.nodes.some((entry) => entry.missing) && (
                <View style={s.key}>
                  <View style={[s.dot, s.hollow]} />
                  <Text style={styles.meta}>Kartı olmayan aile üyesi</Text>
                </View>
              )}
              {kinds.has("story") && (
                <View style={s.key}>
                  <View
                    style={[
                      s.dot,
                      { backgroundColor: theme.graphStory, borderRadius: 3 },
                    ]}
                  />
                  <Text style={styles.meta}>Hikâye</Text>
                </View>
              )}
              {LINES.filter(([kind]) => kinds.has(kind)).map(
                ([kind, label, color, line]) => (
                  <View key={kind} style={s.key}>
                    <View
                      style={{
                        width: 24,
                        borderTopWidth: 2,
                        borderColor: color,
                        borderStyle: line,
                      }}
                    />
                    <Text style={styles.meta}>{label}</Text>
                  </View>
                ),
              )}
            </View>
            <Text style={styles.hint}>
              Sürükleyerek gezin; + ve − ile, Ctrl + tekerlekle veya iki
              parmakla yakınlaştır. Bir noktaya dokununca bağlantıları açılır.
              {graph.alone
                ? ` Henüz bağlantısı olmayan ${graph.alone} kelime gösterilmiyor.`
                : ""}
            </Text>
          </View>
        )}
        {panel}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  columns: { flexDirection: "row", gap: 18, alignItems: "flex-start" },
  panel: { gap: 14 },
  panelWide: { width: 300 },
  search: {
    minHeight: 48,
    backgroundColor: theme.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    color: theme.ink,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  item: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.line,
    maxWidth: "100%",
  },
  itemText: { color: theme.ink, fontSize: 15, flexShrink: 1 },
  hollow: { borderWidth: 2, borderColor: theme.accent },
  dot: { width: 11, height: 11, borderRadius: 6 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
    rowGap: 4,
    marginTop: 12,
  },
  key: { flexDirection: "row", alignItems: "center", gap: 8 },
  waiting: {
    minHeight: 360,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
});
