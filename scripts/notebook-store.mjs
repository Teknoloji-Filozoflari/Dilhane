import {
  mkdir,
  readFile,
  readdir,
  rename,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { deskCodes, validateLibrary } from "../src/library.ts";

// The library (one notebook per learned language) lives in
// data/notebook.sqlite. Every list of records (stories,
// words, exam attempts, learning history…) is one table row per record, so a
// save writes only the records that changed. Everything else (version, topics,
// preferences…) is a small "skeleton" document in the meta table. English keeps
// the collection names it always had; other languages are prefixed ("de:words").
//
// A database from before there were several languages holds one notebook; it is
// read as the English desk and rewritten on the first save, after a copy of it
// went to the backups folder. A notebook.json from an even earlier version is read as is, and moved into the
// database on the first save; the original file is kept next to it as
// notebook.pre-sqlite.json.

const COLLECTIONS = [
  ["stories"],
  ["words"],
  ["grammar"],
  ["storyNotes"],
  ["exams", "tests"],
  ["exams", "attempts"],
  ["learning", "grammarHistory"],
  ["learning", "mistakeHistory"],
  ["learning", "weekly"],
];
const nameOf = (path) => path.join(".");
const MARKER = "$records";

// Automatic copies are named `<epoch ms>-<uuid>.json`. Other files in the
// backups folder (for example preserved corrupt notebooks) are never pruned.
const SNAPSHOT = /^(\d{13})-[0-9a-f-]{36}\.json$/;
export const SNAPSHOT_POLICY = { recent: 50, days: 30 };
export const SNAPSHOT_INTERVAL = 10 * 60_000;
const dayKey = (time) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};
// Keep the newest `recent` copies plus the newest copy of each of the last
// `days` calendar days. Returns the names to delete.
export function snapshotsToPrune(
  names,
  now = Date.now(),
  { recent, days } = SNAPSHOT_POLICY,
) {
  const items = names
    .map((name) => ({ name, match: SNAPSHOT.exec(name) }))
    .filter((item) => item.match)
    .map((item) => ({ name: item.name, time: Number(item.match[1]) }))
    .sort((a, b) => b.time - a.time || b.name.localeCompare(a.name));
  const keep = new Set(items.slice(0, recent).map((item) => item.name));
  const seenDays = new Set();
  const oldest = now - days * 86_400_000;
  for (const item of items) {
    if (item.time < oldest) continue;
    const key = dayKey(item.time);
    if (seenDays.has(key)) continue;
    seenDays.add(key);
    keep.add(item.name);
  }
  return items.filter((item) => !keep.has(item.name)).map((item) => item.name);
}

// Split a library into its skeleton and one row list per collection.
export function splitLibrary(library) {
  const rows = new Map();
  const desks = {};
  for (const code of deskCodes(library))
    desks[code] = splitDesk(
      library.desks[code],
      code === "en" ? "" : code + ":",
      rows,
    );
  return { skeleton: JSON.stringify({ version: 2, desks }), rows };
}
function splitDesk(data, prefix, rows) {
  const skeleton = { ...data };
  for (const path of COLLECTIONS) {
    let parent = skeleton;
    for (const key of path.slice(0, -1)) {
      const child = parent[key];
      if (!child || typeof child !== "object" || Array.isArray(child)) {
        parent = null;
        break;
      }
      parent = parent[key] = { ...child };
    }
    const last = path[path.length - 1];
    if (!parent || !Array.isArray(parent[last])) continue;
    const seen = new Set();
    const list = parent[last].map((item, position) => {
      let key = item && typeof item.id === "string" && item.id ? item.id : "";
      if (!key || seen.has(key)) key = `#${position}`;
      seen.add(key);
      return { key, position, body: JSON.stringify(item) };
    });
    rows.set(prefix + nameOf(path), list);
    parent[last] = { [MARKER]: prefix + nameOf(path) };
  }
  return skeleton;
}
// Also joins the single notebook of an older database.
export function joinDocument(skeleton, rows) {
  return JSON.parse(skeleton, (_key, value) =>
    value && typeof value === "object" && typeof value[MARKER] === "string"
      ? [...(rows.get(value[MARKER])?.values() ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((row) => JSON.parse(row.body))
      : value,
  );
}

export function createStore(
  directory,
  { now = Date.now, snapshotInterval = SNAPSHOT_INTERVAL } = {},
) {
  const databaseFile = join(directory, "notebook.sqlite");
  const legacyFile = join(directory, "notebook.json");
  const backups = join(directory, "backups");
  let db = null;
  // Rows as last read or written, so a save can compare without a full read.
  let cache = null;
  let queue = Promise.resolve();
  function enqueue(task) {
    const operation = queue.then(task);
    queue = operation.catch(() => {});
    return operation;
  }
  function open() {
    if (db) return db;
    const handle = new DatabaseSync(databaseFile);
    try {
      handle.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = FULL;
        CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS records (
          collection TEXT NOT NULL,
          key TEXT NOT NULL,
          position INTEGER NOT NULL,
          body TEXT NOT NULL,
          PRIMARY KEY (collection, key)
        );
      `);
    } catch (error) {
      handle.close();
      throw error;
    }
    db = handle;
    return db;
  }
  function close() {
    db?.close();
    db = null;
    cache = null;
  }
  const meta = (key) =>
    open().prepare("SELECT value FROM meta WHERE key = ?").get(key)?.value ??
    null;
  function load() {
    const revision = meta("revision");
    if (cache && cache.revision === revision) return cache;
    const rows = new Map();
    for (const row of open()
      .prepare("SELECT collection, key, position, body FROM records")
      .all()) {
      if (!rows.has(row.collection)) rows.set(row.collection, new Map());
      rows.get(row.collection).set(row.key, {
        position: row.position,
        body: row.body,
      });
    }
    cache = { revision, skeleton: meta("skeleton"), rows };
    return cache;
  }
  // The database counts only once a first save has completed, so an
  // interrupted migration still reads the original notebook.json.
  const databaseReady = () =>
    existsSync(databaseFile) && load().revision !== null;
  async function readStored() {
    if (databaseReady()) {
      const state = load();
      if (state.skeleton === null) return { stored: null, revision: null };
      return {
        stored: joinDocument(state.skeleton, state.rows),
        revision: state.revision,
      };
    }
    try {
      const raw = await readFile(legacyFile, "utf8");
      return {
        stored: JSON.parse(raw),
        revision: createHash("sha256").update(raw).digest("hex"),
      };
    } catch (error) {
      if (error.code === "ENOENT") return { stored: null, revision: null };
      throw error;
    }
  }
  // `single` is the notebook as stored by a version that knew one language.
  async function readCurrent() {
    const { stored, revision } = await readStored();
    if (stored === null) return { data: null, revision, single: null };
    return {
      data: validateLibrary(stored),
      revision,
      single: stored.version === 2 ? null : stored,
    };
  }
  async function read() {
    const { data, revision } = await readCurrent();
    return { data, revision };
  }
  // What a second device asks now and then, so it must not read the notebook.
  async function revision() {
    return databaseReady() ? load().revision : (await read()).revision;
  }
  function writeDatabase(checked) {
    const handle = open();
    const state = load();
    const next = splitLibrary(checked);
    const revision = randomUUID();
    const insert = handle.prepare(
      "INSERT INTO records (collection, key, position, body) VALUES (?, ?, ?, ?)",
    );
    const change = handle.prepare(
      "UPDATE records SET position = ?, body = ? WHERE collection = ? AND key = ?",
    );
    const remove = handle.prepare(
      "DELETE FROM records WHERE collection = ? AND key = ?",
    );
    const setMeta = handle.prepare(
      "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    );
    handle.exec("BEGIN IMMEDIATE");
    try {
      for (const collection of new Set([
        ...state.rows.keys(),
        ...next.rows.keys(),
      ])) {
        const before = state.rows.get(collection) ?? new Map();
        const after = next.rows.get(collection) ?? [];
        const kept = new Set();
        for (const row of after) {
          kept.add(row.key);
          const old = before.get(row.key);
          if (!old) insert.run(collection, row.key, row.position, row.body);
          else if (old.position !== row.position || old.body !== row.body)
            change.run(row.position, row.body, collection, row.key);
        }
        for (const key of before.keys())
          if (!kept.has(key)) remove.run(collection, key);
      }
      if (state.skeleton !== next.skeleton)
        setMeta.run("skeleton", next.skeleton);
      setMeta.run("revision", revision);
      handle.exec("COMMIT");
    } catch (error) {
      handle.exec("ROLLBACK");
      cache = null;
      throw error;
    }
    cache = {
      revision,
      skeleton: next.skeleton,
      rows: new Map(
        [...next.rows].map(([collection, list]) => [
          collection,
          new Map(
            list.map((row) => [
              row.key,
              { position: row.position, body: row.body },
            ]),
          ),
        ]),
      ),
    };
    return { data: checked, revision };
  }
  async function snapshotNames() {
    try {
      return await readdir(backups);
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }
  // Keep a JSON copy of the notebook before it changes: always before a
  // restore or migration, otherwise at most once per `snapshotInterval`.
  async function snapshot(data, force) {
    const names = await snapshotNames();
    const newest = Math.max(
      0,
      ...names.map((name) => Number(SNAPSHOT.exec(name)?.[1] ?? 0)),
    );
    if (!force && now() - newest < snapshotInterval) return;
    await mkdir(backups, { recursive: true });
    await writeFile(
      join(backups, `${now()}-${randomUUID()}.json`),
      JSON.stringify(data, null, 2) + "\n",
      { flag: "wx", flush: true },
    );
    try {
      for (const name of snapshotsToPrune(await snapshotNames(), now()))
        await unlink(join(backups, name)).catch(() => {});
    } catch {
      // Pruning is housekeeping; it must never fail a successful save.
    }
  }
  async function retireLegacyFile() {
    if (!existsSync(legacyFile)) return;
    let target = join(directory, "notebook.pre-sqlite.json");
    if (existsSync(target))
      target = join(directory, `notebook.pre-sqlite-${now()}.json`);
    await rename(legacyFile, target);
  }
  async function write(checked, current, force = false) {
    await mkdir(directory, { recursive: true });
    const migrating = existsSync(legacyFile) && !databaseReady();
    // The copy made before the format changes keeps the old format, so the
    // version that wrote it can still open it.
    if (current.single) await snapshot(current.single, true);
    else if (current.data) await snapshot(current.data, force);
    const result = writeDatabase(checked);
    if (migrating) await retireLegacyFile();
    return result;
  }
  function conflict() {
    const error = new Error(
      "Kayıtlar başka bir pencerede değişti. Sayfayı yenileyip tekrar dene.",
    );
    error.status = 409;
    return error;
  }
  // `force` keeps a copy even inside the snapshot interval; restores use it.
  function update(expectedRevision, updater, { force = false } = {}) {
    return enqueue(async () => {
      const current = await readCurrent();
      if (current.revision !== expectedRevision) throw conflict();
      const next = await updater(current.data);
      const checked = validateLibrary(
        // A single notebook (a page of an older version that is still open, a
        // script) speaks for the English desk only.
        next?.version === 2 || !current.data
          ? next
          : { version: 2, desks: { ...current.data.desks, en: next } },
      );
      return write(checked, current, force);
    });
  }
  function save(data, expectedRevision, options) {
    return update(expectedRevision, () => data, options);
  }
  async function listSnapshots() {
    const list = [];
    for (const name of await snapshotNames()) {
      const match = SNAPSHOT.exec(name);
      if (!match) continue;
      try {
        const info = await stat(join(backups, name));
        if (!info.isFile()) continue;
        list.push({
          id: name.slice(0, -5),
          createdAt: new Date(Number(match[1])).toISOString(),
          size: info.size,
        });
      } catch {
        // A copy pruned between readdir and stat is simply not listed.
      }
    }
    return list.sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    );
  }
  // Move an unreadable notebook out of the way without deleting it.
  async function preserveCorrupt() {
    let databaseInUse;
    try {
      databaseInUse = databaseReady();
    } catch {
      databaseInUse = true; // the database file itself is unreadable
    }
    close();
    await mkdir(backups, { recursive: true });
    const stamp = `corrupt-${now()}-${randomUUID()}`;
    if (databaseInUse) {
      for (const suffix of ["", "-wal", "-shm"])
        if (existsSync(databaseFile + suffix))
          await rename(
            databaseFile + suffix,
            join(backups, `${stamp}.sqlite${suffix}`),
          );
    } else if (existsSync(legacyFile))
      await rename(legacyFile, join(backups, `${stamp}.json`));
  }
  // Replace the notebook with an automatic copy. The current notebook is kept
  // as a new automatic copy first, so the step can be undone. When the current
  // notebook cannot be read at all, it is preserved as `backups/corrupt-…`.
  function restoreSnapshot(id, expectedRevision) {
    return enqueue(async () => {
      const name = `${id}.json`;
      if (typeof id !== "string" || !SNAPSHOT.test(name))
        throw Object.assign(new Error("Otomatik kopya bulunamadı."), {
          status: 404,
        });
      let checked;
      try {
        checked = validateLibrary(
          JSON.parse(await readFile(join(backups, name), "utf8")),
        );
      } catch (error) {
        if (error.code === "ENOENT")
          throw Object.assign(new Error("Otomatik kopya bulunamadı."), {
            status: 404,
          });
        throw new Error("Bu otomatik kopya okunamıyor; başka bir kopya seç.", {
          cause: error,
        });
      }
      let current;
      try {
        current = await readCurrent();
      } catch {
        await preserveCorrupt();
        await mkdir(directory, { recursive: true });
        return writeDatabase(checked);
      }
      if (current.revision !== expectedRevision) throw conflict();
      // A language started after the copy was made has nothing to go back to,
      // so it stays as it is.
      return write(
        validateLibrary({
          version: 2,
          desks: { ...current.data?.desks, ...checked.desks },
        }),
        current,
        true,
      );
    });
  }
  return {
    read,
    revision,
    save,
    update,
    listSnapshots,
    restoreSnapshot,
    close,
  };
}
