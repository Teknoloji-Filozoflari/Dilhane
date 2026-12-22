import type { Word } from "./model.ts";
import { isLevel } from "./model.ts";
import { firstLearnedDay } from "./daily-study.ts";
import { normalizeWord } from "./word-enrichment.ts";

// A card counts once its first learning was recorded, or when it is an old
// card that was already scheduled before first-learning days were stored.
export function isLearnedCard(word: Word, today: string): boolean {
  const learned = firstLearnedDay(word);
  if (learned) return learned <= today;
  return !!word.review && !word.studyActivity?.startedOn;
}

// Single words the reader has learned. A phrase card says nothing certain
// about the separate words in it, so only one-word cards count.
export function knownWordSet(words: Word[], today: string): Set<string> {
  const known = new Set<string>();
  for (const word of words) {
    if (!isLearnedCard(word, today)) continue;
    const key = normalizeWord(word.word);
    if (key && !/\s/.test(key)) known.add(key);
  }
  return known;
}

// What the reader's own cards prove about vocabulary size: a floor, not an
// estimate. One-word cards with a recorded first learning, counted once per
// spelling and grouped by the card's CEFR level when it has one.
export function cardVocabulary(words: Word[], today: string) {
  const seen = new Set<string>();
  const byLevel: Record<string, number> = {};
  for (const word of words) {
    if (!isLearnedCard(word, today)) continue;
    const key = normalizeWord(word.word);
    if (!key || /\s/.test(key) || seen.has(key)) continue;
    seen.add(key);
    const level = isLevel(word.level ?? "") ? (word.level as string) : "";
    byLevel[level] = (byLevel[level] ?? 0) + 1;
  }
  return { total: seen.size, byLevel };
}
