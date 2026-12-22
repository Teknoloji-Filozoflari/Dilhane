import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore } from "../scripts/notebook-store.mjs";
import {
  buildDiagnostics,
  createServerLog,
  redactPaths,
  summarizeNotebook,
} from "../scripts/diagnostics.mjs";

const SECRET = "Gizli-Kelime-Hikaye-Metni";

test("the report counts records and never carries notebook text or paths", async () => {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-diag-"));
  const store = createStore(directory);
  await store.save(
    {
      version: 1,
      stories: [
        {
          id: "s1",
          title: SECRET,
          text: `${SECRET} one two three.`,
          level: "A1",
          read: false,
          sample: false,
          audioId: "s1",
        },
      ],
      words: [
        {
          id: "w1",
          word: SECRET,
          meaning: "anlam",
          type: "noun",
          synonyms: "",
          antonyms: "",
          example: "",
          translation: "",
          storyId: "",
        },
      ],
      grammar: [],
      storyNotes: [],
      audioTimings: { s1: [0] },
    },
    null,
  );
  await mkdir(join(directory, "story-audio"), { recursive: true });
  await writeFile(join(directory, "story-audio", "s1.mp3"), "abc");
  const log = createServerLog();
  log.add("error", `PUT /api/notebook → 500 ${directory}/notebook.sqlite`);
  const report = await buildDiagnostics({
    directory,
    store,
    log,
    translation: async () => ({ ready: false, installing: false }),
    server: { loopbackOnly: true, accessProtected: false, offlineMode: false },
  });
  store.close();
  const text = JSON.stringify(report);
  assert.equal(text.includes(SECRET), false);
  assert.equal(text.includes(directory), false);
  assert.match(text, /<data>/);
  assert.equal(report.notebook.readable, true);
  assert.equal(report.notebook.counts.en.stories, 1);
  assert.equal(report.notebook.counts.en.words, 1);
  assert.equal(report.notebook.counts.en.audioTimings, 1);
  assert.equal(report.data.storyAudio.files, 1);
  assert.equal(report.data.storyAudio.bytes, 3);
  assert.ok(report.data.notebookDatabaseBytes > 0);
  assert.equal(report.server.loopbackOnly, true);
  assert.equal(report.translation.ready, false);
  assert.equal(report.recentLog.length, 1);
});

test("an unreadable notebook is reported without failing the report", async () => {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-diag-"));
  const store = {
    read: async () => {
      throw new Error(`bozuk ${directory}/notebook.sqlite`);
    },
  };
  const report = await buildDiagnostics({ directory, store });
  assert.equal(report.notebook.readable, false);
  assert.match(report.notebook.error, /<data>/);
  assert.equal(JSON.stringify(report).includes(directory), false);
});

test("the server log keeps only the newest lines", () => {
  const log = createServerLog(3);
  for (let i = 0; i < 5; i++) log.add("warn", `line ${i}`);
  assert.deepEqual(
    log.lines().map((line) => line.message),
    ["line 2", "line 3", "line 4"],
  );
  log.add("error", "x".repeat(2000));
  assert.equal(log.lines().at(-1).message.length, 500);
});

test("redaction replaces the longest path first and handles both slash styles", () => {
  assert.equal(
    redactPaths("C:\\Users\\ada\\data\\a.json and C:/Users/ada/x", [
      ["C:\\Users\\ada", "<home>"],
      ["C:\\Users\\ada\\data", "<data>"],
    ]),
    "<data>/a.json and <home>/x".replace("<data>/", "<data>\\"),
  );
  assert.equal(redactPaths("nothing here", [["/", "<root>"]]), "nothing here");
});

test("summaries count only named collections", () => {
  assert.deepEqual(
    summarizeNotebook({
      version: 1,
      words: [{}, {}],
      exams: { tests: [{}], attempts: [], secret: [{}, {}, {}] },
      learning: { weekly: [{}] },
      custom: [{}],
    }),
    { words: 2, "exams.tests": 1, "exams.attempts": 0, "learning.weekly": 1 },
  );
  assert.equal(summarizeNotebook(null), null);
});
