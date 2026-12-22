import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdir,
  mkdtemp,
  readdir,
  rm,
  stat,
  symlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore } from "../scripts/notebook-store.mjs";
import { readBackupArchive } from "../scripts/backup-archive.mjs";
import { createSettingsStore } from "../scripts/settings.mjs";
import { createServerLog } from "../scripts/diagnostics.mjs";
import {
  autoBackupName,
  autoBackupTime,
  checkBackupFolder,
  createAutoBackup,
  pruneAutoBackups,
} from "../scripts/auto-backup.mjs";
import { notebookFixture } from "./e2e/fixture.mjs";

const HOUR = 3_600_000;
const card = (id, word) => ({
  id,
  word,
  meaning: "anlam",
  type: "noun",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
});

async function withBackup(run, { audio = true } = {}) {
  const root = await mkdtemp(join(tmpdir(), "english-desk-auto-"));
  const directory = join(root, "data");
  const folder = join(root, "yedekler");
  await mkdir(join(directory, "story-audio"), { recursive: true });
  await mkdir(folder);
  const store = createStore(directory);
  const data = notebookFixture();
  data.words = [card("w1", "garden")];
  if (audio) {
    data.stories[0].audioId = "audio-one";
    await writeFile(
      join(directory, "story-audio", "audio-one.mp3"),
      Buffer.from("synthetic-audio"),
    );
  }
  await store.save(data, null);
  const settings = createSettingsStore({ directory, env: {} });
  await settings.update({
    autoBackup: { enabled: true, folder, everyHours: 6, keep: 3 },
  });
  const clock = { time: Date.UTC(2026, 0, 10, 12, 0, 0) };
  const log = createServerLog();
  const backup = createAutoBackup({
    store,
    directory,
    settings,
    log,
    now: () => clock.time,
  });
  try {
    await run({ root, directory, folder, store, settings, clock, backup, log });
  } finally {
    backup.stop();
    store.close();
    await rm(root, { recursive: true, force: true });
  }
}
const names = async (folder) => (await readdir(folder)).sort();

test("backup names carry their UTC time and nothing else matches", () => {
  const name = autoBackupName(new Date("2026-03-04T05:06:07.890Z"));
  assert.equal(name, "dilhane-auto-20260304-050607.zip");
  assert.equal(autoBackupTime(name), Date.UTC(2026, 2, 4, 5, 6, 7));
  assert.equal(
    autoBackupTime("english-desk-auto-20260304-050607.zip"),
    autoBackupTime(name),
    "a backup from before the new name",
  );
  for (const other of [
    "notes.zip",
    "dilhane-auto-2026-03-04.zip",
    "english-desk-auto-20260304-050607.zip.enc",
    "x-english-desk-auto-20260304-050607.zip",
    ".english-desk-auto-20260304-050607.zip.tmp",
  ])
    assert.equal(autoBackupTime(other), null, other);
});

test("a run writes a complete, restorable backup and no temporary files", async () => {
  await withBackup(async ({ folder, backup, root }) => {
    const result = await backup.run();
    assert.equal(result.file, "dilhane-auto-20260110-120000.zip");
    assert.deepEqual(await names(folder), [result.file]);
    const opened = await readBackupArchive(
      join(folder, result.file),
      join(root, "staging"),
    );
    assert.deepEqual(opened.bundle.sections, [
      "stories",
      "words",
      "grammar",
      "exams",
    ]);
    assert.equal(opened.bundle.desks.en.data.words[0].word, "garden");
    assert.equal(
      opened.bundle.desks.en.data.stories[0].title,
      "A quiet morning",
    );
    assert.deepEqual([...opened.audioFiles.keys()], ["audio-one"]);
    const status = await backup.status();
    assert.equal(status.lastFile, result.file);
    assert.equal(status.lastSuccessAt, Date.UTC(2026, 0, 10, 12, 0, 0));
    assert.equal(status.lastError, "");
    assert.equal(status.nextRunAt, Date.UTC(2026, 0, 10, 18, 0, 0));
  });
});

test("audio can be left out of the schedule", async () => {
  await withBackup(async ({ folder, settings, backup, root }) => {
    await settings.update({ autoBackup: { includeAudio: false } });
    const { file } = await backup.run();
    const opened = await readBackupArchive(
      join(folder, file),
      join(root, "staging"),
    );
    assert.equal(opened.audioFiles.size, 0);
  });
});

test("a lost recording does not stop the backup", async () => {
  await withBackup(async ({ directory, folder, backup, root }) => {
    await rm(join(directory, "story-audio", "audio-one.mp3"));
    const result = await backup.run();
    assert.match(result.warning, /ses dosyaları bulunamadığı/);
    const opened = await readBackupArchive(
      join(folder, result.file),
      join(root, "staging"),
    );
    assert.equal(opened.audioFiles.size, 0);
    assert.equal(opened.bundle.desks.en.data.words[0].word, "garden");
    assert.match((await backup.status()).lastWarning, /ses dosyaları/);
  });
});

test("only the oldest automatic backups beyond the limit are removed", async () => {
  await withBackup(async ({ folder, root }) => {
    const mine = [1, 2, 3, 4, 5].map(
      (day) => `english-desk-auto-2026010${day}-000000.zip`,
    );
    for (const name of mine) await writeFile(join(folder, name), name);
    // None of these belong to the schedule and must survive.
    await writeFile(join(folder, "notes.txt"), "keep");
    await writeFile(join(folder, "english-desk-auto-latest.zip"), "keep");
    await writeFile(
      join(folder, "english-desk-auto-20260101-000000.zip.enc"),
      "keep",
    );
    await mkdir(join(folder, "english-desk-auto-20260102-000001.zip"));
    await writeFile(join(root, "outside.zip"), "keep");
    await symlink(
      join(root, "outside.zip"),
      join(folder, "english-desk-auto-20260103-000001.zip"),
    );
    assert.equal(await pruneAutoBackups(folder, 3), 2);
    assert.deepEqual(await names(folder), [
      "english-desk-auto-20260101-000000.zip.enc",
      "english-desk-auto-20260102-000001.zip",
      "english-desk-auto-20260103-000000.zip",
      "english-desk-auto-20260103-000001.zip",
      "english-desk-auto-20260104-000000.zip",
      "english-desk-auto-20260105-000000.zip",
      "english-desk-auto-latest.zip",
      "notes.txt",
    ]);
    assert.equal((await stat(join(root, "outside.zip"))).size, 4);
  });
});

test("backups with the old and the new name are cleared by age together", async () => {
  await withBackup(async ({ folder }) => {
    for (const name of [
      "english-desk-auto-20260101-000000.zip",
      "english-desk-auto-20260104-000000.zip",
      "dilhane-auto-20260102-000000.zip",
      "dilhane-auto-20260105-000000.zip",
    ])
      await writeFile(join(folder, name), name);
    assert.equal(await pruneAutoBackups(folder, 2), 2);
    assert.deepEqual(await names(folder), [
      "dilhane-auto-20260105-000000.zip",
      "english-desk-auto-20260104-000000.zip",
    ]);
  });
});

test("leftover temporary files are cleared once they are a day old", async () => {
  await withBackup(async ({ folder }) => {
    const fresh = ".english-desk-auto-20260110-120000.zip.aaa.tmp";
    const old = ".english-desk-auto-20260101-000000.zip.bbb.tmp";
    await writeFile(join(folder, fresh), "x");
    await writeFile(join(folder, old), "x");
    const longAgo = new Date(Date.now() - 3 * 86_400_000);
    await utimes(join(folder, old), longAgo, longAgo);
    await pruneAutoBackups(folder, 3);
    assert.deepEqual(await names(folder), [fresh]);
  });
});

test("a missing folder is reported and never created by a scheduled run", async () => {
  await withBackup(async ({ root, folder, backup }) => {
    await rm(folder, { recursive: true });
    await assert.rejects(
      backup.run(),
      (error) => error.status === 409 && /bulunamadı/.test(error.message),
    );
    await assert.rejects(stat(folder), { code: "ENOENT" });
    assert.match((await backup.status()).lastError, /bulunamadı/);
    assert.equal(await backup.tick(), null);
    await assert.rejects(stat(folder), { code: "ENOENT" });
    assert.ok(root);
  });
});

test("a run needs a folder and cannot overlap itself", async () => {
  await withBackup(async ({ settings, backup }) => {
    const both = await Promise.allSettled([backup.run(), backup.run()]);
    assert.deepEqual(both.map((item) => item.status).sort(), [
      "fulfilled",
      "rejected",
    ]);
    assert.match(
      both.find((item) => item.status === "rejected").reason.message,
      /zaten sürüyor/,
    );
    await settings.update({ autoBackup: { enabled: false, folder: "" } });
    await assert.rejects(backup.run(), (error) => error.status === 409);
  });
});

test("the schedule takes a backup when due, and only when something changed", async () => {
  await withBackup(async ({ folder, store, settings, clock, backup }) => {
    // Off: nothing happens.
    await settings.update({ autoBackup: { enabled: false } });
    assert.equal(await backup.tick(), null);
    assert.deepEqual(await names(folder), []);
    await settings.update({ autoBackup: { enabled: true } });

    assert.equal(
      (await backup.tick()).file,
      "dilhane-auto-20260110-120000.zip",
    );
    // Too soon.
    clock.time += 3 * HOUR;
    assert.equal(await backup.tick(), null);
    // Due, but the notebook is exactly as it was.
    clock.time += 4 * HOUR;
    assert.equal(await backup.tick(), null);
    assert.equal((await names(folder)).length, 1);
    // Due and changed.
    const current = await store.read();
    await store.save(
      {
        ...current.data.desks.en,
        words: [...current.data.desks.en.words, card("w2", "river")],
      },
      current.revision,
    );
    assert.equal(
      (await backup.tick()).file,
      "dilhane-auto-20260110-190000.zip",
    );
    assert.equal((await names(folder)).length, 2);
  });
});

test("after a restart the schedule counts from the newest backup in the folder", async () => {
  await withBackup(async ({ folder, store, directory, settings, clock }) => {
    await writeFile(join(folder, "english-desk-auto-20260110-110000.zip"), "x");
    const restarted = createAutoBackup({
      store,
      directory,
      settings,
      now: () => clock.time,
    });
    try {
      // One hour old with a six-hour schedule.
      assert.equal(await restarted.tick(), null);
      clock.time += 6 * HOUR;
      assert.ok(await restarted.tick());
    } finally {
      restarted.stop();
    }
  });
});

test("a scheduled run skips an empty notebook; a manual one says so", async () => {
  const root = await mkdtemp(join(tmpdir(), "english-desk-auto-empty-"));
  const directory = join(root, "data");
  const folder = join(root, "yedekler");
  await mkdir(folder, { recursive: true });
  const store = createStore(directory);
  try {
    const settings = createSettingsStore({ directory, env: {} });
    await settings.update({ autoBackup: { enabled: true, folder } });
    const backup = createAutoBackup({ store, directory, settings });
    assert.equal(await backup.tick(), null);
    assert.deepEqual(await names(folder), []);
    await assert.rejects(backup.run(), /Defter boş/);
    backup.stop();
  } finally {
    store.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("a failed run is logged without paths and leaves no half-written file", async () => {
  await withBackup(async ({ folder, directory, backup, log }) => {
    // A story that points at something that is not a file fails the archive.
    await mkdir(join(directory, "story-audio", "audio-one.mp3"), {
      recursive: true,
    }).catch(() => {});
    await rm(join(directory, "story-audio", "audio-one.mp3"), {
      recursive: true,
    });
    await mkdir(join(directory, "story-audio", "audio-one.mp3"));
    await assert.rejects(backup.run());
    assert.deepEqual(
      (await names(folder)).filter((name) => name.endsWith(".tmp")),
      [],
    );
    assert.deepEqual(await names(folder), []);
    assert.match((await backup.status()).lastError, /Yedek alınamadı|boş veya/);
    assert.ok(
      log.lines().some((line) => /Otomatik yedek alınamadı/.test(line.message)),
    );
  });
});

test("choosing a folder creates it, proves it is writable and honours a root", async () => {
  const root = await mkdtemp(join(tmpdir(), "english-desk-folder-"));
  try {
    const fresh = join(root, "a", "b");
    await checkBackupFolder(fresh);
    assert.deepEqual(await readdir(fresh), []);
    const file = join(root, "plain-file");
    await writeFile(file, "x");
    await assert.rejects(
      checkBackupFolder(file),
      (error) => error.status === 400 && /klasör değil/.test(error.message),
    );
    await assert.rejects(
      checkBackupFolder(join(file, "child")),
      (error) => error.status === 400,
    );
    const allowed = join(root, "allowed");
    await mkdir(allowed);
    await checkBackupFolder(join(allowed, "inner"), { root: allowed });
    await assert.rejects(
      checkBackupFolder(fresh, { root: allowed }),
      (error) => error.status === 400 && /yalnızca/.test(error.message),
    );
    // A link inside the root that leads outside it does not escape.
    await symlink(fresh, join(allowed, "link"));
    await assert.rejects(
      checkBackupFolder(join(allowed, "link"), { root: allowed }),
      (error) => error.status === 400,
    );
    await assert.rejects(
      checkBackupFolder(join(allowed, "link", "deeper"), { root: allowed }),
      (error) => error.status === 400,
    );
    assert.deepEqual(await readdir(fresh), []);
    // A folder outside the root is refused before anything is created there.
    const elsewhere = join(root, "elsewhere", "deep");
    await assert.rejects(
      checkBackupFolder(elsewhere, { root: allowed }),
      (error) => error.status === 400 && /yalnızca/.test(error.message),
    );
    await assert.rejects(
      checkBackupFolder(join(allowed, "..", "elsewhere"), { root: allowed }),
      (error) => error.status === 400,
    );
    assert.equal(
      (await readdir(root)).includes("elsewhere"),
      false,
      "nothing is created outside the root",
    );
    // A name that merely starts with two dots is an ordinary folder.
    await checkBackupFolder(join(allowed, "..yedek"), { root: allowed });
    // The root itself is a valid folder.
    await checkBackupFolder(allowed, { root: allowed });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the status never reports another folder's backup or error", async () => {
  await withBackup(async ({ root, folder, settings, clock, backup }) => {
    const first = await backup.run();
    let status = await backup.status();
    assert.equal(status.lastFile, first.file);
    assert.ok(status.lastBytes > 0);

    // A new, empty folder starts clean: nothing was backed up there yet.
    const other = join(root, "baska-klasor");
    await mkdir(other);
    await settings.update({ autoBackup: { folder: other } });
    status = await backup.status();
    assert.equal(status.lastFile, "");
    assert.equal(status.lastBytes, 0);
    assert.equal(status.lastSuccessAt, null);
    // Nothing is there yet, so the next backup is due now, not in six hours.
    assert.equal(status.nextRunAt, clock.time);
    assert.equal(await backup.tick().then((result) => !!result?.file), true);
    assert.equal((await names(other)).length, 1);

    // An error belongs to the folder it happened in.
    await rm(folder, { recursive: true });
    await settings.update({ autoBackup: { folder } });
    await assert.rejects(() => backup.run(), /bulunamadı|klasör/i);
    assert.notEqual((await backup.status()).lastError, "");
    await settings.update({ autoBackup: { folder: other } });
    assert.equal((await backup.status()).lastError, "");
  });
});

test("a scheduled run keeps to the administrator's root", async () => {
  const root = await mkdtemp(join(tmpdir(), "english-desk-root-"));
  const directory = join(root, "data");
  const allowed = join(root, "allowed");
  const outside = join(root, "outside");
  await mkdir(allowed);
  await mkdir(outside);
  const store = createStore(directory);
  await store.save(notebookFixture(), null);
  const settings = createSettingsStore({ directory, env: {} });
  // An old setting from before the root existed points outside it.
  await settings.update({
    autoBackup: { enabled: true, folder: outside, everyHours: 6, keep: 3 },
  });
  const backup = createAutoBackup({
    store,
    directory,
    settings,
    root: allowed,
  });
  try {
    await assert.rejects(
      backup.run(),
      (error) => error.status === 409 && /yalnızca/.test(error.message),
    );
    assert.equal(await backup.tick(), null);
    assert.deepEqual(await readdir(outside), []);
    await settings.update({ autoBackup: { folder: allowed } });
    const result = await backup.run();
    assert.match(result.file, /^dilhane-auto-/);
    assert.equal((await readdir(allowed)).length, 1);
  } finally {
    backup.stop();
    store.close();
    await rm(root, { recursive: true, force: true });
  }
});
