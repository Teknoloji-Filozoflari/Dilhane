// A support report that is safe to attach to an issue: versions, platform,
// sizes and record counts, plus the server's recent error lines. It never
// contains notebook text (words, stories, notes), file names, the data
// folder's path or the user's home directory.
import { existsSync } from "node:fs";
import { readFile, readdir, stat, statfs } from "node:fs/promises";
import os from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Counted by name, so a field added to the notebook later is never reported
// by accident.
const COUNTED = [
  "stories",
  "words",
  "grammar",
  "grammarTopics",
  "storyNotes",
  "exams.tests",
  "exams.attempts",
  "learning.grammarHistory",
  "learning.mistakeHistory",
  "learning.weekly",
];
const SNAPSHOT = /^(\d{13})-[0-9a-f-]{36}\.json$/;

export function summarizeNotebook(data) {
  if (!data || typeof data !== "object") return null;
  const counts = {};
  for (const path of COUNTED) {
    let value = data;
    for (const key of path.split("."))
      value = value && typeof value === "object" ? value[key] : undefined;
    if (Array.isArray(value)) counts[path] = value.length;
  }
  if (data.audioTimings && typeof data.audioTimings === "object")
    counts.audioTimings = Object.keys(data.audioTimings).length;
  return counts;
}

export const summarizeLibrary = (library) =>
  library &&
  Object.fromEntries(
    Object.entries(library.desks).map(([code, desk]) => [
      code,
      summarizeNotebook(desk),
    ]),
  );

// Keeps the last few error lines in memory. Lines hold the route and the
// status, never request bodies or query strings.
export function createServerLog(limit = 300) {
  let lines = [];
  return {
    add(level, message, now = new Date()) {
      lines.push({
        time: now.toISOString(),
        level,
        message: String(message).slice(0, 500),
      });
      if (lines.length > limit) lines = lines.slice(-limit);
    },
    lines: () => lines.slice(),
  };
}

// Replace local paths in a text with neutral markers, longest path first.
export function redactPaths(text, paths) {
  let result = String(text);
  const known = [...paths]
    .filter(([path]) => typeof path === "string" && path.length > 3)
    .sort((a, b) => b[0].length - a[0].length);
  for (const [path, marker] of known) {
    for (const variant of new Set([
      path,
      path.replaceAll("\\", "/"),
      path.replace(/[\\/]+$/, ""),
    ]))
      if (variant.length > 3) result = result.split(variant).join(marker);
  }
  return result;
}

const safe = async (task, fallback = null) => {
  try {
    return await task();
  } catch {
    return fallback;
  }
};
const sizeOf = (file) => safe(async () => (await stat(file)).size);

async function folderSummary(folder, accept = () => true) {
  const names = (await safe(() => readdir(folder), [])).filter(accept);
  let bytes = 0;
  for (const name of names) bytes += (await sizeOf(join(folder, name))) ?? 0;
  return { files: names.length, bytes };
}

export async function dataLayout(directory) {
  const names = await safe(() => readdir(join(directory, "backups")), []);
  const times = names
    .map((name) => Number(SNAPSHOT.exec(name)?.[1] ?? 0))
    .filter(Boolean)
    .sort((a, b) => a - b);
  const snapshots = await folderSummary(join(directory, "backups"), (name) =>
    SNAPSHOT.test(name),
  );
  const disk = await safe(() => statfs(directory));
  return {
    notebookDatabaseBytes: await sizeOf(join(directory, "notebook.sqlite")),
    notebookLogBytes: await sizeOf(join(directory, "notebook.sqlite-wal")),
    legacyNotebookPresent: existsSync(join(directory, "notebook.json")),
    snapshots: {
      ...snapshots,
      oldest: times.length ? new Date(times[0]).toISOString() : null,
      newest: times.length
        ? new Date(times[times.length - 1]).toISOString()
        : null,
    },
    preservedCorruptCopies: names.filter((name) => name.startsWith("corrupt-"))
      .length,
    storyAudio: await folderSummary(join(directory, "story-audio"), (name) =>
      name.endsWith(".mp3"),
    ),
    dictionaryCacheFiles: (
      await folderSummary(join(directory, "dictionary-cache"))
    ).files,
    freeDiskBytes: disk ? Number(disk.bavail) * Number(disk.bsize) : null,
  };
}

async function appVersion() {
  return safe(async () => {
    const file = fileURLToPath(new URL("../package.json", import.meta.url));
    return JSON.parse(await readFile(file, "utf8")).version ?? "unknown";
  }, "unknown");
}

export async function buildDiagnostics({
  directory,
  store,
  log,
  translation = async () => null,
  server = {},
  now = () => new Date(),
}) {
  let notebook = { readable: false, counts: null, error: "" };
  try {
    const current = await store.read();
    notebook = {
      readable: true,
      hasData: current.data !== null,
      counts: summarizeLibrary(current.data),
      error: "",
    };
  } catch (error) {
    notebook.error = String(error?.message ?? error);
  }
  const paths = [
    [directory, "<data>"],
    [os.homedir(), "<home>"],
    [os.tmpdir(), "<tmp>"],
  ];
  const scrub = (text) => redactPaths(text, paths);
  const translationStatus = await safe(translation);
  return {
    report: "English Desk diagnostics",
    privacy:
      "Bu rapor kelime, hikâye veya not metni, dosya adı ya da klasör yolu içermez; yalnızca sürüm, boyut ve kayıt sayıları vardır.",
    generatedAt: now().toISOString(),
    app: {
      version: await appVersion(),
      node: process.version,
      electron: process.versions.electron ?? null,
      platform: os.platform(),
      arch: os.arch(),
      osRelease: os.release(),
      container: existsSync("/.dockerenv"),
      cpus: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
      freeMemoryBytes: os.freemem(),
      uptimeSeconds: Math.round(process.uptime()),
    },
    server: {
      loopbackOnly: server.loopbackOnly ?? null,
      accessProtected: server.accessProtected ?? null,
      offlineMode: server.offlineMode ?? null,
    },
    data: await dataLayout(directory),
    notebook: { ...notebook, error: scrub(notebook.error) },
    translation: translationStatus
      ? {
          ready: !!translationStatus.ready,
          installing: !!translationStatus.installing,
          supported: translationStatus.supported ?? null,
        }
      : null,
    recentLog: (log?.lines() ?? []).map((line) => ({
      ...line,
      message: scrub(line.message),
    })),
  };
}
