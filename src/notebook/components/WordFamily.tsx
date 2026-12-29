import { useMemo, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { Notebook, Word } from "../../model";
import { theme, rounded } from "../../theme";
import { normalizeWord } from "../../word-enrichment";
import {
  addMadeWord,
  familyQuestions,
  familyTree,
  rejectRoot,
  setRoot,
  type FamilyNode,
} from "../../word-family";
import { indexWords } from "../../word-links";
import { splitWord } from "../../word-roots";
import { WORD_TYPES, wordTypeKey } from "../../word-types";
import { styles } from "../styles";
import { makeId, type Persist } from "../types";
import { Button } from "./ui";

// Words without a card shown before "daha göster".
const LISTED = 6;
const meaningOf = (cards: readonly Word[]) =>
  [...new Set(cards.map((card) => card.meaning.trim()).filter(Boolean))].join(
    "; ",
  );

const typeName = (type: string) =>
  WORD_TYPES.find(([key]) => key === wordTypeKey(type))?.[1] ?? type;

// A word with its root and the part added to it in different colours.
export function BuiltWord({ name, root }: { name: string; root?: string }) {
  const parts = root ? splitWord(name, root) : null;
  if (!parts) return <>{name}</>;
  return (
    <>
      {parts.pieces.map(({ text, kind }) => (
        <Text
          key={kind}
          style={{ color: kind === "root" ? theme.accent : theme.affix }}
        >
          {text}
        </Text>
      ))}
    </>
  );
}

export function WordFamily({
  word,
  data,
  disabled,
  persist,
  enrichCards,
  onOpen,
}: {
  word: Word;
  data: Notebook;
  disabled: boolean;
  persist: Persist;
  enrichCards: (ids: string[]) => Promise<void>;
  onOpen: (word: Word) => void;
}) {
  const [all, setAll] = useState(false);
  const { words } = data;
  const { tree, questions } = useMemo(() => {
    const index = indexWords(words);
    const nodes = familyTree(word.word, words, index);
    return {
      tree: nodes,
      questions: familyQuestions(word, nodes, words, index),
    };
  }, [word, words]);
  if (tree.length < 2 && !questions.length) return null;

  const self = normalizeWord(word.word);
  const root = tree.find((node) => normalizeWord(node.name) === self)?.root;
  const parts = root ? splitWord(word.word, root) : null;
  const rootMeaning = meaningOf(
    tree.find((node) => node.name === root)?.cards ?? [],
  );
  const extra = tree.filter((node) => !node.cards.length).slice(LISTED);
  const shown = all ? tree : tree.filter((node) => !extra.includes(node));
  const known = new Map(
    tree
      .flatMap((node) => node.cards)
      .flatMap((card) => card.family ?? [])
      .map((member) => [normalizeWord(member.word), member.meaning]),
  );
  function add(node: FamilyNode) {
    let id = "";
    void persist((current) => {
      const result = addMadeWord(
        current,
        { name: node.name, root: node.root ?? "" },
        makeId,
      );
      id = result.card.id;
      return result.data;
    }).then((saved) => {
      if (saved && Platform.OS === "web") void enrichCards([id]);
    });
  }
  const describe = (node: FamilyNode) => {
    const meaning =
      meaningOf(node.cards) || known.get(normalizeWord(node.name));
    if (meaning) return meaning;
    const affix = node.root && splitWord(node.name, node.root)?.affix;
    return affix ? `${affix.text} ${affix.meaning}` : "";
  };
  return (
    <>
      {questions.map((question) => {
        const affix = splitWord(question.name, question.root)?.affix;
        return (
          <View key={question.name} style={s.question}>
            <View style={s.grow}>
              <Text style={styles.detailText}>
                <Text style={s.strong}>
                  <BuiltWord {...question} />
                </Text>
                {" kelimesi "}
                <Text style={[s.strong, { color: theme.accent }]}>
                  {question.root}
                </Text>
                {" ailesinden mi?"}
              </Text>
              {affix && (
                <Text style={styles.meta}>
                  {affix.text} {affix.meaning}
                </Text>
              )}
            </View>
            <View style={s.buttons}>
              <Button
                small
                disabled={disabled}
                label={`Aileye ekle: ${question.name}, ${question.root}`}
                onPress={() =>
                  void persist((current) =>
                    setRoot(current, question.name, question.root),
                  )
                }
              >
                Aileye ekle
              </Button>
              <Button
                small
                secondary
                disabled={disabled}
                label={`İlgisiz: ${question.name}, ${question.root}`}
                onPress={() =>
                  void persist((current) => rejectRoot(current, question))
                }
              >
                İlgisiz
              </Button>
            </View>
          </View>
        );
      })}
      {parts && (
        <View style={styles.detailSection}>
          <Text style={styles.label}>Nasıl oluşmuş?</Text>
          <Text selectable style={styles.detailText}>
            <Text style={[s.strong, { color: theme.affix }]}>
              {parts.affix.text}
            </Text>
            {` ${parts.affix.meaning}  +  `}
            <Text style={[s.strong, { color: theme.accent }]}>{root}</Text>
            {rootMeaning ? ` ${rootMeaning}` : ""}
          </Text>
        </View>
      )}
      {tree.length > 1 && (
        <View style={styles.detailSection}>
          <Text style={styles.label}>Aile ağacı</Text>
          <Text style={styles.hint}>
            Kendi kartı olanlar açılır, olmayanlar eklenebilir.
          </Text>
          {shown.map((node) => {
            const here = normalizeWord(node.name) === self;
            const others = node.cards.filter((card) => card.id !== word.id);
            const text = describe(node);
            return (
              <View
                key={node.name}
                style={[
                  s.row,
                  { marginLeft: Math.min(node.depth, 3) * 18 },
                  node.depth > 0 && s.branch,
                  here && s.here,
                ]}
              >
                <View style={s.grow}>
                  <Text selectable style={s.name}>
                    {node.root ? (
                      <BuiltWord name={node.name} root={node.root} />
                    ) : (
                      <Text style={{ color: theme.accent }}>{node.name}</Text>
                    )}
                  </Text>
                  {!!text && <Text style={styles.meta}>{text}</Text>}
                </View>
                {here && <Text style={styles.meta}>bu kart</Text>}
                {others.map((card) => (
                  <Button
                    key={card.id}
                    small
                    secondary
                    label={`Kartı aç: ${card.word}${others.length > 1 && card.type ? `, ${typeName(card.type)}` : ""}`}
                    onPress={() => onOpen(card)}
                  >
                    {others.length > 1 && card.type
                      ? `Kartı aç · ${typeName(card.type)}`
                      : "Kartı aç"}
                  </Button>
                ))}
                {!node.cards.length && (
                  <Button
                    small
                    secondary
                    disabled={disabled}
                    label={`Ekle: ${node.name}`}
                    onPress={() => add(node)}
                  >
                    + Ekle
                  </Button>
                )}
              </View>
            );
          })}
          {extra.length > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setAll(!all)}
              style={styles.textButton}
            >
              <Text style={styles.textButtonLabel}>
                {all ? "Daha az göster" : `${extra.length} kelime daha göster`}
              </Text>
            </Pressable>
          )}
          {!!word.rootWord && (
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={() =>
                void persist((current) => setRoot(current, word.word, ""))
              }
              style={styles.textButton}
            >
              <Text style={styles.textButtonLabel}>
                “{word.rootWord}” ailesinden çıkar
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </>
  );
}
const s = StyleSheet.create({
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0 },
  strong: { fontWeight: "700" },
  question: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    marginTop: 18,
    padding: 14,
    borderRadius: rounded(12),
    backgroundColor: theme.background,
  },
  buttons: { flexDirection: "row", gap: 8 },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  branch: { borderLeftWidth: 2, borderLeftColor: theme.line },
  here: {
    backgroundColor: theme.accentSoft,
    borderTopRightRadius: rounded(12),
    borderBottomRightRadius: 12,
  },
  name: { fontSize: 18, fontWeight: "600", color: theme.ink },
});
