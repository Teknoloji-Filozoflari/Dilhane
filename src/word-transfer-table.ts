// Reading a word list file: size and encoding checks, delimited-text parsing
// and column suggestions. The planning of what to import lives in
// word-transfer.ts, which re-exports everything here.
export const MAX_TRANSFER_BYTES = 5_000_000,
  MAX_TRANSFER_ROWS = 10000,
  MAX_TRANSFER_COLUMNS = 64;
export type Separator = "," | "\t" | ";";
export const TRANSFER_FIELDS = [
  ["word", "Kelime"],
  ["meaning", "Anlam"],
  ["example", "Örnek cümle"],
  ["tags", "Etiket"],
  ["level", "Seviye"],
  ["type", "Kelime türü"],
  ["translation", "Cümle çevirisi"],
] as const;
export type TransferField = (typeof TRANSFER_FIELDS)[number][0];
export type ColumnMapping = Record<TransferField, number | null>;
export type ParsedTable = {
  rows: string[][];
  separator: Separator;
  warnings: string[];
  columns: string[];
  globalTags: string[];
  headerSuggested: boolean;
  anki: boolean;
};
export const label = (field: TransferField) =>
  TRANSFER_FIELDS.find(([key]) => key === field)![1];
const normalizeHeader = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]/g, "");
const aliases: Record<TransferField, string[]> = {
  word: [
    "word",
    "kelime",
    "ifade",
    "english",
    "ingilizce",
    "front",
    "on",
    "term",
  ],
  meaning: [
    "meaning",
    "anlam",
    "turkce",
    "translation",
    "back",
    "arka",
    "definition",
  ],
  example: [
    "example",
    "example sentence",
    "sentence",
    "ornek",
    "ornek cumle",
    "cumle",
  ],
  tags: ["tags", "tag", "etiket", "etiketler"],
  level: ["level", "seviye", "cefr"],
  type: ["type", "pos", "word type", "kelime turu", "tur"],
  translation: [
    "example translation",
    "sentence translation",
    "cumle cevirisi",
    "ornek cevirisi",
  ],
};
export function checkTransferFile(name: string, size: number) {
  const extension = name.split(".").at(-1)?.toLowerCase();
  if (!["csv", "tsv", "txt"].includes(extension ?? ""))
    throw Error(
      "Yalnız CSV, TSV veya UTF-8 TXT metni seç. Anki .apkg paketleri yalnız masaüstü uygulamasında açılır; Excel .xlsx desteklenmiyor.",
    );
  if (!Number.isFinite(size) || size <= 0 || size > MAX_TRANSFER_BYTES)
    throw Error("Kelime dosyası boş olmamalı ve en fazla 5 MB olmalı.");
}
// Strict UTF-8 decoding also works on native engines without TextDecoder.
export function decodeTransferBytes(bytes: Uint8Array): string {
  if (!bytes.length || bytes.length > MAX_TRANSFER_BYTES)
    throw Error("Kelime dosyası boş olmamalı ve en fazla 5 MB olmalı.");
  let part = "";
  const parts: string[] = [];
  for (let i = 0; i < bytes.length;) {
    const first = bytes[i++];
    let code = first,
      count = 0,
      min = 0;
    if (first >= 0xc2 && first <= 0xdf) {
      code = first & 31;
      count = 1;
      min = 0x80;
    } else if (first >= 0xe0 && first <= 0xef) {
      code = first & 15;
      count = 2;
      min = 0x800;
    } else if (first >= 0xf0 && first <= 0xf4) {
      code = first & 7;
      count = 3;
      min = 0x10000;
    } else if (first >= 0x80)
      throw Error(
        "Dosya geçerli UTF-8 değil. UTF-8 biçiminde yeniden dışa aktar.",
      );
    for (let n = 0; n < count; n++) {
      const next = bytes[i++];
      if (next === undefined || (next & 0xc0) !== 0x80)
        throw Error(
          "Dosya geçerli UTF-8 değil. UTF-8 biçiminde yeniden dışa aktar.",
        );
      code = (code << 6) | (next & 63);
    }
    if (
      code < min ||
      code > 0x10ffff ||
      (code >= 0xd800 && code <= 0xdfff) ||
      code === 0
    )
      throw Error(
        "Dosya geçerli UTF-8 metni değil. UTF-8 biçiminde yeniden dışa aktar.",
      );
    part += String.fromCodePoint(code);
    if (part.length >= 8192) {
      parts.push(part);
      part = "";
    }
  }
  parts.push(part);
  return parts.join("").replace(/^\uFEFF/, "");
}
function delimited(
  text: string,
  separator: Separator,
): { rows: string[][]; comments: string[] } {
  const rows: string[][] = [],
    comments: string[] = [];
  let row: string[] = [],
    field = "",
    quoted = false,
    closed = false,
    line = 1,
    startLine = 1;
  function pushField() {
    row.push(field);
    field = "";
    closed = false;
    if (row.length > MAX_TRANSFER_COLUMNS)
      throw Error("Dosyada en fazla 64 sütun olabilir.");
  }
  function pushRow() {
    pushField();
    if (row.some((v) => v.trim())) rows.push(row);
    row = [];
    if (rows.length > MAX_TRANSFER_ROWS + 1)
      throw Error("Bir dosyada en fazla 10.000 kelime satırı olabilir.");
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === "\0") throw Error("Dosyada geçersiz sıfır karakteri var.");
    if (!quoted && !closed && !row.length && !field && char === "#") {
      let end = i;
      while (end < text.length && !/[\r\n]/.test(text[end])) end++;
      comments.push(text.slice(i, end));
      i = end - 1;
      continue;
    }
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else {
        field += char;
        if (char === "\n" || (char === "\r" && text[i + 1] !== "\n")) line++;
      }
      continue;
    }
    if (char === separator) {
      pushField();
      continue;
    }
    if (char === "\r" || char === "\n") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      pushRow();
      line++;
      startLine = line;
      continue;
    }
    if (closed)
      throw Error(`${line}. satırda kapanan tırnaktan sonra ayraç bekleniyor.`);
    if (char === '"') {
      if (field.length)
        throw Error(
          `${line}. satırda tırnak alanın başında olmalı. İç tırnakları çift yaz.`,
        );
      quoted = true;
      startLine = line;
    } else field += char;
  }
  if (quoted) throw Error(`${startLine}. satırdan başlayan tırnak kapanmamış.`);
  if (field.length || row.length || closed) pushRow();
  return { rows, comments };
}
export function parseWordTable(
  text: string,
  separator: Separator | "auto" = "auto",
): ParsedTable {
  if (text.length > MAX_TRANSFER_BYTES || !text.trim())
    throw Error("Kelime dosyası boş veya çok büyük.");
  text = text.replace(/^\uFEFF/, "");
  let specified: Separator | undefined;
  for (const line of text.split(/\r\n|\r|\n/)) {
    if (!line.startsWith("#")) break;
    const found = line.match(/^#separator:(.*)$/i);
    if (found) {
      const value = found[1] === "\t" ? "tab" : found[1].trim().toLowerCase();
      specified = (
        {
          tab: "\t",
          comma: ",",
          semicolon: ";",
          "\t": "\t",
          ",": ",",
          ";": ";",
        } as Record<string, Separator>
      )[value];
      if (!specified)
        throw Error(
          "Bu Anki ayıracı desteklenmiyor. Virgül, noktalı virgül veya sekme ile dışa aktar.",
        );
    }
  }
  let chosen: Separator = separator === "auto" ? (specified ?? ",") : separator;
  if (separator === "auto" && !specified) {
    const candidates = ([",", "\t", ";"] as Separator[])
      .map((s) => {
        try {
          const parsed = delimited(text, s);
          const widths = parsed.rows.map((r) => r.length);
          const max = Math.max(0, ...widths);
          const same = widths.filter((w) => w === max).length;
          return {
            s,
            score:
              max > 1 ? (same / Math.max(1, widths.length)) * 100 + max : -1,
          };
        } catch {
          return { s, score: -2 };
        }
      })
      .sort((a, b) => b.score - a.score);
    chosen = candidates[0].s;
  }
  const { rows, comments } = delimited(text, chosen);
  if (!rows.length) throw Error("Dosyada kelime satırı yok.");
  const metadata = (key: string) =>
    comments
      .find((line) => line.toLowerCase().startsWith(`#${key}:`))
      ?.slice(key.length + 2);
  const columnsValue = metadata("columns");
  const columns = columnsValue
    ? (delimited(columnsValue, chosen).rows[0] ?? [])
    : [];
  const warnings: string[] = [];
  if (comments.length)
    warnings.push(
      "Anki/açıklama satırları kelime olarak alınmadı. Deste, not türü, GUID, medya ve tekrar zamanları aktarılmaz.",
    );
  if (metadata("html")?.trim().toLowerCase() === "true")
    warnings.push(
      "HTML alanları düz metin olarak korunur; etiketler çalıştırılmaz. Anki cloze şablonları dönüştürülmez.",
    );
  const widths = new Set(rows.map((r) => r.length));
  if (widths.size > 1)
    warnings.push(
      "Satırlardaki sütun sayıları farklı. Eksik hücreler boş kabul edilir; fazla sütunlar önizlemede eşleştirilebilir.",
    );
  const headerSuggested =
    !columns.length &&
    rows[0].some((v) =>
      aliases.word.map(normalizeHeader).includes(normalizeHeader(v)),
    ) &&
    rows[0].filter((v) =>
      Object.values(aliases).some((list) =>
        list.map(normalizeHeader).includes(normalizeHeader(v)),
      ),
    ).length >= 2;
  return {
    rows,
    separator: chosen,
    warnings,
    columns,
    globalTags: (metadata("tags") ?? "").trim().split(/\s+/).filter(Boolean),
    headerSuggested,
    anki: comments.some((line) =>
      /^#(?:separator|columns|tags|html):/i.test(line),
    ),
  };
}
export function tableColumns(table: ParsedTable, header: boolean): string[] {
  const count = Math.max(
    table.columns.length,
    ...table.rows.map((r) => r.length),
  );
  return Array.from(
    { length: count },
    (_, index) =>
      (header ? table.rows[0][index] : table.columns[index]) ??
      `Sütun ${index + 1}`,
  );
}
export function suggestMapping(
  table: ParsedTable,
  header: boolean,
): ColumnMapping {
  const names = tableColumns(table, header);
  const used = new Set<number>();
  const mapping = {} as ColumnMapping;
  for (const [key] of TRANSFER_FIELDS) {
    const index = names.findIndex(
      (name, i) =>
        !used.has(i) &&
        aliases[key].some(
          (alias) => normalizeHeader(alias) === normalizeHeader(name),
        ),
    );
    mapping[key] = index < 0 ? null : index;
    if (index >= 0) used.add(index);
  }
  return mapping;
}
