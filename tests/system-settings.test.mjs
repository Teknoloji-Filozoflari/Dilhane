import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { mkdtemp, mkdir, readdir, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNotebookServer } from "../scripts/serve.mjs";
import { createDictionaryService } from "../scripts/dictionary.mjs";
import { createSettingsStore } from "../scripts/settings.mjs";
import { notebookFixture } from "./e2e/fixture.mjs";

async function withServer(run, { env = {}, ...options } = {}) {
  const root = await mkdtemp(join(tmpdir(), "english-desk-settings-api-"));
  const directory = join(root, "data");
  await mkdir(directory);
  const port = await new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  const origin = `http://127.0.0.1:${port}`;
  const settings = createSettingsStore({ directory, env });
  let lookups = 0;
  const server = createNotebookServer({
    directory,
    port,
    origins: [origin],
    settings,
    lookup: createDictionaryService({
      directory: join(root, "cache"),
      fetcher: async () => {
        lookups++;
        return new Response("[]");
      },
      offline: () => null,
      level: () => ({ level: "A1", levelSource: "test", levelNote: "" }),
      translate: async () => ["", ""],
      allowNetwork: () => !settings.get().offlineMode,
    }),
    ...options,
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  const call = async (path, { method = "GET", body, headers = {} } = {}) => {
    const response = await fetch(origin + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* Not every answer is JSON. */
    }
    return { status: response.status, json, text };
  };
  try {
    await run({ root, directory, origin, call, lookups: () => lookups });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(root, { recursive: true, force: true });
  }
}
const put = (call, body) =>
  call("/api/system/settings", { method: "PUT", body });

test("settings start with the defaults and describe the server", async () => {
  await withServer(async ({ call }) => {
    const { status, json } = await call("/api/system/settings");
    assert.equal(status, 200);
    assert.equal(json.offlineMode, false);
    assert.equal(json.offlineLocked, false);
    assert.equal(json.autoBackup.enabled, false);
    assert.equal(json.autoBackup.keep, 7);
    assert.equal(json.autoBackupStatus.running, false);
    assert.equal(json.autoBackupStatus.lastSuccessAt, null);
    assert.equal(json.autoBackupStatus.nextRunAt, null);
    assert.deepEqual(json.access, {
      protected: false,
      loopbackOnly: true,
      desktop: false,
    });
    assert.equal(json.backupRoot, "");
  });
});

test("offline mode switches at once: status, installer and dictionary", async () => {
  await withServer(async ({ call, directory, lookups }) => {
    assert.equal((await call("/api/words/status")).json.offline, false);
    const on = await put(call, { offlineMode: true });
    assert.equal(on.status, 200);
    assert.equal(on.json.offlineMode, true);
    assert.equal((await call("/api/words/status")).json.offline, true);
    assert.equal(
      JSON.parse(await readFile(join(directory, "settings.json"), "utf8"))
        .offlineMode,
      true,
    );

    const install = await call("/api/translation/install", { method: "POST" });
    assert.equal(install.status, 409);
    assert.match(install.json.error, /Çevrimdışı mod açık/);

    const offlineLookup = await call("/api/words/lookup", {
      method: "POST",
      body: { word: "quiet", type: "adjective" },
    });
    assert.equal(offlineLookup.status, 200);
    assert.equal(lookups(), 0);
    assert.ok(
      offlineLookup.json.warnings.some((text) =>
        /Çevrimdışı mod açık/.test(text),
      ),
    );

    await put(call, { offlineMode: false });
    assert.equal((await call("/api/words/status")).json.offline, false);
    await call("/api/words/lookup", {
      method: "POST",
      body: { word: "quiet", type: "adjective" },
    });
    assert.ok(lookups() > 0);
  });
});

test("ENGLISH_DESK_OFFLINE locks the switch", async () => {
  await withServer(
    async ({ call }) => {
      const { json } = await call("/api/system/settings");
      assert.equal(json.offlineMode, true);
      assert.equal(json.offlineLocked, true);
      const refused = await put(call, { offlineMode: false });
      assert.equal(refused.status, 409);
      assert.match(refused.json.error, /ENGLISH_DESK_OFFLINE/);
      assert.equal((await call("/api/words/status")).json.offline, true);
    },
    { env: { ENGLISH_DESK_OFFLINE: "1" } },
  );
});

test("settings changes are validated and never partially applied", async () => {
  await withServer(async ({ call, root }) => {
    const bad = [
      [{ nope: 1 }, 400],
      [{ offlineMode: "yes" }, 400],
      [{ autoBackup: { folder: "relative" } }, 400],
      [{ autoBackup: { enabled: true } }, 400],
      [{ autoBackup: { everyHours: 0 } }, 400],
      [{ autoBackup: { keep: 99 } }, 400],
      [{ autoBackup: { enabled: true, folder: join(root, "x\u0000y") } }, 400],
    ];
    for (const [body, status] of bad)
      assert.equal(
        (await put(call, body)).status,
        status,
        JSON.stringify(body),
      );
    // Anything that is not an object of settings is refused as well.
    for (const body of ["text", [], 7, null])
      assert.equal((await put(call, body)).status, 400, JSON.stringify(body));
    const after = (await call("/api/system/settings")).json;
    assert.equal(after.offlineMode, false);
    assert.equal(after.autoBackup.enabled, false);
  });
});

test("only the JSON content type and our own origin may change settings", async () => {
  await withServer(async ({ call, origin }) => {
    const plain = await fetch(origin + "/api/system/settings", {
      method: "PUT",
      headers: { "Content-Type": "text/plain" },
      body: "{}",
    });
    assert.equal(plain.status, 415);
    const foreign = await fetch(origin + "/api/system/settings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://evil.test",
      },
      body: JSON.stringify({ offlineMode: true }),
    });
    assert.equal(foreign.status, 403);
    const huge = await fetch(origin + "/api/system/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ autoBackup: { folder: "/" + "a".repeat(9000) } }),
    });
    assert.equal(huge.status, 413);
    assert.equal(
      (await call("/api/system/settings", { method: "DELETE" })).status,
      405,
    );
    assert.equal((await call("/api/system/settings")).json.offlineMode, false);
  });
});

test("an automatic backup folder is created, checked and used", async () => {
  await withServer(async ({ call, root, directory }) => {
    const folder = join(root, "yedekler", "iç");
    const saved = await put(call, {
      autoBackup: { enabled: true, folder, everyHours: 12, keep: 2 },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.autoBackup.folder, folder);
    assert.equal((await stat(folder)).isDirectory(), true);
    assert.equal(saved.json.autoBackupStatus.nextRunAt > 0, true);

    // The notebook needs something in it before there is anything to back up.
    const empty = await call("/api/system/auto-backup/run", { method: "POST" });
    assert.equal(empty.status, 409);
    assert.match(empty.json.error, /Defter boş/);

    const current = (await call("/api/notebook")).json;
    const put2 = await call("/api/notebook", {
      method: "PUT",
      body: { data: notebookFixture(), revision: current.revision },
    });
    assert.equal(put2.status, 200);

    const run = await call("/api/system/auto-backup/run", { method: "POST" });
    assert.equal(run.status, 200);
    assert.match(run.json.file, /^english-desk-auto-\d{8}-\d{6}\.zip$/);
    assert.equal(run.json.autoBackupStatus.lastFile, run.json.file);
    assert.deepEqual(await readdir(folder), [run.json.file]);
    assert.equal(
      (await call("/api/system/auto-backup/run", { method: "GET" })).status,
      405,
    );
    assert.equal(
      JSON.stringify(run.json).includes(directory),
      false,
      "no data-folder path is sent back",
    );
  });
});

test("a folder that cannot be written is refused before it is saved", async () => {
  await withServer(async ({ call, root }) => {
    const { writeFile } = await import("node:fs/promises");
    const file = join(root, "a-file");
    await writeFile(file, "x");
    const refused = await put(call, {
      autoBackup: { enabled: true, folder: file },
    });
    assert.equal(refused.status, 400);
    assert.match(refused.json.error, /klasör değil/);
    const after = (await call("/api/system/settings")).json;
    assert.equal(after.autoBackup.enabled, false);
    assert.equal(after.autoBackup.folder, "");
  });
});

test("a server administrator can confine backups to one folder", async () => {
  const root = await mkdtemp(join(tmpdir(), "english-desk-backup-root-"));
  const allowed = join(root, "allowed");
  await mkdir(allowed);
  try {
    await withServer(
      async ({ call }) => {
        const info = (await call("/api/system/settings")).json;
        assert.equal(info.backupRoot, allowed);
        const inside = await put(call, {
          autoBackup: { enabled: true, folder: join(allowed, "weekly") },
        });
        assert.equal(inside.status, 200);
        const outside = await put(call, {
          autoBackup: { folder: join(root, "elsewhere") },
        });
        assert.equal(outside.status, 400);
        assert.match(outside.json.error, /yalnızca/);
        assert.equal(
          (await call("/api/system/settings")).json.autoBackup.folder,
          join(allowed, "weekly"),
        );
      },
      { backupRoot: allowed },
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
