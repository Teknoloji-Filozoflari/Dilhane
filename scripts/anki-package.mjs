import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import yauzl from "yauzl";
import yazl from "yazl";

export const MAX_APKG_BYTES = 200 * 1024 * 1024;
const MAX_COLLECTION_BYTES = 512 * 1024 * 1024;
const MAX_NOTES = 10_000;
const FIELD_SEPARATOR = "\x1f";

function unzipEntries(buffer, wanted, limit = MAX_COLLECTION_BYTES) {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (error, zip) => {
      if (error) return reject(new Error("Anki paketi açılamadı."));
      const found = {};
      zip.on("error", () => reject(new Error("Anki paketi bozuk.")));
      zip.on("end", () => resolve(found));
      zip.on("entry", (entry) => {
        if (!wanted.includes(entry.fileName)) return zip.readEntry();
        if (entry.uncompressedSize > limit)
          return reject(new Error("Anki koleksiyonu çok büyük."));
        zip.openReadStream(entry, (failure, stream) => {
          if (failure) return reject(new Error("Anki paketi okunamadı."));
          const chunks = [];
          let size = 0;
          stream.on("data", (chunk) => {
            size += chunk.length;
            if (size > limit) {
              stream.destroy();
              reject(new Error("Anki koleksiyonu çok büyük."));
            } else chunks.push(chunk);
          });
          stream.on("error", () => reject(new Error("Anki paketi okunamadı.")));
          stream.on("end", () => {
            found[entry.fileName] = Buffer.concat(chunks);
            zip.readEntry();
          });
        });
      });
      zip.readEntry();
    });
  });
}

const entities = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};
// Anki fields are HTML. Keep the text a learner reads and drop markup, sounds
// and pictures, which this app cannot show from a card.
//
// A package is untrusted input. A regular expression such as /<[^>]*>/ rescans
// the rest of the text from every "<" when no ">" follows, which a crafted
// field turns into minutes of work that blocks the whole server. The passes
// below therefore run in linear time (see replaceSpans), and a differential
// test keeps them equal to the plain regular expressions on ordinary input.

// Lower-cases A-Z only, so indexes stay aligned with the original text (the
// Turkish "İ" would otherwise grow by one character).
const asciiLower = (text) =>
  text.replace(/[A-Z]/g, (letter) =>
    String.fromCharCode(letter.charCodeAt(0) + 32),
  );

// Removes every span that starts with one of `kinds[].open`, optionally runs
// to the first `avoid` character (the end of the opening piece), and then to
// the first `kinds[].close` after it. A start without an end is left in the
// text. Remembering that no end exists past a point keeps the scan linear.
function replaceSpans(text, kinds, avoid, caseInsensitive = false) {
  const hay = caseInsensitive ? asciiLower(text) : text;
  const state = kinds.map((kind) => ({ ...kind, next: -2, noClose: Infinity }));
  let avoidAt = -1;
  let noAvoid = Infinity;
  let result = "";
  let cursor = 0;
  let from = 0;
  for (;;) {
    let best = null;
    for (const kind of state) {
      if (kind.next === -1) continue;
      if (kind.next < from) kind.next = hay.indexOf(kind.open, from);
      if (kind.next !== -1 && (!best || kind.next < best.next)) best = kind;
    }
    if (!best) break;
    const start = best.next;
    let bodyStart = start + best.open.length;
    if (avoid) {
      if (avoidAt !== -1 && avoidAt < bodyStart) avoidAt = -1;
      if (avoidAt === -1 && noAvoid > bodyStart) {
        avoidAt = hay.indexOf(avoid, bodyStart);
        if (avoidAt === -1) noAvoid = bodyStart;
      }
      if (avoidAt === -1) {
        from = start + 1;
        continue;
      }
      bodyStart = avoidAt + 1;
    }
    let end = bodyStart;
    if (best.close !== undefined) {
      if (best.noClose <= bodyStart) end = -1;
      else {
        const at = hay.indexOf(best.close, bodyStart);
        if (at === -1) {
          best.noClose = bodyStart;
          end = -1;
        } else end = at + best.close.length;
      }
    }
    if (end === -1) {
      from = start + 1;
      continue;
    }
    result += text.slice(cursor, start);
    cursor = from = end;
  }
  return result + text.slice(cursor);
}
const decodeEntity = (match, code) => {
  if (code[0] !== "#") return entities[code.toLowerCase()] ?? match;
  const point =
    code[1].toLowerCase() === "x"
      ? parseInt(code.slice(2), 16)
      : Number(code.slice(1));
  return Number.isSafeInteger(point) && point >= 0 && point <= 0x10ffff
    ? String.fromCodePoint(point)
    : match;
};
export function fieldText(html) {
  let text = replaceSpans(html, [{ open: "[sound:" }], "]");
  text = replaceSpans(
    text,
    [
      { open: "<script", close: "</script>" },
      { open: "<style", close: "</style>" },
    ],
    ">",
    true,
  );
  text = text.replace(/<br\s*\/?>|<\/(div|p|li)>/gi, "\n");
  return replaceSpans(text, [{ open: "<" }], ">")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity)
    .replace(/[ \t]+/g, " ")
    .replace(/\s+/g, (run) => (run.includes("\n") ? "\n" : run))
    .trim();
}

function fieldNames(db) {
  const names = new Map();
  try {
    for (const row of db
      .prepare("SELECT ntid, ord, name FROM fields ORDER BY ntid, ord")
      .all()) {
      const list = names.get(String(row.ntid)) ?? [];
      list[row.ord] = row.name;
      names.set(String(row.ntid), list);
    }
    if (names.size) return names;
  } catch {
    /* Older collections keep note types as JSON in col.models. */
  }
  try {
    const models = JSON.parse(
      db.prepare("SELECT models FROM col").get().models,
    );
    for (const [id, model] of Object.entries(models))
      names.set(
        String(id),
        [...model.flds].sort((a, b) => a.ord - b.ord).map((f) => f.name),
      );
  } catch {
    /* Field names are optional; columns get numbered instead. */
  }
  return names;
}

const tsvCell = (value) =>
  /[\t\n"]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

// Turns an .apkg file into Anki's own plain-text note export, which the word
// import preview already reads, so mapping and duplicate checks stay the same.
export async function apkgToText(
  buffer,
  { maxCollectionBytes = MAX_COLLECTION_BYTES } = {},
) {
  if (!buffer.length || buffer.length > MAX_APKG_BYTES)
    throw new Error("Anki paketi boş olmamalı ve en fazla 200 MB olmalı.");
  const entries = await unzipEntries(
    buffer,
    ["collection.anki21b", "collection.anki21", "collection.anki2"],
    maxCollectionBytes,
  );
  let collection;
  if (entries["collection.anki21b"]) {
    try {
      // A few kilobytes of zstd can expand to terabytes; cap the output.
      collection = zstdDecompressSync(entries["collection.anki21b"], {
        maxOutputLength: maxCollectionBytes,
      });
    } catch (error) {
      throw new Error(
        error?.code === "ERR_BUFFER_TOO_LARGE"
          ? "Anki koleksiyonu çok büyük."
          : "Yeni Anki paket biçimi çözülemedi.",
        { cause: error },
      );
    }
  } else
    collection = entries["collection.anki21"] ?? entries["collection.anki2"];
  if (!collection) throw new Error("Bu dosyada Anki koleksiyonu yok.");
  const directory = await mkdtemp(join(tmpdir(), "english-desk-anki-"));
  const file = join(directory, "collection.sqlite");
  try {
    await writeFile(file, collection);
    // Newer collections declare Anki's own "unicase" collation, which SQLite
    // here does not have. This throwaway copy drops it so the tables can be read.
    const writable = new DatabaseSync(file);
    try {
      // Newer Node versions open databases in defensive mode, which forbids
      // schema edits; this copy is private and deleted afterwards.
      writable.enableDefensive?.(false);
      writable.exec("PRAGMA writable_schema=ON");
      writable
        .prepare(
          "UPDATE sqlite_master SET sql = replace(sql, ' COLLATE unicase', '') WHERE sql LIKE '%unicase%'",
        )
        .run();
      writable.exec("PRAGMA writable_schema=OFF");
    } catch {
      throw new Error("Anki koleksiyonu okunamadı.");
    } finally {
      writable.close();
    }
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const names = fieldNames(db);
      const notes = db
        .prepare("SELECT mid, flds, tags FROM notes ORDER BY id LIMIT ?")
        .all(MAX_NOTES + 1);
      if (notes.length > MAX_NOTES)
        throw new Error("Bir pakette en fazla 10.000 not olabilir.");
      const rows = notes.map((note) => ({
        mid: String(note.mid),
        fields: note.flds.split(FIELD_SEPARATOR).map(fieldText),
        tags: note.tags.trim(),
      }));
      const placeholder =
        rows.length === 1 &&
        /update to the latest anki|güncelle/i.test(rows[0].fields.join(" "));
      if (!rows.length || placeholder)
        throw new Error(
          placeholder
            ? "Bu paket yalnız yeni Anki sürümleriyle açılıyor. Anki'de dışa aktarırken “Eski Anki sürümlerini destekle” seçeneğini işaretle."
            : "Anki paketinde not yok.",
        );
      const width = Math.max(...rows.map((row) => row.fields.length));
      const types = new Set(rows.map((row) => row.mid));
      const shared = types.size === 1 ? names.get([...types][0]) : undefined;
      const columns = Array.from(
        { length: width },
        (_, index) => shared?.[index] || `Alan ${index + 1}`,
      );
      const lines = [
        "#separator:tab",
        "#html:false",
        `#columns:${[...columns, "Tags"].map(tsvCell).join("\t")}`,
        ...rows.map((row) =>
          [
            ...Array.from({ length: width }, (_, i) => row.fields[i] ?? ""),
            row.tags,
          ]
            .map(tsvCell)
            .join("\t"),
        ),
      ];
      return {
        text: lines.join("\n") + "\n",
        notes: rows.length,
        noteTypes: types.size,
      };
    } finally {
      db.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

const SCHEMA = `
CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
CREATE INDEX ix_notes_usn on notes (usn);
CREATE INDEX ix_cards_usn on cards (usn);
CREATE INDEX ix_revlog_usn on revlog (usn);
CREATE INDEX ix_cards_nid on cards (nid);
CREATE INDEX ix_cards_sched on cards (did, queue, due);
CREATE INDEX ix_revlog_cid on revlog (cid);
CREATE INDEX ix_notes_csum on notes (csum);
`;
// Fixed ids keep re-exports mapping to the same note type and deck in Anki.
const MODEL_ID = 1733616000001;
const DECK_ID = 1733616000002;
export const EXPORT_FIELDS = [
  ["Word", (w) => w.word],
  ["Meaning", (w) => w.meaning],
  ["Type", (w) => w.type],
  ["Example", (w) => w.example],
  ["Example translation", (w) => w.translation],
  ["Level", (w) => w.level ?? ""],
];
const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\n", "<br>");
const guidFor = (id) =>
  createHash("sha256")
    .update(`english-desk:${id}`)
    .digest("base64url")
    .slice(0, 10);
const checksum = (text) =>
  parseInt(createHash("sha1").update(text).digest("hex").slice(0, 8), 16);
const tagText = (tags = []) =>
  tags.length ? ` ${tags.map((t) => t.replace(/\s+/g, "_")).join(" ")} ` : "";

// Writes the notebook's words as an Anki package in the legacy collection
// format, which every Anki version since 2.1 imports. Cards start as new.
export async function wordsToApkg(words, { now = Date.now() } = {}) {
  const cards = words.filter((w) => w.word?.trim());
  if (!cards.length) throw new Error("Dışa aktarılacak kelime yok.");
  const seconds = Math.floor(now / 1000);
  const model = {
    id: MODEL_ID,
    name: "English Desk",
    type: 0,
    mod: seconds,
    usn: -1,
    sortf: 0,
    did: DECK_ID,
    tmpls: [
      {
        name: "İngilizce → Türkçe",
        ord: 0,
        qfmt: '<div class="word">{{Word}}</div><div class="type">{{Type}}</div>',
        afmt: '{{FrontSide}}<hr id="answer"><div class="meaning">{{Meaning}}</div>{{#Example}}<div class="example">{{Example}}</div>{{/Example}}{{#Example translation}}<div class="translation">{{Example translation}}</div>{{/Example translation}}',
        did: null,
        bqfmt: "",
        bafmt: "",
      },
    ],
    flds: EXPORT_FIELDS.map(([name], ord) => ({
      name,
      ord,
      sticky: false,
      rtl: false,
      font: "Arial",
      size: 20,
      media: [],
    })),
    css: ".card{font-family:Georgia,serif;font-size:24px;text-align:center;color:#252b35;background:#fffefa}.type,.translation{color:#6b6f78;font-size:16px}.example{margin-top:16px;font-style:italic}",
    latexPre:
      "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n",
    latexPost: "\\end{document}",
    latexsvg: false,
    req: [[0, "any", [0]]],
    tags: [],
    vers: [],
  };
  const deck = (id, name) => ({
    id,
    name,
    desc: "",
    mod: seconds,
    usn: -1,
    collapsed: false,
    browserCollapsed: false,
    newToday: [0, 0],
    revToday: [0, 0],
    lrnToday: [0, 0],
    timeToday: [0, 0],
    dyn: 0,
    conf: 1,
    extendNew: 0,
    extendRev: 0,
  });
  const dconf = {
    1: {
      id: 1,
      name: "Default",
      mod: 0,
      usn: 0,
      maxTaken: 60,
      autoplay: true,
      timer: 0,
      replayq: true,
      dyn: false,
      new: {
        bury: false,
        delays: [1, 10],
        initialFactor: 2500,
        ints: [1, 4, 0],
        order: 1,
        perDay: 20,
      },
      rev: {
        bury: false,
        ease4: 1.3,
        ivlFct: 1,
        maxIvl: 36500,
        perDay: 200,
        hardFactor: 1.2,
      },
      lapse: {
        delays: [10],
        leechAction: 1,
        leechFails: 8,
        minInt: 1,
        mult: 0,
      },
    },
  };
  const conf = {
    activeDecks: [1],
    curDeck: 1,
    newSpread: 0,
    collapseTime: 1200,
    timeLim: 0,
    estTimes: true,
    dueCounts: true,
    curModel: MODEL_ID,
    nextPos: cards.length + 1,
    sortType: "noteFld",
    sortBackwards: false,
    addToCur: true,
  };
  const directory = await mkdtemp(join(tmpdir(), "english-desk-anki-"));
  const file = join(directory, "collection.anki2");
  try {
    const db = new DatabaseSync(file);
    try {
      db.exec(SCHEMA);
      db.prepare(
        "INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, '{}')",
      ).run(
        seconds,
        now,
        now,
        JSON.stringify(conf),
        JSON.stringify({ [MODEL_ID]: model }),
        JSON.stringify({
          1: deck(1, "Default"),
          [DECK_ID]: deck(DECK_ID, "English Desk"),
        }),
        JSON.stringify(dconf),
      );
      const note = db.prepare(
        "INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, ?, 0, '')",
      );
      const card = db.prepare(
        "INSERT INTO cards VALUES (?, ?, ?, 0, ?, -1, 0, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, '')",
      );
      db.exec("BEGIN");
      cards.forEach((word, index) => {
        const fields = EXPORT_FIELDS.map(([, read]) => escapeHtml(read(word)));
        const noteId = now + index;
        note.run(
          noteId,
          guidFor(word.id ?? randomUUID()),
          MODEL_ID,
          seconds,
          tagText(word.tags),
          fields.join(FIELD_SEPARATOR),
          word.word,
          checksum(word.word),
        );
        card.run(noteId + cards.length, noteId, DECK_ID, seconds, index + 1);
      });
      db.exec("COMMIT");
    } finally {
      db.close();
    }
    const collection = await readFile(file);
    return await new Promise((resolve, reject) => {
      const zip = new yazl.ZipFile();
      zip.addBuffer(collection, "collection.anki2");
      zip.addBuffer(Buffer.from("{}"), "media");
      const chunks = [];
      zip.outputStream.on("data", (chunk) => chunks.push(chunk));
      zip.outputStream.on("error", reject);
      zip.outputStream.on("end", () => resolve(Buffer.concat(chunks)));
      zip.end();
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
