import type { Notebook, Story } from "./model.ts";

export const BACKUP_SECTIONS = [
  "stories",
  "words",
  "grammar",
  "exams",
] as const;
export type BackupSection = (typeof BACKUP_SECTIONS)[number];
export type RestoreMode = "merge" | "replace";
export const sectionLabels: Record<BackupSection, string> = {
  stories: "Hikâyeler",
  words: "Kelimelerim",
  grammar: "Gramer",
  exams: "Sınavlar",
};
export type StoryReference = Pick<Story, "id" | "title" | "level">;
export type BackupBundle = {
  format: "english-desk-backup";
  version: 1;
  sections: BackupSection[];
  createdAt?: string;
  includeAudio: boolean;
  data: Notebook;
  storyReferences: StoryReference[];
};
export type BackupCounts = Record<BackupSection, number> & {
  notes: number;
  audio: number;
  attempts: number;
};
export type RestoreSummary = {
  added: Record<BackupSection, number>;
  skipped: Record<BackupSection, number>;
  removed: Record<BackupSection, number>;
  notes: number;
  attempts: number;
  detachedLinks: number;
  missingAudio: number;
};
export type RestorePlan = {
  data: Notebook;
  summary: RestoreSummary;
  warnings: string[];
};
export type BackupImport = {
  token?: string;
  // A password-protected backup: nothing is known about it until it is opened.
  locked?: boolean;
  bundle?: BackupBundle;
  sections: BackupSection[];
  counts: BackupCounts;
  warnings: string[];
};
export type BackupOptions = {
  sections: BackupSection[];
  includeAudio: boolean;
  // Web only: protect the downloaded ZIP with a password (at least 8 characters).
  password?: string;
};
export type RestoreOptions = { sections: BackupSection[]; mode: RestoreMode };
export const emptyCounts = (): Record<BackupSection, number> => ({
  stories: 0,
  words: 0,
  grammar: 0,
  exams: 0,
});
export const emptyNotebook = (): Notebook => ({
  version: 1,
  stories: [],
  words: [],
  grammar: [],
  storyNotes: [],
  audioTimings: {},
  exams: { tests: [], attempts: [] },
});
export function checkSections(value: unknown): BackupSection[] {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.some((key) => !BACKUP_SECTIONS.includes(key)) ||
    new Set(value).size !== value.length
  )
    throw Error("En az bir geçerli bölüm seç.");
  return BACKUP_SECTIONS.filter((key) => value.includes(key));
}
