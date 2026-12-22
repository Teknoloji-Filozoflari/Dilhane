import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  readBackupArchive,
  writeBackupArchive,
} from "../scripts/backup-archive.mjs";
import { makeBackup } from "../src/backup-core.ts";
import { rawZip, SYMLINK } from "./helpers/raw-zip.mjs";

const notebook = () => ({
  version: 1,
  stories: [
    {
      id: "s1",
      title: "Story",
      text: "One two three.",
      level: "A1",
      read: false,
      sample: false,
      audioId: "a1",
    },
  ],
  words: [],
  grammar: [],
  storyNotes: [],
  audioTimings: { s1: [0] },
});
const backupJson = () =>
  Buffer.from(
    JSON.stringify(
      makeBackup(notebook(), {
        sections: ["stories", "words", "grammar", "exams"],
        includeAudio: true,
      }),
    ),
  );

async function open(entries) {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-zip-"));
  const file = join(directory, "backup.zip");
  await writeFile(file, rawZip(entries));
  const staging = join(directory, "staging");
  return {
    run: () => readBackupArchive(file, staging),
    staging,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  };
}
async function expectRejected(entries, pattern) {
  const archive = await open(entries);
  try {
    await assert.rejects(archive.run(), pattern);
    // Nothing from a refused archive may reach the staging folder.
    assert.equal(
      existsSync(archive.staging) ? (await readdir(archive.staging)).length : 0,
      0,
    );
  } finally {
    await archive.cleanup();
  }
}
const good = { name: "backup.json", data: backupJson() };

test("a well-formed hand-built archive is accepted (the fixtures below differ only in the flaw)", async () => {
  const archive = await open([
    good,
    { name: "story-audio/a1.mp3", data: Buffer.from("ID3audio") },
  ]);
  try {
    const result = await archive.run();
    assert.equal(result.bundle.desks.en.data.stories.length, 1);
    assert.deepEqual([...result.audioFiles.keys()], ["a1"]);
  } finally {
    await archive.cleanup();
  }
});

test("entries that could escape the staging folder are refused", async () => {
  for (const name of [
    "../evil.json",
    "story-audio/../../evil.mp3",
    "/etc/passwd",
    "C:/Windows/evil.json",
    "dir\\evil.json",
    "a\0b.json",
  ])
    await expectRejected(
      [good, { name, data: Buffer.from("x") }],
      /güvenli olmayan dosya yolu|invalid|absolute|relative|characters/i,
    );
});

test("symbolic links are refused", async () => {
  await expectRejected(
    [
      good,
      {
        name: "link.json",
        data: Buffer.from("/etc/passwd"),
        attributes: SYMLINK,
      },
    ],
    /güvenli olmayan dosya yolu/,
  );
});

test("duplicate names and entry floods are refused", async () => {
  await expectRejected(
    [
      good,
      { name: "x.txt", data: Buffer.from("1") },
      { name: "x.txt", data: Buffer.from("2") },
    ],
    /tekrarlanan veya çok fazla/,
  );
  const flood = [good];
  for (let i = 0; i < 20_000; i++) flood.push({ name: `f/${i}.txt` });
  await expectRejected(flood, /tekrarlanan veya çok fazla/);
});

test("declared sizes beyond the limits are refused before anything is read", async () => {
  // A JSON entry that claims to be 25 MB.
  await expectRejected(
    [{ ...good, deflate: true, declaredSize: 25_000_000 }],
    /20 MB sınırını aşıyor/,
  );
  // Audio entries whose declared sizes add up past 2 GB.
  const audio = [good];
  for (let i = 0; i < 4; i++)
    audio.push({
      name: `story-audio/a${i}.mp3`,
      data: Buffer.from("x"),
      deflate: true,
      declaredSize: 511_000_000,
    });
  await expectRejected(audio, /2 GB sınırını aşıyor/);
  // Empty or oversized audio.
  await expectRejected(
    [good, { name: "story-audio/a1.mp3", data: Buffer.alloc(0) }],
    /Ses dosyası boş veya 512 MB/,
  );
  await expectRejected(
    [
      good,
      {
        name: "story-audio/a1.mp3",
        data: Buffer.from("x"),
        deflate: true,
        declaredSize: 600_000_000,
      },
    ],
    /Ses dosyası boş veya 512 MB|2 GB/,
  );
});

test("an entry that inflates beyond its declared size is cut off", async () => {
  // 30 MB of zeros deflates to a few KB; the header claims 100 bytes.
  const bomb = Buffer.alloc(30_000_000);
  await expectRejected(
    [
      {
        name: "backup.json",
        data: bomb,
        deflate: true,
        declaredSize: 100,
      },
    ],
    /./,
  );
  // The same trick on an audio file that the backup references.
  const archive = await open([
    good,
    {
      name: "story-audio/a1.mp3",
      data: bomb,
      deflate: true,
      declaredSize: 100,
    },
  ]);
  try {
    await assert.rejects(archive.run(), /./);
  } finally {
    await archive.cleanup();
  }
});

test("password-protected archives are refused with a clear message", async () => {
  await expectRejected(
    [{ ...good, deflate: true, flags: 1 }],
    /Şifreli ZIP yedekleri desteklenmiyor/,
  );
});

test("an archive without a notebook gives a readable error", async () => {
  await expectRejected(
    [{ name: "readme.txt", data: Buffer.from("hello") }],
    /desteklenen defter veya bölüm yedeği bulunamadı/,
  );
});

test("audio the backup does not reference is never extracted", async () => {
  const archive = await open([
    good,
    { name: "story-audio/a1.mp3", data: Buffer.from("ID3audio") },
    { name: "story-audio/unreferenced.mp3", data: Buffer.from("ID3other") },
  ]);
  try {
    const result = await archive.run();
    assert.deepEqual((await readdir(archive.staging)).sort(), ["a1.mp3"]);
    assert.deepEqual([...result.audioFiles.keys()], ["a1"]);
  } finally {
    await archive.cleanup();
  }
});

test("archives written by the app read back with the same checks", async () => {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-zip-"));
  try {
    const audio = join(directory, "a1.mp3");
    await writeFile(audio, "ID3audio");
    const file = join(directory, "out.zip");
    await writeBackupArchive(
      file,
      JSON.parse(backupJson().toString()),
      new Map([["a1", audio]]),
    );
    const result = await readBackupArchive(file, join(directory, "staging"));
    assert.equal(result.bundle.desks.en.data.stories[0].id, "s1");
    assert.deepEqual([...result.audioFiles.keys()], ["a1"]);
    await assert.rejects(
      writeBackupArchive(
        join(directory, "bad.zip"),
        JSON.parse(backupJson().toString()),
        new Map([["../x", audio]]),
      ),
      /Ses kimliği geçersiz/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
