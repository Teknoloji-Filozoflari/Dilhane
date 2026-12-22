import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNotebookServer } from "../scripts/serve.mjs";

// The browser's storage module against the real server, with a second device
// writing to the same notebook in between.
const word = (id, extra = {}) => ({
  id,
  word: id,
  meaning: "",
  type: "",
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
const notebook = (...words) => ({
  version: 1,
  stories: [],
  words,
  grammar: [],
  storyNotes: [],
});

async function start(t) {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-sync-"));
  let origin = "";
  const probe = createNotebookServer({ directory });
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  origin = `http://127.0.0.1:${port}`;
  const server = createNotebookServer({ directory, port, origins: [origin] });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  const real = globalThis.fetch;
  globalThis.fetch = (path, init) =>
    real(String(path).startsWith("/") ? origin + path : path, init);
  const page = new EventTarget();
  page.visibilityState = "visible";
  globalThis.document = page;
  globalThis.window = new EventTarget();
  globalThis.localStorage = { getItem: () => null };
  t.after(async () => {
    globalThis.fetch = real;
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  });
  const other = {
    read: async () => (await fetch("/api/notebook")).json(),
    async save(change) {
      const current = await this.read();
      const response = await fetch("/api/notebook", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: change(current.data),
          revision: current.revision,
        }),
      });
      assert.equal(response.status, 200);
    },
  };
  // A fresh copy of the module: it remembers the revision it last saw.
  const storage = await import(`../src/storage.web.ts?${port}`);
  return { origin, other, storage };
}

test("a save lands on top of what another device saved meanwhile", async (t) => {
  const { other, storage } = await start(t);
  const base = await storage.saveNotebook(
    notebook(word("a")),
    await storage.loadNotebook(),
  );
  await other.save((data) => ({ ...data, words: [...data.words, word("b")] }));
  const mine = { ...base, words: [...base.words, word("c")] };
  const saved = await storage.saveNotebook(mine, base);
  assert.deepEqual(
    saved.words.map((item) => item.id),
    ["a", "b", "c"],
  );
  assert.deepEqual((await other.read()).data.words.length, 3);

  // The same card edited on both: nothing is overwritten.
  await other.save((data) => ({
    ...data,
    words: data.words.map((w) =>
      w.id === "a" ? word("a", { meaning: "x" }) : w,
    ),
  }));
  await assert.rejects(
    storage.saveNotebook(
      {
        ...saved,
        words: saved.words.map((w) =>
          w.id === "a" ? word("a", { meaning: "y" }) : w,
        ),
      },
      saved,
    ),
    /Aynı kayıt başka bir cihazda/,
  );
  assert.equal((await other.read()).data.words[0].meaning, "x");
});

test("a page notices a newer notebook when it is looked at again", async (t) => {
  const { origin, other, storage } = await start(t);
  const first = await storage.saveNotebook(
    notebook(word("a")),
    await storage.loadNotebook(),
  );
  const seen = [];
  const watcher = storage.watchNotebook((accept) => seen.push(accept));
  t.after(watcher.stop);
  await watcher.check();
  assert.equal(seen.length, 0);

  await other.save((data) => ({ ...data, words: [...data.words, word("b")] }));
  globalThis.document.visibilityState = "hidden";
  await watcher.check();
  assert.equal(seen.length, 0);
  globalThis.document.visibilityState = "visible";
  await watcher.check();
  assert.equal(seen.length, 1);
  // Saved from here before the newer copy was taken over: keep this one, the
  // save has already merged the other device's word.
  const saved = await storage.saveNotebook(
    { ...first, words: [...first.words, word("c")] },
    first,
  );
  assert.equal(saved.words.length, 3);
  assert.equal(seen[0](), null);
  await watcher.check();
  assert.equal(seen.length, 1);

  await other.save((data) => ({ ...data, words: data.words.slice(1) }));
  await watcher.check();
  assert.equal(seen[1]().words.length, 2);

  assert.equal(
    (await fetch(origin + "/api/notebook/revision", { method: "POST" })).status,
    405,
  );
  assert.equal(
    (
      await fetch(origin + "/api/notebook/revision", {
        headers: { Origin: "http://evil.example" },
      })
    ).status,
    403,
  );
});
