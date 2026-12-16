import type { Level, Notebook } from "./model.ts";
import {
  applyWordImport,
  planWordImport,
  type ColumnMapping,
  type ParsedTable,
  type TransferPlan,
} from "./word-transfer.ts";
import { WORD_PACKS } from "./word-pack-data.ts";

export { WORD_PACKS };

export type PackWord = {
  word: string;
  type: string;
  meaning: string;
  example: string;
  translation: string;
};
export type WordPack = {
  id: string;
  title: string;
  description: string;
  level: Level;
  // Added to every card the pack creates, so the pack can be found again.
  tag: string;
  words: PackWord[];
};
export type PackStatus = {
  total: number;
  fresh: number;
  present: number;
};

// A pack is turned into the same table a CSV file would give. Importing it
// then uses the one tested path for previews, duplicates and saving, instead
// of a second implementation that could drift from it.
const MAPPING: ColumnMapping = {
  word: 0,
  meaning: 1,
  example: 2,
  tags: 3,
  level: 4,
  type: 5,
  translation: 6,
};

export function packTable(pack: WordPack): ParsedTable {
  return {
    rows: pack.words.map((entry) => [
      entry.word,
      entry.meaning,
      entry.example,
      "",
      pack.level,
      entry.type,
      entry.translation,
    ]),
    separator: ",",
    warnings: [],
    columns: [
      "Word",
      "Meaning",
      "Example",
      "Tags",
      "Level",
      "Type",
      "Sentence translation",
    ],
    globalTags: [pack.tag],
    headerSuggested: false,
    anki: false,
  };
}

export function findPack(id: string): WordPack | undefined {
  return WORD_PACKS.find((pack) => pack.id === id);
}

// What importing the pack would do to this notebook. Cards the learner has
// already (same word and type, or the same word with no type yet) are skipped
// and never changed.
export function planPackImport(data: Notebook, pack: WordPack): TransferPlan {
  return planWordImport(data, packTable(pack), {
    mapping: MAPPING,
    header: false,
    duplicates: "skip",
    tags: "auto",
    matchUntyped: true,
  });
}

export function packStatus(data: Notebook, pack: WordPack): PackStatus {
  const plan = planPackImport(data, pack);
  return {
    total: pack.words.length,
    fresh: plan.added,
    present: plan.skipped,
  };
}

// Plans again against the notebook that is about to be saved, so the cards it
// adds are always checked against the latest collection.
export function applyPackImport(
  data: Notebook,
  pack: WordPack,
  makeId: () => string,
): { data: Notebook; added: number; present: number } {
  const plan = planPackImport(data, pack);
  return {
    data: applyWordImport(data, plan, makeId),
    added: plan.added,
    present: plan.skipped,
  };
}
