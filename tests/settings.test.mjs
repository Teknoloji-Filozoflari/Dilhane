import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DEFAULT_SETTINGS,
  applyPatch,
  checkFolder,
  createSettingsStore,
  offlineForced,
  parseSettings,
  readOfflineMode,
} from "../scripts/settings.mjs";

async function inFolder(run) {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-settings-"));
  try {
    await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
const rejects = (action, status = 400) =>
  assert.throws(action, (error) => error.status === status);

test("a missing or damaged file gives the defaults", async () => {
  await inFolder(async (directory) => {
    assert.deepEqual(
      createSettingsStore({ directory, env: {} }).get().autoBackup,
      DEFAULT_SETTINGS.autoBackup,
    );
    await writeFile(join(directory, "settings.json"), "{ not json");
    const store = createSettingsStore({ directory, env: {} });
    assert.equal(store.get().offlineMode, false);
    assert.equal(store.get().autoBackup.enabled, false);
  });
});

test("unusable stored values are repaired one by one", () => {
  const repaired = parseSettings(
    JSON.stringify({
      offlineMode: "yes",
      extra: 1,
      autoBackup: {
        enabled: true,
        folder: "relative/path",
        everyHours: 0,
        keep: 1000,
        includeAudio: "no",
      },
    }),
  );
  assert.equal(repaired.offlineMode, false);
  assert.deepEqual(repaired.autoBackup, DEFAULT_SETTINGS.autoBackup);
  const kept = parseSettings(
    JSON.stringify({
      offlineMode: true,
      autoBackup: {
        enabled: true,
        folder: "/srv/backups/",
        everyHours: 6,
        keep: 3,
        includeAudio: false,
      },
    }),
  );
  assert.deepEqual(kept, {
    offlineMode: true,
    autoBackup: {
      enabled: true,
      folder: "/srv/backups",
      everyHours: 6,
      keep: 3,
      includeAudio: false,
    },
  });
  assert.equal(parseSettings("[]").offlineMode, false);
  assert.equal(parseSettings("null").autoBackup.keep, 7);
});

test("folders must be absolute, clean paths", () => {
  assert.equal(
    checkFolder("  /home/user/Yedekler///  "),
    "/home/user/Yedekler",
  );
  assert.equal(checkFolder("/"), "/");
  assert.equal(checkFolder("/a/../b"), "/b");
  assert.equal(checkFolder("   "), "");
  rejects(() => checkFolder("Yedekler"));
  rejects(() => checkFolder("../up"));
  rejects(() => checkFolder("/tmp/a\u0000b"));
  rejects(() => checkFolder("/tmp/a\nb"));
  rejects(() => checkFolder("/" + "x".repeat(1100)));
  rejects(() => checkFolder(42));
});

test("patches are strict and leave other values alone", () => {
  const base = parseSettings("{}");
  const on = applyPatch(base, { offlineMode: true });
  assert.equal(on.offlineMode, true);
  assert.deepEqual(on.autoBackup, base.autoBackup);
  const scheduled = applyPatch(base, {
    autoBackup: { enabled: true, folder: "/data/yedek", everyHours: 12 },
  });
  assert.deepEqual(scheduled.autoBackup, {
    enabled: true,
    folder: "/data/yedek",
    everyHours: 12,
    keep: 7,
    includeAudio: true,
  });
  rejects(() => applyPatch(base, { theme: "dark" }));
  rejects(() => applyPatch(base, null));
  rejects(() => applyPatch(base, []));
  rejects(() => applyPatch(base, { offlineMode: "true" }));
  rejects(() => applyPatch(base, { autoBackup: [] }));
  rejects(() => applyPatch(base, { autoBackup: { secret: 1 } }));
  rejects(() => applyPatch(base, { autoBackup: { enabled: "on" } }));
  rejects(() => applyPatch(base, { autoBackup: { everyHours: 0 } }));
  rejects(() => applyPatch(base, { autoBackup: { everyHours: 24.5 } }));
  rejects(() => applyPatch(base, { autoBackup: { everyHours: 169 } }));
  rejects(() => applyPatch(base, { autoBackup: { keep: 0 } }));
  rejects(() => applyPatch(base, { autoBackup: { keep: 61 } }));
  rejects(() => applyPatch(base, { autoBackup: { enabled: true } }));
  rejects(() => applyPatch(scheduled, { autoBackup: { folder: "" } }));
  // Turning the schedule off may clear the folder.
  assert.equal(
    applyPatch(scheduled, { autoBackup: { enabled: false, folder: "" } })
      .autoBackup.folder,
    "",
  );
  // The input object is never modified.
  assert.equal(base.offlineMode, false);
});

test("changes are saved atomically and survive a restart", async () => {
  await inFolder(async (directory) => {
    const store = createSettingsStore({ directory, env: {} });
    const seen = [];
    const stop = store.subscribe((value) => seen.push(value.offlineMode));
    const saved = await store.update({ offlineMode: true });
    assert.equal(saved.offlineMode, true);
    assert.deepEqual(seen, [true]);
    stop();
    await store.update({ offlineMode: false });
    assert.deepEqual(seen, [true]);
    await store.update({
      offlineMode: true,
      autoBackup: { enabled: true, folder: "/tmp/yedek", keep: 4 },
    });
    assert.deepEqual(await readdir(directory), ["settings.json"]);
    if (process.platform !== "win32")
      assert.equal(
        (await stat(join(directory, "settings.json"))).mode & 0o777,
        0o600,
      );
    const reopened = createSettingsStore({ directory, env: {} }).get();
    assert.equal(reopened.offlineMode, true);
    assert.equal(reopened.autoBackup.keep, 4);
    assert.equal(
      JSON.parse(await readFile(join(directory, "settings.json"), "utf8"))
        .autoBackup.folder,
      "/tmp/yedek",
    );
  });
});

test("a rejected change writes nothing and keeps the old value", async () => {
  await inFolder(async (directory) => {
    const store = createSettingsStore({ directory, env: {} });
    await store.update({ autoBackup: { keep: 5 } });
    await assert.rejects(
      store.update({ autoBackup: { keep: 500 } }),
      (error) => error.status === 400,
    );
    assert.equal(store.get().autoBackup.keep, 5);
    assert.deepEqual(await readdir(directory), ["settings.json"]);
  });
});

test("two quick changes both apply, in order", async () => {
  await inFolder(async (directory) => {
    const store = createSettingsStore({ directory, env: {} });
    await Promise.all([
      store.update({ offlineMode: true }),
      store.update({ autoBackup: { keep: 3 } }),
      store.update({ autoBackup: { everyHours: 6 } }),
    ]);
    const now = store.get();
    assert.equal(now.offlineMode, true);
    assert.equal(now.autoBackup.keep, 3);
    assert.equal(now.autoBackup.everyHours, 6);
  });
});

test("ENGLISH_DESK_OFFLINE forces the offline switch on", async () => {
  await inFolder(async (directory) => {
    for (const value of ["1", "true", "YES", " on "])
      assert.equal(offlineForced({ ENGLISH_DESK_OFFLINE: value }), true);
    for (const value of ["", "0", "false", undefined])
      assert.equal(offlineForced({ ENGLISH_DESK_OFFLINE: value }), false);
    const forced = createSettingsStore({
      directory,
      env: { ENGLISH_DESK_OFFLINE: "1" },
    });
    assert.deepEqual(
      [forced.get().offlineMode, forced.get().locked.offlineMode],
      [true, true],
    );
    await assert.rejects(
      forced.update({ offlineMode: false }),
      (error) => error.status === 409,
    );
    // Other settings still change.
    assert.equal(
      (await forced.update({ autoBackup: { keep: 2 } })).autoBackup.keep,
      2,
    );
    // The stored value is untouched, so lifting the override restores it.
    assert.equal(
      createSettingsStore({ directory, env: {} }).get().offlineMode,
      false,
    );
  });
});

test("readOfflineMode reads the current file without a server", async () => {
  await inFolder(async (directory) => {
    assert.equal(readOfflineMode({ directory, env: {} }), false);
    await createSettingsStore({ directory, env: {} }).update({
      offlineMode: true,
    });
    assert.equal(readOfflineMode({ directory, env: {} }), true);
    assert.equal(
      readOfflineMode({ directory: join(directory, "none"), env: {} }),
      false,
    );
    assert.equal(
      readOfflineMode({
        directory: join(directory, "none"),
        env: { ENGLISH_DESK_OFFLINE: "true" },
      }),
      true,
    );
  });
});

test("a write failure is reported and the old value stays", async () => {
  await inFolder(async (directory) => {
    // A file where the folder should be makes every write fail.
    const blocked = join(directory, "blocked");
    await writeFile(blocked, "x");
    const store = createSettingsStore({ directory: blocked, env: {} });
    await assert.rejects(
      store.update({ offlineMode: true }),
      (error) => error.status === 500 && /kaydedilemedi/.test(error.message),
    );
    assert.equal(store.get().offlineMode, false);
  });
});
