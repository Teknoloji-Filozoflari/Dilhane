import test from "node:test";
import assert from "node:assert/strict";
import yazl from "yazl";
import {
  apkgToText,
  fieldText,
  wordsToApkg,
} from "../scripts/anki-package.mjs";
import { parseWordTable } from "../src/word-transfer.ts";

const zip = (files) =>
  new Promise((resolve) => {
    const archive = new yazl.ZipFile();
    for (const [name, content] of Object.entries(files))
      archive.addBuffer(Buffer.from(content), name);
    const chunks = [];
    archive.outputStream.on("data", (c) => chunks.push(c));
    archive.outputStream.on("end", () => resolve(Buffer.concat(chunks)));
    archive.end();
  });

test("Anki HTML fields become plain text", () => {
  assert.equal(
    fieldText(
      "<b>terk</b> etmek<br>[sound:a.mp3] &amp; <img src='x.png'>bırakmak&#39;",
    ),
    "terk etmek\n& bırakmak'",
  );
  assert.equal(fieldText("<script>alert(1)</script>ok&nbsp;"), "ok");
});

test("an exported package reads back with names, tags and escaped text", async () => {
  const file = await wordsToApkg([
    {
      id: "w1",
      word: "quiet",
      meaning: "sessiz",
      type: "adjective",
      example: 'The "room" <was> quiet\tnow.',
      translation: "Oda sessizdi.",
      level: "A2",
      tags: ["home life", "b1"],
    },
    {
      id: "blank",
      word: "  ",
      meaning: "",
      type: "",
      example: "",
      translation: "",
    },
  ]);
  const { text, notes, noteTypes } = await apkgToText(file);
  assert.equal(notes, 1);
  assert.equal(noteTypes, 1);
  const table = parseWordTable(text);
  assert.deepEqual(table.columns, [
    "Word",
    "Meaning",
    "Type",
    "Example",
    "Example translation",
    "Level",
    "Tags",
  ]);
  assert.deepEqual(table.rows[0], [
    "quiet",
    "sessiz",
    "adjective",
    'The "room" <was> quiet now.',
    "Oda sessizdi.",
    "A2",
    "home_life b1",
  ]);
});

test("broken and empty packages fail with a readable message", async () => {
  await assert.rejects(
    apkgToText(Buffer.from("nope")),
    /Anki paketi açılamadı/,
  );
  await assert.rejects(
    apkgToText(await zip({ media: "{}" })),
    /Anki koleksiyonu yok/,
  );
  await assert.rejects(apkgToText(Buffer.alloc(0)), /boş olmamalı/);
  await assert.rejects(wordsToApkg([]), /Dışa aktarılacak kelime yok/);
});

// Both fixtures were exported by Anki 26.09 from a "Basic" deck: one in the
// current format (zstd collection.anki21b) and one with legacy support.
for (const name of ["anki-26-current.apkg", "anki-26-legacy.apkg"])
  test(`packages from Anki itself are read: ${name}`, async () => {
    const { readFile } = await import("node:fs/promises");
    const { text, notes } = await apkgToText(
      await readFile(new URL(`./fixtures/${name}`, import.meta.url)),
    );
    assert.equal(notes, 3);
    const table = parseWordTable(text);
    assert.deepEqual(table.columns, ["Front", "Back", "Tags"]);
    assert.deepEqual(table.rows[0], [
      "abandon",
      "terk etmek\n& bırakmak",
      "B2 verbs",
    ]);
    assert.deepEqual(table.rows[2], ["tab here", 'say "hi"', ""]);
  });

// The original implementation, kept as a reference: plain regular expressions.
// They are correct but slow on hostile input, which is why fieldText no longer
// uses them. Ordinary input must give identical results.
const referenceEntities = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};
const referenceFieldText = (html) =>
  html
    .replace(/\[sound:[^\]]*\]/g, "")
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/(div|p|li)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (code[0] === "#")
        return String.fromCodePoint(
          code[1].toLowerCase() === "x"
            ? parseInt(code.slice(2), 16)
            : Number(code.slice(1)),
        );
      return referenceEntities[code.toLowerCase()] ?? match;
    })
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();

test("the linear field cleaner matches the plain regular expressions", () => {
  // A seeded generator keeps the run reproducible.
  let seed = 20261215;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const pieces = [
    "<b>",
    "</b>",
    "<br>",
    "<br />",
    "<div>",
    "</div>",
    "<p>",
    "</li>",
    "<script>",
    "</script>",
    "<SCRIPT src=x>",
    "<style>",
    "</STYLE>",
    "<scripture>",
    "<",
    ">",
    "[sound:a.mp3]",
    "[sound:",
    "]",
    "&amp;",
    "&lt;",
    "&#39;",
    "&#x41;",
    "&nbsp;",
    "&bogus;",
    "&",
    " ",
    "\t",
    "\n",
    "\r\n",
    "word",
    "İstanbul",
    "kelime",
    "<img src='x.png'>",
  ];
  for (let round = 0; round < 4000; round++) {
    const length = 1 + Math.floor(random() * 14);
    let html = "";
    for (let i = 0; i < length; i++)
      html += pieces[Math.floor(random() * pieces.length)];
    assert.equal(
      fieldText(html),
      referenceFieldText(html),
      JSON.stringify(html),
    );
  }
});

test("hostile fields finish quickly instead of blocking the server", () => {
  const hostile = [
    "<script>".repeat(150_000),
    "<".repeat(1_000_000),
    "[sound:".repeat(150_000),
    "<style ".repeat(150_000),
    " ".repeat(1_000_000) + "x",
    "&" + "a".repeat(1_000_000),
    "<br" + " ".repeat(1_000_000),
  ];
  for (const html of hostile) {
    const started = performance.now();
    fieldText(html);
    const elapsed = performance.now() - started;
    assert.ok(elapsed < 1500, `${html.slice(0, 12)}… took ${elapsed} ms`);
  }
});

test("an impossible character reference stays as text", () => {
  assert.equal(fieldText("a&#99999999999;b"), "a&#99999999999;b");
});

test("a compression bomb is refused instead of filling memory", async () => {
  const { zstdCompressSync } = await import("node:zlib");
  const bomb = zstdCompressSync(Buffer.alloc(8 * 1024 * 1024));
  assert.ok(bomb.length < 1024 * 1024, "the test input must be tiny");
  const file = await zip({ "collection.anki21b": bomb });
  await assert.rejects(
    apkgToText(file, { maxCollectionBytes: 1024 * 1024 }),
    /Anki koleksiyonu çok büyük/,
  );
});
