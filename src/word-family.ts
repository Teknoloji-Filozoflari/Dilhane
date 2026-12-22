import type { Notebook, Word, WordFamilyMember } from "./model.ts";
import { wordTypeKey } from "./word-types.ts";
import { normalizeWord } from "./word-enrichment.ts";
import { indexWords, type WordIndex } from "./word-links.ts";
import { derivedWords, likelyRoot, listedRoot } from "./word-roots.ts";

export function addFamilyCard(
  data: Notebook,
  parent: Word,
  member: WordFamilyMember,
  makeId: () => string,
) {
  const existing = data.words.find(
    (w) =>
      normalizeWord(w.word) === normalizeWord(member.word) &&
      wordTypeKey(w.type) === wordTypeKey(member.type),
  );
  if (existing) return { data, card: existing };
  const card: Word = {
    id: makeId(),
    word: member.word,
    meaning: member.meaning,
    type: member.type,
    synonyms: "",
    antonyms: "",
    example: "",
    translation: "",
    storyId: "",
    level: member.level ?? "",
    levelSource: member.levelSource ?? "",
    sources: parent.sources,
    generatedFrom: parent.word,
    family: [
      {
        word: parent.word,
        meaning: parent.meaning,
        type: parent.type,
        level: parent.level ?? "",
        levelSource: parent.levelSource ?? "",
      },
      ...(parent.family ?? []).filter(
        (m) => normalizeWord(m.word) !== normalizeWord(member.word),
      ),
    ],
  };
  return { data: { ...data, words: [...data.words, card] }, card };
}

// Families by root: place → replace → replacement. A link between two cards
// holds once the learner has confirmed it (`rootWord`); words without a card
// come from the reviewed list in word-root-data.ts.
export type FamilyNode = {
  name: string;
  depth: number;
  // The word above it in the tree.
  root?: string;
  cards: Word[];
};
export type FamilyQuestion = { name: string; root: string };

const linkedRoot = (cards: readonly Word[], name: string) =>
  cards
    .map((card) => card.rootWord ?? "")
    .find((root) => root && normalizeWord(root) !== name);

// All words of the family of `name`, roots first.
export function familyTree(
  name: string,
  words: readonly Word[],
  index: WordIndex = indexWords(words),
  made: Map<string, string[]> = madeWords(words),
): FamilyNode[] {
  const cards = (key: string) => index.get(key) ?? [];
  const rootOf = (key: string) => {
    const own = cards(key);
    return own.length ? linkedRoot(own, key) : listedRoot(key);
  };
  const climbed = new Set<string>();
  let top = normalizeWord(name);
  for (;;) {
    climbed.add(top);
    const root = normalizeWord(rootOf(top) ?? "");
    if (!root || climbed.has(root)) break;
    top = root;
  }
  const seen = new Set<string>();
  const visit = (key: string, depth: number, root?: string): FamilyNode[] => {
    if (seen.has(key)) return [];
    seen.add(key);
    const own = cards(key);
    const node = {
      name: own[0]?.word.trim() ?? key,
      depth,
      cards: own,
      ...(root ? { root } : {}),
    };
    const linked = made.get(key) ?? [];
    // Suggestions branch off the learner's own words, not off each other.
    const listed =
      own.length || climbed.has(key)
        ? derivedWords(key).filter((word) => !cards(word).length)
        : [];
    const below = [...linked, ...listed].flatMap((word) =>
      visit(word, depth + 1, node.name),
    );
    // A card further down keeps the words between it and the root.
    const between =
      own.length || climbed.has(key)
        ? []
        : derivedWords(key)
            .filter((word) => !cards(word).length && made.has(word))
            .flatMap((word) => visit(word, depth + 1, node.name));
    return [node, ...below, ...between];
  };
  return visit(top, 0);
}
// Confirmed links, by root.
export function madeWords(words: readonly Word[]): Map<string, string[]> {
  const made = new Map<string, string[]>();
  for (const word of words) {
    const root = normalizeWord(word.rootWord ?? "");
    const name = normalizeWord(word.word);
    if (!root || root === name) continue;
    const names = made.get(root) ?? [];
    if (!names.includes(name)) made.set(root, [...names, name]);
  }
  return made;
}
// Cards that look like they belong to this family but were not confirmed.
export function familyQuestions(
  word: Word,
  tree: readonly FamilyNode[],
  words: readonly Word[],
  index: WordIndex = indexWords(words),
): FamilyQuestion[] {
  const inTree = new Set(tree.map((node) => normalizeWord(node.name)));
  const asked = new Set<string>();
  const questions: FamilyQuestion[] = [];
  for (const card of [word, ...words]) {
    const name = normalizeWord(card.word);
    if (asked.has(name)) continue;
    asked.add(name);
    const cards = index.get(name) ?? [];
    if (linkedRoot(cards, name)) continue;
    const root = likelyRoot(name, (key) => index.has(key));
    if (!root || (card.id !== word.id && !inTree.has(root))) continue;
    if (
      cards.some((item) =>
        item.notRoots?.some((other) => normalizeWord(other) === root),
      )
    )
      continue;
    questions.push({ name: card.word.trim(), root });
  }
  return questions;
}

// The word with this root, or without one when it is empty.
export function withRoot(word: Word, root: string): Word {
  const { rootWord: _old, notRoots, ...rest } = word;
  const key = normalizeWord(root);
  const others = (notRoots ?? []).filter(
    (other) => normalizeWord(other) !== key,
  );
  return {
    ...rest,
    ...(key && key !== normalizeWord(word.word)
      ? { rootWord: root.trim() }
      : {}),
    ...(others.length ? { notRoots: others } : {}),
  };
}
const change = (data: Notebook, name: string, edit: (word: Word) => Word) => ({
  ...data,
  words: data.words.map((word) =>
    normalizeWord(word.word) === normalizeWord(name) ? edit(word) : word,
  ),
});
export const setRoot = (data: Notebook, name: string, root: string) =>
  change(data, name, (word) => withRoot(word, root));
export const rejectRoot = (data: Notebook, { name, root }: FamilyQuestion) =>
  change(data, name, (word) => ({
    ...withRoot(word, ""),
    notRoots: [
      ...(word.notRoots ?? []).filter(
        (other) => normalizeWord(other) !== normalizeWord(root),
      ),
      normalizeWord(root),
    ].slice(-50),
  }));
// A card for a family member; the dictionary fills in the rest.
export function addMadeWord(
  data: Notebook,
  { name, root }: FamilyQuestion,
  makeId: () => string,
) {
  const existing = data.words.find(
    (word) => normalizeWord(word.word) === normalizeWord(name),
  );
  if (existing) return { data: setRoot(data, name, root), card: existing };
  const card: Word = {
    id: makeId(),
    word: name,
    meaning: "",
    type: "",
    synonyms: "",
    antonyms: "",
    example: "",
    translation: "",
    storyId: "",
    level: "",
    ...(root ? { generatedFrom: root, rootWord: root } : {}),
  };
  return { data: { ...data, words: [...data.words, card] }, card };
}
