import { validateNotebook, type Notebook } from "./model.ts";
import {
  BACKUP_SECTIONS,
  emptyNotebook,
  checkSections,
  type BackupSection,
  type StoryReference,
  type BackupBundle,
  type BackupCounts,
  type BackupOptions,
} from "./backup-types.ts";

export * from "./backup-types.ts";
export { planRestore } from "./backup-restore.ts";

// Untrusted input: each field is validated by the caller right after.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseRecord = Record<string, any>;
const record = (value: unknown): LooseRecord => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Yedek içeriği geçersiz.");
  return value as LooseRecord;
};
export function backupCounts(
  data: Notebook,
  sections: BackupSection[] = [...BACKUP_SECTIONS],
  audioIds?: string[],
): BackupCounts {
  return {
    stories: sections.includes("stories") ? data.stories.length : 0,
    words: sections.includes("words") ? data.words.length : 0,
    grammar: sections.includes("grammar") ? data.grammar.length : 0,
    exams: sections.includes("exams") ? (data.exams?.tests.length ?? 0) : 0,
    notes: sections.includes("stories") ? (data.storyNotes?.length ?? 0) : 0,
    attempts: sections.includes("exams")
      ? (data.exams?.attempts.length ?? 0)
      : 0,
    audio: sections.includes("stories")
      ? new Set(
          data.stories
            .map((s) => s.audioId)
            .filter((id) => id && (!audioIds || audioIds.includes(id))),
        ).size
      : 0,
  };
}
export function makeBackup(
  data: Notebook,
  options: BackupOptions,
): BackupBundle {
  const checked = validateNotebook(data),
    sections = checkSections(options.sections);
  const result = emptyNotebook();
  if (sections.includes("stories")) {
    result.stories = checked.stories;
    result.storyNotes = checked.storyNotes;
    result.audioTimings = checked.audioTimings;
  }
  if (sections.includes("words")) {
    result.words = checked.words;
    if (checked.studyPreferences !== undefined)
      result.studyPreferences = checked.studyPreferences;
  }
  if (sections.includes("grammar")) {
    result.grammar = checked.grammar;
    if (checked.hiddenGrammarTopics !== undefined)
      result.hiddenGrammarTopics = checked.hiddenGrammarTopics;
    if (checked.grammarTopics !== undefined)
      result.grammarTopics = checked.grammarTopics;
  }
  if (sections.includes("exams"))
    result.exams = checked.exams ?? { tests: [], attempts: [] };
  if (
    checked.learning !== undefined &&
    (sections.includes("grammar") || sections.includes("exams"))
  ) {
    result.learning = {
      grammarHistory: sections.includes("grammar")
        ? checked.learning.grammarHistory
        : [],
      mistakeHistory: sections.includes("exams")
        ? checked.learning.mistakeHistory
        : [],
      weekly:
        sections.includes("grammar") && sections.includes("exams")
          ? checked.learning.weekly
          : [],
    };
  }
  const linked = new Set(
    result.words.flatMap((w) => [
      w.storyId,
      ...(w.storyIds ?? []),
      ...(w.contexts ?? []).map((context) => context.storyId),
    ]),
  );
  return {
    format: "english-desk-backup",
    version: 1,
    sections,
    createdAt: new Date().toISOString(),
    includeAudio: sections.includes("stories") && options.includeAudio,
    data: result,
    storyReferences: checked.stories
      .filter((s) => linked.has(s.id))
      .map(({ id, title, level }) => ({ id, title, level })),
  };
}

// Validate partial and historical exports against temporary story references, without
// importing placeholder stories into the user's library.
export function parseBackup(
  value: unknown,
  referenceValue: unknown = [],
): BackupBundle {
  const source = record(value);
  if (source.version !== undefined && source.version !== 1)
    throw Error("Bu yedek sürümü desteklenmiyor.");
  const modern = source.format === "english-desk-backup";
  if (source.format !== undefined && !modern)
    throw Error("Yedek biçimi desteklenmiyor.");
  const payload = modern ? record(source.data) : source;
  const sections = modern
    ? checkSections(source.sections)
    : checkSections(
        BACKUP_SECTIONS.filter(
          (key) =>
            Object.hasOwn(payload, key) ||
            (key === "exams" && Object.hasOwn(payload, "tests")),
        ),
      );
  const raw = { ...emptyNotebook(), ...payload } as Notebook;
  if (
    !Array.isArray(raw.stories) ||
    !Array.isArray(raw.words) ||
    raw.stories.length > 10000 ||
    raw.words.length > 10000
  )
    throw Error("Yedekteki kayıt listesi geçersiz.");
  if (sections.includes("exams") && Object.hasOwn(payload, "tests"))
    raw.exams = {
      tests: payload.tests,
      attempts: payload.attempts ?? [],
      ...(payload.topics !== undefined ? { topics: payload.topics } : {}),
    };
  for (const key of BACKUP_SECTIONS) {
    if (sections.includes(key)) continue;
    if (key === "exams") raw.exams = { tests: [], attempts: [] };
    else raw[key] = [];
  }
  if (!sections.includes("words")) delete raw.studyPreferences;
  if (!sections.includes("grammar")) {
    delete raw.grammarTopics;
    delete raw.hiddenGrammarTopics;
  }
  if (!sections.includes("stories")) {
    raw.storyNotes = [];
    raw.audioTimings = {};
  }
  const refSource = modern ? (source.storyReferences ?? []) : referenceValue;
  if (!Array.isArray(refSource) || refSource.length > 10000)
    throw Error("Hikâye bağlantı listesi geçersiz.");
  const references: StoryReference[] = refSource.map((value) => {
    const row = record(value);
    if (
      ["id", "title", "level"].some(
        (key) => typeof row[key] !== "string" || row[key].length > 500,
      ) ||
      !row.id.trim()
    )
      throw Error("Hikâye bağlantısı geçersiz.");
    return { id: row.id, title: row.title, level: row.level };
  });
  if (new Set(references.map((r) => r.id)).size !== references.length)
    throw Error("Tekrarlanan hikâye bağlantısı.");
  const known = new Set(raw.stories.map((s) => s.id));
  const referenceMap = new Map(references.map((r) => [r.id, r]));
  for (const word of raw.words) {
    if (
      !word ||
      typeof word.storyId !== "string" ||
      (word.storyIds !== undefined &&
        (!Array.isArray(word.storyIds) ||
          word.storyIds.length > 1000 ||
          word.storyIds.some(
            (id) => typeof id !== "string" || !id.trim() || id.length > 500,
          )))
    )
      throw Error("Kelimenin hikâye bağlantısı geçersiz.");
    for (const id of [
      word.storyId,
      ...(word.storyIds ?? []),
      ...(word.contexts
        ? (Array.isArray(word.contexts) ? word.contexts : []).map(
            (context) => context?.storyId,
          )
        : []),
    ].filter(Boolean)) {
      if (typeof id !== "string")
        throw Error("Kelime bağlamının hikâye bağlantısı geçersiz.");
      if (!known.has(id) && !referenceMap.has(id))
        referenceMap.set(id, { id, title: "", level: "" });
    }
  }
  const placeholders = [...referenceMap.values()]
    .filter((r) => !known.has(r.id))
    .map((r) => ({
      ...r,
      title: r.title || "Hikâye referansı",
      text: "Hikâye referansı",
      read: false,
    }));
  const checked = validateNotebook({
    ...raw,
    stories: [...raw.stories, ...placeholders],
  });
  return {
    format: "english-desk-backup",
    version: 1,
    sections,
    includeAudio: modern ? source.includeAudio === true : true,
    data: {
      ...checked,
      stories: checked.stories.filter((s) => known.has(s.id)),
    },
    storyReferences: [...referenceMap.values()],
    ...(typeof source.createdAt === "string"
      ? { createdAt: source.createdAt }
      : {}),
  };
}
