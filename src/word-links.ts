// Synonyms and antonyms as links between cards. Cards keep them as plain text;
// the links are worked out from that text, so they are always up to date and
// hold in both directions: naming "successive" on "consecutive" also puts
// "consecutive" on the card of "successive".
import type { Word } from "./model.ts";
import { normalizeWord } from "./word-enrichment.ts";
import { wordTypeKey } from "./word-types.ts";

export type LinkKind = "synonyms" | "antonyms";
export type WordLink = { name: string; card?: Word };

// Words as typed, without notes in brackets ("large (size)" → "large").
export function linkNames(text = ""): string[] {
  const names = new Map<string, string>();
  for (const part of text.replace(/\([^)]*\)/g, " ").split(/[,;\n]+/)) {
    const name = part.trim().replace(/\s+/g, " ");
    const key = normalizeWord(name);
    if (key && !names.has(key)) names.set(key, name);
  }
  return [...names.values()];
}
export type WordIndex = Map<string, Word[]>;
export function indexWords(words: readonly Word[]): WordIndex {
  const index: WordIndex = new Map();
  for (const word of words) {
    const key = normalizeWord(word.word);
    if (key) index.set(key, [...(index.get(key) ?? []), word]);
  }
  return index;
}
// The card a name stands for. "close" may have two cards; the one of the same
// type is meant.
export function cardFor(
  index: WordIndex,
  name: string,
  from: Pick<Word, "id" | "type">,
): Word | undefined {
  const cards = (index.get(normalizeWord(name)) ?? []).filter(
    (card) => card.id !== from.id,
  );
  return (
    cards.find((card) => wordTypeKey(card.type) === wordTypeKey(from.type)) ??
    cards[0]
  );
}
export function wordLinks(
  word: Word,
  words: readonly Word[],
  index = indexWords(words),
): Record<LinkKind, WordLink[]> {
  const links = (kind: LinkKind): WordLink[] => {
    const own = linkNames(word[kind])
      .filter((name) => normalizeWord(name) !== normalizeWord(word.word))
      .map((name) => ({ name, card: cardFor(index, name, word) }));
    const seen = new Set(own.map(({ name }) => normalizeWord(name)));
    const back = words.filter(
      (card) =>
        card.id !== word.id &&
        !seen.has(normalizeWord(card.word)) &&
        linkNames(card[kind]).some(
          (name) => cardFor(index, name, card)?.id === word.id,
        ),
    );
    return [...own, ...back.map((card) => ({ name: card.word.trim(), card }))];
  };
  return { synonyms: links("synonyms"), antonyms: links("antonyms") };
}
