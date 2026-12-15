// Small user preferences that live next to the notebook in settings.json:
// the offline switch and the automatic-backup schedule. The file is tiny, so
// it is read once at start and rewritten atomically on every change. A damaged
// file never stops the app; unreadable values fall back to the defaults.
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { isAbsolute, join, normalize, parse } from "node:path";

export const SETTINGS_FILE = "settings.json";
export const EVERY_HOURS = { min: 1, max: 168 };
export const KEEP_COUNT = { min: 1, max: 60 };
export const MAX_FOLDER_LENGTH = 1024;

export const DEFAULT_SETTINGS = Object.freeze({
  offlineMode: false,
  autoBackup: Object.freeze({
    enabled: false,
    folder: "",
    everyHours: 24,
    keep: 7,
    includeAudio: true,
  }),
});

const invalid = (message) => Object.assign(new Error(message), { status: 400 });
const isObject = (value) =>
  !!value && typeof value === "object" && !Array.isArray(value);
const inRange = (value, { min, max }) =>
  Number.isInteger(value) && value >= min && value <= max;
const truthy = (value) => /^(1|true|yes|on)$/i.test(String(value ?? "").trim());

// ENGLISH_DESK_OFFLINE forces the offline switch on, for servers and
// kiosks where the person at the keyboard should not turn it off.
export const offlineForced = (env = process.env) =>
  truthy(env.ENGLISH_DESK_OFFLINE);

// A folder must be an absolute path without control characters. Trailing
// separators are dropped so the same folder is always stored the same way.
export function checkFolder(value) {
  if (typeof value !== "string") throw invalid("Klasör yolu metin olmalı.");
  const text = value.trim();
  if (!text) return "";
  if (text.length > MAX_FOLDER_LENGTH) throw invalid("Klasör yolu çok uzun.");
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(text))
    throw invalid("Klasör yolunda geçersiz karakter var.");
  if (!isAbsolute(text))
    throw invalid("Klasör yolu tam yol olmalı (ör. /home/ad/Yedekler).");
  const normal = normalize(text);
  return normal === parse(normal).root ? normal : normal.replace(/[\\/]+$/, "");
}

// Reads whatever is stored, repairing anything unusable instead of failing.
export function parseSettings(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  const stored = isObject(raw) ? raw : {};
  const backup = isObject(stored.autoBackup) ? stored.autoBackup : {};
  const defaults = DEFAULT_SETTINGS.autoBackup;
  let folder = defaults.folder;
  try {
    folder = checkFolder(backup.folder ?? "");
  } catch {
    /* A bad folder simply turns the schedule off below. */
  }
  return {
    offlineMode: stored.offlineMode === true,
    autoBackup: {
      enabled: backup.enabled === true && !!folder,
      folder,
      everyHours: inRange(backup.everyHours, EVERY_HOURS)
        ? backup.everyHours
        : defaults.everyHours,
      keep: inRange(backup.keep, KEEP_COUNT) ? backup.keep : defaults.keep,
      includeAudio:
        typeof backup.includeAudio === "boolean"
          ? backup.includeAudio
          : defaults.includeAudio,
    },
  };
}

// Applies a partial change from the API. Unlike parseSettings this is strict:
// the person asked for something specific, so a wrong value is an error.
export function applyPatch(current, patch) {
  if (!isObject(patch)) throw invalid("Ayarlar nesne olarak gönderilmeli.");
  for (const key of Object.keys(patch))
    if (!["offlineMode", "autoBackup"].includes(key))
      throw invalid(`Bilinmeyen ayar: ${key}`);
  const next = {
    offlineMode: current.offlineMode,
    autoBackup: { ...current.autoBackup },
  };
  if ("offlineMode" in patch) {
    if (typeof patch.offlineMode !== "boolean")
      throw invalid("Çevrimdışı mod açık veya kapalı olmalı.");
    next.offlineMode = patch.offlineMode;
  }
  if ("autoBackup" in patch) {
    const change = patch.autoBackup;
    if (!isObject(change)) throw invalid("Otomatik yedek ayarı geçersiz.");
    for (const key of Object.keys(change))
      if (
        !["enabled", "folder", "everyHours", "keep", "includeAudio"].includes(
          key,
        )
      )
        throw invalid(`Bilinmeyen otomatik yedek ayarı: ${key}`);
    for (const key of ["enabled", "includeAudio"])
      if (key in change) {
        if (typeof change[key] !== "boolean")
          throw invalid("Otomatik yedek seçenekleri açık veya kapalı olmalı.");
        next.autoBackup[key] = change[key];
      }
    if ("folder" in change) next.autoBackup.folder = checkFolder(change.folder);
    if ("everyHours" in change) {
      if (!inRange(change.everyHours, EVERY_HOURS))
        throw invalid(
          `Yedekleme sıklığı ${EVERY_HOURS.min}–${EVERY_HOURS.max} saat arasında olmalı.`,
        );
      next.autoBackup.everyHours = change.everyHours;
    }
    if ("keep" in change) {
      if (!inRange(change.keep, KEEP_COUNT))
        throw invalid(
          `Saklanacak yedek sayısı ${KEEP_COUNT.min}–${KEEP_COUNT.max} arasında olmalı.`,
        );
      next.autoBackup.keep = change.keep;
    }
    if (next.autoBackup.enabled && !next.autoBackup.folder)
      throw invalid("Otomatik yedek için bir klasör seç.");
  }
  return next;
}

// The offline switch as of right now, read straight from disk. Command-line
// tools and the desktop shell use it so they need no running server.
export function readOfflineMode({ directory, env = process.env }) {
  if (offlineForced(env)) return true;
  try {
    return (
      parseSettings(readFileSync(join(directory, SETTINGS_FILE), "utf8"))
        .offlineMode === true
    );
  } catch {
    return false;
  }
}

export function createSettingsStore({ directory, env = process.env }) {
  const file = join(directory, SETTINGS_FILE);
  let current;
  try {
    current = parseSettings(readFileSync(file, "utf8"));
  } catch {
    current = parseSettings("{}");
  }
  const listeners = new Set();
  let writing = Promise.resolve();

  const view = () => ({
    offlineMode: offlineForced(env) || current.offlineMode,
    autoBackup: { ...current.autoBackup },
    locked: { offlineMode: offlineForced(env) },
  });
  async function persist(value) {
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await mkdir(directory, { recursive: true });
      await writeFile(temporary, JSON.stringify(value, null, 2) + "\n", {
        mode: 0o600,
      });
      await rename(temporary, file);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => {});
      throw Object.assign(new Error("Ayarlar kaydedilemedi."), {
        status: 500,
        cause: error,
      });
    }
  }
  return {
    get: view,
    // What the settings would be after a change, without saving anything.
    preview: (patch) => applyPatch(current, patch),
    async update(patch) {
      if (isObject(patch) && "offlineMode" in patch && offlineForced(env))
        throw Object.assign(
          new Error(
            "Çevrimdışı mod ENGLISH_DESK_OFFLINE ile zorunlu; buradan değiştirilemez.",
          ),
          { status: 409 },
        );
      // Writes run one after another so two quick changes cannot interleave.
      const result = writing.then(async () => {
        const next = applyPatch(current, patch);
        await persist(next);
        current = next;
        return view();
      });
      writing = result.catch(() => {});
      const saved = await result;
      for (const listener of listeners) listener(saved);
      return saved;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
