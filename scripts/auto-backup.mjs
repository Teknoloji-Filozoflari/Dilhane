// Automatic backups to a folder the person chose (an external disk, a synced
// folder). Every run writes one complete ZIP named dilhane-auto-<UTC
// time>.zip, first under a hidden temporary name so a half-written file can
// never be mistaken for a backup, and then removes the oldest ones beyond the
// number to keep. Only files that match that exact name are ever deleted.
import {
  lstat,
  mkdir,
  readdir,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";
import { writeBackupArchive } from "./backup-archive.mjs";
import { collectBackup } from "./backup-export.mjs";

// Backups from before the app was renamed count, and are cleared, like new ones.
export const AUTO_NAME = /^(?:dilhane|english-desk)-auto-(\d{8})-(\d{6})\.zip$/;
const TEMPORARY = /^\.(?:dilhane|english-desk)-auto-.*\.tmp$/;
const ALL_SECTIONS = ["stories", "words", "grammar", "exams"];
const HOUR = 3_600_000;

const problem = (message, status = 400, cause) =>
  Object.assign(new Error(message), { status, cause });

export const autoBackupName = (date = new Date()) =>
  "dilhane-auto-" +
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "")
    .replace("T", "-") +
  ".zip";

// The time encoded in a backup's name (UTC), or null for any other file.
export function autoBackupTime(name) {
  const match = AUTO_NAME.exec(name);
  if (!match) return null;
  const [, day, clock] = match;
  const time = Date.UTC(
    +day.slice(0, 4),
    +day.slice(4, 6) - 1,
    +day.slice(6, 8),
    +clock.slice(0, 2),
    +clock.slice(2, 4),
    +clock.slice(4, 6),
  );
  return Number.isFinite(time) ? time : null;
}

// Plain-language reasons for the file-system errors a chosen folder can cause.
// The raw message is not shown: it would carry the folder's path.
export function folderProblem(error) {
  const reasons = {
    EACCES: "Bu klasöre yazma izni yok.",
    EPERM: "Bu klasöre yazma izni yok.",
    EROFS: "Bu klasör salt okunur.",
    ENOSPC: "Diskte yer kalmadı.",
    ENOENT: "Klasör bulunamadı; harici disk takılı mı?",
    ENOTDIR: "Bu yol bir klasör değil.",
    EEXIST: "Bu yol bir klasör değil.",
  };
  return reasons[error?.code] ?? "Klasöre yazılamadı.";
}

const isInside = (parent, child) => {
  const path = relative(parent, child);
  return (
    path === "" ||
    (path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path))
  );
};
// The real location of the deepest part of a path that exists, so a link
// inside the root that leads elsewhere is seen before anything is created.
async function deepestExisting(path) {
  for (let current = path; ; current = dirname(current)) {
    try {
      return await realpath(current);
    } catch (error) {
      if (error?.code !== "ENOENT" && error?.code !== "ENOTDIR") throw error;
    }
    if (dirname(current) === current) return current;
  }
}

// Called once when the person picks or changes the folder: creates it if
// needed and proves that a file can be written there. With a root set (a
// server administrator's choice) the folder must lie inside it, and a folder
// outside it is refused before anything is created.
export async function checkBackupFolder(folder, { root = "" } = {}) {
  const outside = () =>
    problem(`Bu sunucuda yedek klasörü yalnızca ${root} içinde olabilir.`);
  try {
    let real = "";
    if (root) {
      if (!isInside(resolve(root), resolve(folder))) throw outside();
      // The administrator's root is created on demand (a fresh volume has none).
      await mkdir(root, { recursive: true });
      real = await realpath(root);
      if (!isInside(real, await deepestExisting(resolve(folder))))
        throw outside();
    }
    await mkdir(folder, { recursive: true });
    if (!(await stat(folder)).isDirectory())
      throw Object.assign(new Error("not a folder"), { code: "ENOTDIR" });
    const probe = join(folder, `.dilhane-write-test-${randomUUID()}`);
    await writeFile(probe, "ok", { flag: "wx" });
    await rm(probe, { force: true });
    if (root && !isInside(real, await realpath(folder))) throw outside();
  } catch (error) {
    if (error?.status) throw error;
    throw problem(folderProblem(error), 400, error);
  }
}

// Removes the oldest automatic backups beyond `keep`, plus temporary files an
// interrupted run left behind. Returns how many backups were deleted.
export async function pruneAutoBackups(folder, keep, now = Date.now()) {
  let names;
  try {
    names = await readdir(folder);
  } catch {
    return 0;
  }
  const regular = async (name) => {
    try {
      return (await lstat(join(folder, name))).isFile();
    } catch {
      return false;
    }
  };
  const backups = [];
  for (const name of names)
    if (AUTO_NAME.test(name) && (await regular(name))) backups.push(name);
  backups.sort((a, b) => autoBackupTime(b) - autoBackupTime(a));
  const stale = backups.slice(keep);
  for (const name of stale) await rm(join(folder, name), { force: true });
  for (const name of names)
    if (TEMPORARY.test(name) && (await regular(name))) {
      const info = await lstat(join(folder, name)).catch(() => null);
      if (info && now - info.mtimeMs > 86_400_000)
        await rm(join(folder, name), { force: true });
    }
  return stale.length;
}

export async function newestAutoBackup(folder) {
  let newest = null;
  try {
    for (const name of await readdir(folder)) {
      const time = autoBackupTime(name);
      if (time !== null && (newest === null || time > newest)) newest = time;
    }
  } catch {
    /* A missing folder just means no backup there yet. */
  }
  return newest;
}

export function createAutoBackup({
  store,
  directory,
  settings,
  log,
  now = () => Date.now(),
  checkEveryMs = 10 * 60_000,
  startDelayMs = 30_000,
  // A server administrator's limit, kept even if an old setting points elsewhere.
  root = "",
}) {
  let running = false;
  let timer = null;
  let first = null;
  let soon = null;
  let lastRevision = null;
  // What the last runs did belongs to one folder; another folder starts clean.
  const fresh = (folder) => ({
    folder,
    lastSuccessAt: null,
    lastFile: "",
    lastBytes: 0,
    lastError: "",
    lastWarning: "",
  });
  let state = fresh("");

  // Backs up the whole notebook once. `scheduled` runs are quiet about an
  // unchanged notebook and an empty one; a person's own request is not.
  async function run({ scheduled = false } = {}) {
    const config = settings.get().autoBackup;
    if (!config.folder) throw problem("Önce bir yedek klasörü seç.", 409);
    if (running) throw problem("Yedekleme zaten sürüyor.", 409);
    if (state.folder !== config.folder) {
      state = fresh(config.folder);
      lastRevision = null;
    }
    running = true;
    let temporary = "";
    try {
      let info;
      try {
        info = await stat(config.folder);
      } catch (error) {
        throw problem(folderProblem(error), 409, error);
      }
      if (!info.isDirectory())
        throw problem("Yedek klasörü bir klasör değil.", 409);
      if (root) {
        try {
          if (!isInside(await realpath(root), await realpath(config.folder)))
            throw problem(
              `Bu sunucuda yedek klasörü yalnızca ${root} içinde olabilir.`,
              409,
            );
        } catch (error) {
          if (error?.status) throw error;
          throw problem(folderProblem(error), 409, error);
        }
      }
      const snapshot = await store.read();
      if (!snapshot.data) {
        if (scheduled) return { skipped: "empty" };
        throw problem("Defter boş; yedeklenecek bir şey yok.", 409);
      }
      let collected;
      state.lastWarning = "";
      try {
        collected = await collectBackup({
          directory,
          data: snapshot.data,
          sections: ALL_SECTIONS,
          includeAudio: config.includeAudio,
        });
      } catch (error) {
        if (error?.code !== "MISSING_AUDIO") throw error;
        // One lost recording must not stop the safety net for everything else.
        state.lastWarning =
          "Bazı ses dosyaları bulunamadığı için bu yedeğe sesler eklenmedi.";
        collected = await collectBackup({
          directory,
          data: snapshot.data,
          sections: ALL_SECTIONS,
          includeAudio: false,
        });
      }
      const started = new Date(now());
      const name = autoBackupName(started);
      temporary = join(config.folder, `.${name}.${randomUUID()}.tmp`);
      await writeBackupArchive(temporary, collected.bundle, collected.files);
      const written = (await stat(temporary)).size;
      await rename(temporary, join(config.folder, name));
      temporary = "";
      await pruneAutoBackups(config.folder, config.keep, now());
      Object.assign(state, {
        lastSuccessAt: started.getTime(),
        lastFile: name,
        lastBytes: written,
        lastError: "",
      });
      lastRevision = snapshot.revision;
      return { file: name, bytes: written, warning: state.lastWarning };
    } catch (error) {
      state.lastError = error?.status
        ? error.message
        : "Yedek alınamadı; ayrıntı için sorun raporuna bak.";
      log?.add("warn", `Otomatik yedek alınamadı: ${error?.message}`);
      throw error;
    } finally {
      if (temporary) await rm(temporary, { force: true }).catch(() => {});
      running = false;
    }
  }

  // Looks whether a backup is due and takes it. Safe to call often.
  async function tick() {
    const config = settings.get().autoBackup;
    if (!config.enabled || !config.folder || running) return null;
    try {
      const last = await newestAutoBackup(config.folder);
      if (last !== null && now() - last < config.everyHours * HOUR) return null;
      // Nothing was saved since the last backup this run made.
      if (last !== null && lastRevision !== null) {
        const snapshot = await store.read();
        if (snapshot.revision === lastRevision) return null;
      }
      const result = await run({ scheduled: true });
      return result.file ? result : null;
    } catch {
      return null; // Already logged and shown in the status.
    }
  }

  const stopTimers = () => {
    clearInterval(timer);
    clearTimeout(first);
    clearTimeout(soon);
    timer = first = soon = null;
  };
  const unsubscribe = settings.subscribe(() => {
    // A changed schedule or folder takes effect right away, not in ten minutes.
    clearTimeout(soon);
    soon = setTimeout(() => void tick(), 1000);
    soon.unref?.();
  });
  return {
    run,
    tick,
    start() {
      if (timer) return;
      timer = setInterval(() => void tick(), checkEveryMs);
      first = setTimeout(() => void tick(), startDelayMs);
      timer.unref?.();
      first.unref?.();
    },
    stop() {
      stopTimers();
      unsubscribe();
    },
    async status() {
      const config = settings.get().autoBackup;
      const last = config.folder ? await newestAutoBackup(config.folder) : null;
      const own = state.folder === config.folder ? state : fresh(config.folder);
      const lastSuccessAt = own.lastSuccessAt ?? last;
      return {
        running,
        lastSuccessAt,
        lastFile: own.lastFile,
        lastBytes: own.lastBytes,
        lastError: own.lastError,
        lastWarning: own.lastWarning,
        // Null while off; "now" while no backup exists yet; otherwise when the
        // interval after the last backup ends.
        nextRunAt:
          config.enabled && config.folder
            ? lastSuccessAt === null
              ? now()
              : Math.max(now(), lastSuccessAt + config.everyHours * HOUR)
            : null,
      };
    },
  };
}
