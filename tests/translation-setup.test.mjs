import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import {
  translationPaths,
  unpacked,
  workerEnvironment,
} from "../scripts/translation-paths.mjs";
import {
  createTranslationInstaller,
  installSteps,
  requirementsDigest,
  stepsFor,
  translationInstalled,
} from "../scripts/translation-setup.mjs";
import { createNotebookServer } from "../scripts/serve.mjs";

test("launcher layout keeps the translator inside the project", () => {
  const paths = translationPaths({}, "linux");
  assert.equal(paths.runtime, join(paths.root, ".runtime"));
  assert.equal(paths.python, join(paths.root, ".venv/bin/python"));
  assert.equal(paths.argos, join(paths.root, ".runtime/argos"));
  assert.equal(paths.cwd, paths.root);
});

test("desktop layout installs into the per-user runtime folder", () => {
  const runtime = join(tmpdir(), "English Desk", "runtime");
  const paths = translationPaths(
    { ENGLISH_DESK_RUNTIME_DIR: runtime },
    "win32",
  );
  assert.equal(paths.runtime, join(runtime, "translation"));
  assert.equal(
    paths.python,
    join(runtime, "translation", "venv", "Scripts/python.exe"),
  );
  assert.equal(paths.cwd, join(runtime, "translation"));
  assert.equal(
    workerEnvironment(paths, {}).ENGLISH_DESK_ARGOS_DIR,
    join(runtime, "translation", "argos"),
  );
});

test("files a child process reads are taken from app.asar.unpacked", () => {
  assert.equal(
    unpacked("/opt/English Desk/resources/app.asar/scripts/x.py"),
    "/opt/English Desk/resources/app.asar.unpacked/scripts/x.py",
  );
  assert.equal(
    unpacked("C:\\Apps\\English Desk\\resources\\app.asar\\scripts\\x.py"),
    "C:\\Apps\\English Desk\\resources\\app.asar.unpacked\\scripts\\x.py",
  );
  assert.ok(!translationPaths({}, "linux").worker.includes(".asar"));
});

test("installer runs once at a time and reports each step", async () => {
  let release;
  let calls = 0;
  let finished = 0;
  const seen = [];
  const installer = createTranslationInstaller({
    supported: true,
    ready: () => false,
    onFinished: () => finished++,
    install: async ({ onStep }) => {
      calls++;
      for (let index = 0; index < installSteps.length; index++) {
        onStep(index);
        seen.push(index);
      }
      await new Promise((resolve) => (release = resolve));
    },
  });
  const first = installer.start();
  const second = installer.start();
  assert.equal(first, second);
  const during = await installer.status();
  assert.equal(during.installing, true);
  assert.equal(during.ready, false);
  assert.equal(during.step, installSteps.length - 1);
  release();
  await first;
  assert.equal(calls, 1);
  assert.equal(finished, 1);
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5]);
  const after = await installer.status();
  assert.equal(after.installing, false);
  assert.equal(after.step, -1);
});

test("a failed install keeps its message and can be retried", async () => {
  let attempt = 0;
  let ready = false;
  const installer = createTranslationInstaller({
    supported: true,
    ready: () => ready,
    install: async () => {
      if (++attempt === 1) throw new Error("Model indirilemedi.");
      ready = true;
    },
  });
  await installer.start();
  assert.equal((await installer.status()).error, "Model indirilemedi.");
  await installer.start();
  const status = await installer.status();
  assert.equal(status.error, "");
  assert.equal(status.ready, true);
});

test("German needs its own model besides the English one", async (t) => {
  assert.deepEqual(stepsFor("de").slice(3, 5), [
    "Almanca-İngilizce model indiriliyor",
    "İngilizce-Türkçe model indiriliyor",
  ]);
  const runtime = await mkdtemp(join(tmpdir(), "dilhane-models-"));
  t.after(() => rm(runtime, { recursive: true, force: true }));
  const paths = translationPaths({ ENGLISH_DESK_RUNTIME_DIR: runtime });
  await mkdir(join(paths.argos, "packages"), { recursive: true });
  await mkdir(join(paths.python, ".."), { recursive: true });
  await writeFile(paths.python, "");
  const ready = {
    platform: process.platform,
    arch: process.arch,
    requirements: await requirementsDigest(paths),
  };
  // Written by a version that knew English only.
  await writeFile(paths.readyFile, JSON.stringify(ready));
  assert.equal(await translationInstalled(paths), true);
  assert.equal(await translationInstalled(paths, "de"), false);
  await writeFile(
    paths.readyFile,
    JSON.stringify({ ...ready, languages: ["en", "de"] }),
  );
  assert.equal(await translationInstalled(paths, "de"), true);

  const asked = [];
  const installer = createTranslationInstaller({
    supported: true,
    ready: (language) => language === "en",
    install: async ({ language }) => asked.push(language),
  });
  assert.equal((await installer.status("en")).ready, true);
  assert.equal((await installer.status("de")).ready, false);
  await installer.start("de");
  assert.deepEqual(asked, ["de"]);
});

test("unsupported systems refuse to start", async () => {
  const installer = createTranslationInstaller({ supported: false });
  assert.throws(() => installer.start(), /Windows x64 ve Linux x64/);
  assert.equal((await installer.status()).supported, false);
});

test("translation API reports status and starts the install", async () => {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-translation-"));
  let started = 0;
  const installer = {
    status: async () => ({
      supported: true,
      ready: false,
      installing: started > 0,
    }),
    start: () => {
      started++;
      return Promise.resolve();
    },
  };
  const port = await new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  const origin = `http://127.0.0.1:${port}`;
  const server = createNotebookServer({
    directory,
    port,
    origins: [origin],
    translationInstaller: installer,
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  const base = origin;
  const headers = { Origin: origin };
  try {
    let response = await fetch(base + "/api/translation/status", { headers });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).installing, false);
    response = await fetch(base + "/api/translation/install", {
      method: "POST",
      headers,
    });
    assert.equal(response.status, 202);
    assert.equal((await response.json()).installing, true);
    assert.equal(started, 1);
    response = await fetch(base + "/api/translation/status?language=es", {
      headers,
    });
    assert.equal(response.status, 400);
    response = await fetch(base + "/api/translation/install", {
      method: "POST",
      headers: { ...headers, Origin: "http://evil.example" },
    });
    assert.equal(response.status, 403);
    assert.equal(started, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
