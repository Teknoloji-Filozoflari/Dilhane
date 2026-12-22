import type { Notebook, Story, Word } from "./model.ts";
import { firstLearnedDay } from "./daily-study.ts";
import { lemmaCandidates } from "./lemma.ts";
import { normalizeWord } from "./word-enrichment.ts";

// A reader follows a text comfortably when about 95% of its running words are
// familiar (the same threshold the level estimate uses); at 98% reading is
// easy. Below 90% a text mostly gets in the way.
export const COMFORT_COVERAGE = 0.95;
export const EASY_COVERAGE = 0.98;
export const STRETCH_COVERAGE = 0.9;
// The recommendation aims for the middle of the comfortable range: few enough
// new words to guess from context, enough of them to learn something.
export const TARGET_COVERAGE = 0.965;
// Shorter texts say too little about a reader's fit.
export const MIN_COUNTED_WORDS = 20;

// Words every learner meets in the first lessons. They carry no vocabulary to
// learn, so a story is not called hard because of "the" and "of".
const BASIC = new Set(
  `a an the this that these those my your his her its our their some any no
  every each all both either neither another other such what which whose who
  whom i me you he him she it we us they them myself yourself himself herself
  itself ourselves themselves am is are was were be been being have has had
  having do does did doing done can could will would shall should may might
  must of in on at to from by with without for about as into onto over under
  up down out off through during before after between among against near
  around across along behind beside beyond within upon and or but if so
  because while when where than then though although until since whether nor
  yet not yes very too also just only even still again here there now how why
  more most much many few little less least own same cannot one two three
  four five six seven eight nine ten first second third please thank thanks
  hello hi bye oh ok okay don't doesn't didn't can't couldn't won't wouldn't
  isn't aren't wasn't weren't haven't hasn't hadn't shouldn't i'm i've i'll
  i'd you're you've you'll you'd he's she's it's that's there's here's what's
  let's we're we've we'll we'd they're they've they'll they'd he'd she'd
  who's`.split(/\s+/),
);

// The same word pattern the server's level analysis reads.
const WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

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

// Judges a lower-case running word against the learner's words. Inflected
// forms count ("reads" for a learned "read"); the cache keeps long libraries
// cheap because most words repeat.
export function wordTest(known: Set<string>) {
  const cache = new Map<string, boolean>();
  const single = (word: string) =>
    BASIC.has(word) ||
    known.has(word) ||
    lemmaCandidates(word).some((base) => known.has(base));
  return (word: string): boolean => {
    let hit = cache.get(word);
    if (hit === undefined) {
      hit =
        single(word) || (word.includes("-") && word.split("-").every(single));
      cache.set(word, hit);
    }
    return hit;
  };
}

export type Coverage = {
  // Running words that were judged; probable names are left out.
  counted: number;
  known: number;
  // Share of the judged words the reader knows, 0–1.
  ratio: number;
  // Words not known yet, most frequent first, without repeats.
  unknown: string[];
};

export function textCoverage(
  text: string,
  isKnown: (word: string) => boolean,
): Coverage {
  const tokens = [...text.matchAll(WORD)].map((match) => ({
    lower: match[0].toLowerCase().replace(/’/g, "'"),
    capital: match[0][0] !== match[0][0].toLowerCase(),
  }));
  // A capitalised word that never appears in lower case is most likely a name.
  const plain = new Set(
    tokens.filter((token) => !token.capital).map((token) => token.lower),
  );
  const asked = (lower: string) =>
    isKnown(lower) || (lower.endsWith("'s") && isKnown(lower.slice(0, -2)));
  let counted = 0;
  let known = 0;
  const missing = new Map<string, number>();
  for (const { lower, capital } of tokens) {
    if (asked(lower)) {
      counted++;
      known++;
    } else if (capital && !plain.has(lower)) {
      continue;
    } else {
      counted++;
      missing.set(lower, (missing.get(lower) ?? 0) + 1);
    }
  }
  return {
    counted,
    known,
    ratio: counted ? known / counted : 0,
    unknown: [...missing]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "en"))
      .map(([word]) => word),
  };
}

export type Band = "easy" | "comfortable" | "stretch" | "hard";
export const bandOf = (ratio: number): Band =>
  ratio >= EASY_COVERAGE
    ? "easy"
    : ratio >= COMFORT_COVERAGE
      ? "comfortable"
      : ratio >= STRETCH_COVERAGE
        ? "stretch"
        : "hard";

export type Recommendation = {
  story: Story;
  coverage: Coverage;
  band: Band;
};
export type StoryAdvice = {
  // Words the coverage is measured against.
  knownWords: number;
  // Unread stories long enough to be judged.
  considered: number;
  list: Recommendation[];
};

// Unread stories ordered by how close their known-word share is to the
// target, so the first one is a story to read next, not just the easiest.
export function recommendStories(
  data: Pick<Notebook, "stories" | "words">,
  today: string,
  limit = 3,
): StoryAdvice {
  const known = knownWordSet(data.words, today);
  // With nothing learned yet only the basic words would count, and a ranking
  // by those says nothing about the reader.
  if (!known.size) return { knownWords: 0, considered: 0, list: [] };
  const isKnown = wordTest(known);
  const rows = data.stories
    .filter((story) => !story.read)
    .map((story) => {
      const coverage = textCoverage(story.text, isKnown);
      return { story, coverage, band: bandOf(coverage.ratio) };
    })
    .filter((row) => row.coverage.counted >= MIN_COUNTED_WORDS)
    .sort(
      (a, b) =>
        Math.abs(a.coverage.ratio - TARGET_COVERAGE) -
          Math.abs(b.coverage.ratio - TARGET_COVERAGE) ||
        a.story.title.localeCompare(b.story.title, "en"),
    );
  return {
    knownWords: known.size,
    considered: rows.length,
    list: rows.slice(0, limit),
  };
}
