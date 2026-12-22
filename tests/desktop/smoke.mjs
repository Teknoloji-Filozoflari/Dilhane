// Starts the packaged desktop app (release/*-unpacked) with a throwaway
// profile, checks that the window shows the app and that a save reaches the
// SQLite notebook in the app-data folder.
//   node tests/desktop/smoke.mjs            (Linux needs a display: xvfb-run)
import { _electron as electron } from "playwright";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const executable =
  process.platform === "win32"
    ? "release/win-unpacked/English Desk.exe"
    : "release/linux-unpacked/english-desk";
assert.ok(
  existsSync(executable),
  `Önce masaüstü paketini derle: ${executable}`,
);
const profile = await mkdtemp(join(tmpdir(), "english-desk-desktop-"));
const app = await electron.launch({
  executablePath: executable,
  args: [
    `--user-data-dir=${profile}`,
    ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []),
  ],
  env: { ...process.env, ENGLISH_DESK_TEST_HOOKS: "1" },
});
try {
  const page = await app.firstWindow();
  await page.getByRole("tab", { name: /Hikâyeler/ }).waitFor();
  const url = new URL(page.url());
  assert.equal(url.hostname, "127.0.0.1");
  // The window holds this launch's secret; another program on this computer
  // reaches nothing but the health check.
  assert.equal((await fetch(`${url.origin}/api/notebook`)).status, 401);
  assert.equal((await fetch(`${url.origin}/`)).status, 401);
  assert.equal((await fetch(`${url.origin}/api/health`)).status, 200);
  const saved = await page.evaluate(async () => {
    const current = await (await fetch("/api/notebook")).json();
    const data = current.data ?? {
      version: 1,
      stories: [],
      words: [],
      grammar: [],
    };
    const response = await fetch("/api/notebook", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data, revision: current.revision }),
    });
    return response.status;
  });
  assert.equal(saved, 200);
  // The updater is bundled next to the server; make sure it loads in the
  // packaged app and knows the installed version.
  const updaterVersion = await app.evaluate(() =>
    globalThis.englishDeskUpdater.probe(),
  );
  assert.match(updaterVersion, /^\d+\.\d+\.\d+/);
  const files = await readdir(join(profile, "data"));
  assert.ok(files.includes("notebook.sqlite"), files.join(", "));
  const translation = await page.evaluate(async () =>
    (await fetch("/api/translation/status")).json(),
  );
  assert.equal(translation.ready, false);
  assert.equal(translation.installing, false);
  const level = await page.evaluate(async () => {
    const response = await fetch("/api/text/level", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "The children walked to school. ".repeat(8),
      }),
    });
    return response.json();
  });
  assert.equal(level.estimate, "A1");
  const anki = await page.evaluate(async () => {
    const exported = await fetch("/api/anki/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        words: [
          {
            id: "a",
            word: "quiet",
            meaning: "sessiz",
            type: "",
            example: "",
            translation: "",
          },
        ],
      }),
    });
    const imported = await fetch("/api/anki/import", {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: await exported.blob(),
    });
    return imported.json();
  });
  assert.match(anki.text ?? JSON.stringify(anki), /quiet\tsessiz/);
  await page.getByRole("button", { name: /Sistem ve gizlilik/ }).click();
  await page.getByText(/her açılışta rastgele bir anahtar/).waitFor();
  await page
    .getByRole("button", { name: "Sistem ve gizlilik penceresini kapat" })
    .click();
  await page.getByRole("button", { name: /Türkçe çeviriyi kur/ }).click();
  await page.getByRole("button", { name: "Kurulumu başlat" }).waitFor();
  console.log(
    `Masaüstü uygulaması açıldı (${url.origin}), yalnız pencere erişebiliyor, kayıt yazıldı, sistem paneli ve çeviri kurulumu açılıyor, seviye ve Anki paketi çalışıyor.`,
  );
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true });
}
