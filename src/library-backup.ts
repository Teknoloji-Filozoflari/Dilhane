import {
  backupCounts,
  checkSections,
  emptyNotebook,
  makeBackup,
  parseBackup,
  planRestore,
  BACKUP_SECTIONS,
  type BackupCounts,
  type BackupOptions,
  type BackupSection,
  type LibraryBackup,
  type LibraryRestoreOptions,
  type LibraryRestorePlan,
  type RestoreSummary,
} from "./backup-core.ts";
import { isLanguage, LANGUAGES, type LanguageCode } from "./languages.ts";
import { deskCodes, withDesk, type Library } from "./library.ts";

// A backup holds every language. Each desk is packed, checked and restored by
// the single-notebook rules in backup-core.ts and backup-restore.ts.

export function makeLibraryBackup(
  library: Library,
  options: BackupOptions,
): LibraryBackup {
  const sections = checkSections(options.sections);
  const desks: LibraryBackup["desks"] = {};
  for (const code of deskCodes(library)) {
    const { data, storyReferences } = makeBackup(library.desks[code]!, options);
    desks[code] = { data, storyReferences };
  }
  return {
    format: "english-desk-backup",
    version: 2,
    sections,
    createdAt: new Date().toISOString(),
    includeAudio: sections.includes("stories") && options.includeAudio,
    desks,
  };
}

export const backupLanguages = (backup: LibraryBackup): LanguageCode[] =>
  deskCodes({
    version: 2,
    desks: Object.fromEntries(
      Object.entries(backup.desks).map(([code, desk]) => [code, desk.data]),
    ),
  });

export function libraryCounts(
  backup: LibraryBackup,
  audioIds?: string[],
): Partial<Record<LanguageCode, BackupCounts>> {
  return Object.fromEntries(
    backupLanguages(backup).map((code) => [
      code,
      backupCounts(backup.desks[code]!.data, backup.sections, audioIds),
    ]),
  );
}

// Everything that was ever exported opens: today's backups, a stored library
// (an automatic copy), and the single-language files from before, which are
// English.
export function parseLibraryBackup(
  value: unknown,
  references: unknown = [],
): LibraryBackup {
  const source = value as Record<string, unknown> | null;
  if (!source || typeof source !== "object" || source.version !== 2) {
    const { data, storyReferences, ...bundle } = parseBackup(value, references);
    return { ...bundle, version: 2, desks: { en: { data, storyReferences } } };
  }
  const modern = source.format === "english-desk-backup";
  if (source.format !== undefined && !modern)
    throw Error("Yedek biçimi desteklenmiyor.");
  const sections: BackupSection[] = modern
    ? checkSections(source.sections)
    : [...BACKUP_SECTIONS];
  const stored = source.desks as Record<string, Record<string, unknown>>;
  if (!stored || typeof stored !== "object" || Array.isArray(stored))
    throw Error("Yedek içeriği geçersiz.");
  const codes = Object.keys(stored);
  if (!codes.length) throw Error("Yedekte hiç dil yok.");
  if (!codes.every(isLanguage))
    throw Error("Yedekte bu sürümün tanımadığı bir dil var.");
  const desks: LibraryBackup["desks"] = {};
  for (const code of codes as LanguageCode[]) {
    const desk = stored[code];
    if (!desk || typeof desk !== "object")
      throw Error("Yedek içeriği geçersiz.");
    const { data, storyReferences } = parseBackup({
      format: "english-desk-backup",
      version: 1,
      sections,
      data: modern ? desk.data : desk,
      storyReferences: modern ? desk.storyReferences : [],
    });
    desks[code] = { data, storyReferences };
  }
  return {
    format: "english-desk-backup",
    version: 2,
    sections,
    includeAudio: modern ? source.includeAudio === true : true,
    desks,
    ...(typeof source.createdAt === "string"
      ? { createdAt: source.createdAt }
      : {}),
  };
}

function addSummaries(a: RestoreSummary, b: RestoreSummary): RestoreSummary {
  const rows = (key: "added" | "skipped" | "removed") =>
    Object.fromEntries(
      BACKUP_SECTIONS.map((section) => [
        section,
        a[key][section] + b[key][section],
      ]),
    ) as Record<BackupSection, number>;
  return {
    added: rows("added"),
    skipped: rows("skipped"),
    removed: rows("removed"),
    notes: a.notes + b.notes,
    attempts: a.attempts + b.attempts,
    detachedLinks: a.detachedLinks + b.detachedLinks,
    missingAudio: a.missingAudio + b.missingAudio,
  };
}

// Languages that were not chosen, or are not in the backup, stay as they are.
export function planLibraryRestore(
  current: Library | null,
  backup: LibraryBackup,
  options: LibraryRestoreOptions,
  audioIds?: string[],
): LibraryRestorePlan {
  const { languages } = options;
  if (
    !Array.isArray(languages) ||
    !languages.length ||
    new Set(languages).size !== languages.length ||
    !languages.every((code) => isLanguage(code) && backup.desks[code])
  )
    throw Error("En az bir dil seç.");
  let data: Library = current ?? { version: 2, desks: {} };
  let summary: RestoreSummary | null = null;
  const warnings: string[] = [];
  for (const code of languages) {
    const plan = planRestore(
      data.desks[code] ?? emptyNotebook(),
      {
        format: "english-desk-backup",
        version: 1,
        sections: backup.sections,
        includeAudio: backup.includeAudio,
        ...backup.desks[code]!,
      },
      options,
      audioIds,
    );
    data = withDesk(data, code, plan.data);
    summary = summary ? addSummaries(summary, plan.summary) : plan.summary;
    warnings.push(
      ...plan.warnings.map((warning) =>
        languages.length > 1 ? `${LANGUAGES[code].name}: ${warning}` : warning,
      ),
    );
  }
  return { data, summary: summary!, warnings };
}
