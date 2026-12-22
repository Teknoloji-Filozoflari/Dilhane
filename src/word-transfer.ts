import {
  isLevel,
  validateNotebook,
  wordLevel,
  type Notebook,
  type Word,
} from "./model.ts";
import { splitArticle, withArticle } from "./german.ts";
import type { LanguageCode } from "./languages.ts";
import { normalizeWord } from "./word-enrichment.ts";
import { wordTypeKey } from "./word-types.ts";
import { validateWordTags } from "./word-context.ts";
import {
  label,
  MAX_TRANSFER_BYTES,
  MAX_TRANSFER_ROWS,
  TRANSFER_FIELDS,
  tableColumns,
  type ColumnMapping,
  type ParsedTable,
  type TransferField,
} from "./word-transfer-table.ts";
export {
  MAX_TRANSFER_BYTES,
  MAX_TRANSFER_COLUMNS,
  MAX_TRANSFER_ROWS,
  TRANSFER_FIELDS,
  checkTransferFile,
  decodeTransferBytes,
  parseWordTable,
  suggestMapping,
  tableColumns,
} from "./word-transfer-table.ts";
export type {
  ColumnMapping,
  ParsedTable,
  Separator,
  TransferField,
} from "./word-transfer-table.ts";
export type TransferOptions = {
  mapping: ColumnMapping;
  header: boolean;
  duplicates: "skip" | "fill";
  tags: "auto" | "anki";
  // A card whose word type is still empty counts as the same word whatever
  // type the row names. Built-in packs use this so they never add a second
  // copy of a card the learner has not typed yet.
  matchUntyped?: boolean;
  // Of the notebook that takes the words; English when left out.
  language?: LanguageCode;
};
export type TransferRow = {
  row: number;
  word: string;
  status: "add" | "match" | "skip" | "invalid";
  reason: string;
  targetId?: string;
  record?: Word;
  changes?: string[];
};
export type TransferPlan = {
  rows: TransferRow[];
  added: number;
  matched: number;
  skipped: number;
  invalid: number;
  duplicates: number;
  signature: string;
};
function tagsFromCell(value: string, mode: TransferOptions["tags"]): string[] {
  if (!value.trim()) return [];
  if (mode === "auto" && value.trim().startsWith("[")) {
    try {
      return validateWordTags(JSON.parse(value));
    } catch {
      throw Error("Etiket JSON listesi geçersiz.");
    }
  }
  return validateWordTags(
    value
      .split(mode === "anki" ? /\s+/ : /[,;\n]/)
      .map((t) => t.trim())
      .filter(Boolean),
  );
}
function typeIdentity(type: string) {
  const key = wordTypeKey(type);
  return key === "other" ? normalizeWord(type) : key;
}
export function transferSignature(data: Notebook): string {
  return JSON.stringify(data.words);
}
export function planWordImport(
  data: Notebook,
  table: ParsedTable,
  options: TransferOptions,
): TransferPlan {
  const count = tableColumns(table, options.header).length;
  if (options.mapping.word === null) throw Error("Kelime sütununu eşleştir.");
  const selected = Object.values(options.mapping).filter(
    (i): i is number => i !== null,
  );
  if (
    selected.some((i) => !Number.isInteger(i) || i < 0 || i >= count) ||
    new Set(selected).size !== selected.length
  )
    throw Error("Her alan için farklı ve geçerli bir sütun seç.");
  const source = table.rows.slice(options.header ? 1 : 0);
  if (source.length > MAX_TRANSFER_ROWS)
    throw Error("Bir dosyada en fazla 10.000 kelime satırı olabilir.");
  const globalTags = validateWordTags(table.globalTags);
  const rows: TransferRow[] = [],
    newRecords = new Set<Word>(),
    seenTargets = new Set<string>(),
    lookup = new Map<string, Word[]>();
  for (const word of data.words) {
    const key = normalizeWord(word.word),
      group = lookup.get(key) ?? [];
    group.push(word);
    lookup.set(key, group);
  }
  for (let index = 0; index < source.length; index++) {
    const values = Object.fromEntries(
      TRANSFER_FIELDS.map(([key]) => [
        key,
        options.mapping[key] === null
          ? ""
          : (source[index][options.mapping[key]!] ?? ""),
      ]),
    ) as Record<TransferField, string>;
    const base = {
      row: index + 1 + (options.header ? 1 : 0),
      word: values.word.trim(),
    };
    try {
      if (!base.word) throw Error("Kelime boş.");
      if (
        base.word.length > 500 ||
        values.meaning.length > 10000 ||
        values.example.length > 10000 ||
        values.translation.length > 10000 ||
        values.type.length > 100
      )
        throw Error("Kelime/alan uzunluk sınırı aşıldı.");
      const level = values.level.trim().toUpperCase();
      if (level && !isLevel(level))
        throw Error("Seviye A1, A2, B1, B2, C1 veya C2 olmalı.");
      const tags = validateWordTags([
        ...new Set([...tagsFromCell(values.tags, options.tags), ...globalTags]),
      ]);
      const { article, word } =
        options.language === "de"
          ? splitArticle(base.word, wordTypeKey(values.type) === "noun")
          : { article: "" as const, word: base.word };
      const record: Word = {
        id: `transfer-preview-${index}`,
        word,
        ...(article ? { noun: { article, plural: "" } } : {}),
        meaning: values.meaning.trim(),
        type: values.type.trim() || (article ? "noun" : ""),
        synonyms: "",
        antonyms: "",
        example: values.example,
        translation: values.translation,
        storyId: "",
        level,
        ...(tags.length ? { tags } : {}),
      };
      const key = normalizeWord(record.word),
        group = lookup.get(key) ?? [];
      const candidates = group.filter(
        (w) =>
          !record.type ||
          typeIdentity(w.type) === typeIdentity(record.type) ||
          (options.matchUntyped === true && !w.type.trim()),
      );
      if (candidates.length > 1) {
        rows.push({
          ...base,
          status: "skip",
          reason:
            "Birden fazla mevcut tür/kart eşleşiyor. Tür sütununu eşleştir veya mevcut kartı tek tek düzenle.",
        });
        continue;
      }
      const existing = candidates[0];
      if (!existing) {
        group.push(record);
        lookup.set(key, group);
        newRecords.add(record);
        rows.push({
          ...base,
          status: "add",
          reason: "Yeni kelime kartı.",
          record,
        });
        continue;
      }
      if (newRecords.has(existing)) {
        rows.push({
          ...base,
          status: "skip",
          reason:
            "Dosya içinde yinelenen kelime/tür. İlk geçerli satır korunur.",
        });
        continue;
      }
      if (seenTargets.has(existing.id)) {
        rows.push({
          ...base,
          status: "skip",
          targetId: existing.id,
          reason:
            "Dosya içinde aynı mevcut kart yineleniyor. İlk geçerli satır korunur.",
        });
        continue;
      }
      if (options.duplicates === "skip") {
        seenTargets.add(existing.id);
        rows.push({
          ...base,
          status: "skip",
          targetId: existing.id,
          reason: "Mevcut kart eşleşti; değiştirilmeden atlanacak.",
        });
        continue;
      }
      const next = { ...existing };
      const changes: string[] = [];
      for (const field of [
        "meaning",
        "example",
        "translation",
        "level",
        "type",
      ] as const)
        if (
          !(
            field === "level" ? wordLevel(existing, data.stories) : next[field]
          )?.trim() &&
          record[field]?.trim()
        ) {
          next[field] = record[field];
          changes.push(label(field));
        }
      const union = validateWordTags([
        ...new Set([...(existing.tags ?? []), ...tags]),
      ]);
      if (JSON.stringify(union) !== JSON.stringify(existing.tags ?? [])) {
        next.tags = union;
        changes.push("Etiket");
      }
      if (!changes.length) {
        seenTargets.add(existing.id);
        rows.push({
          ...base,
          status: "skip",
          targetId: existing.id,
          reason: "Mevcut kartta tamamlanacak boş alan veya yeni etiket yok.",
        });
        continue;
      }
      group[group.indexOf(existing)] = next;
      seenTargets.add(existing.id);
      rows.push({
        ...base,
        status: "match",
        targetId: existing.id,
        reason: "Yalnız boş alanlar ve yeni etiketler tamamlanacak.",
        record: next,
        changes,
      });
    } catch (error) {
      rows.push({
        ...base,
        status: "invalid",
        reason: error instanceof Error ? error.message : "Satır geçersiz.",
      });
    }
  }
  const added = rows.filter((r) => r.status === "add").length;
  if (data.words.length + added > 10000)
    throw Error(
      "İçe aktarma toplam 10.000 kelime kartı sınırını aşar. Dosyayı küçült.",
    );
  return {
    rows,
    added,
    matched: rows.filter((r) => r.status === "match").length,
    skipped: rows.filter((r) => r.status === "skip").length,
    invalid: rows.filter((r) => r.status === "invalid").length,
    duplicates: rows.filter((r) => r.status === "skip" || r.status === "match")
      .length,
    signature: transferSignature(data),
  };
}
export function applyWordImport(
  data: Notebook,
  plan: TransferPlan,
  makeId: () => string,
): Notebook {
  if (transferSignature(data) !== plan.signature)
    throw Error(
      "Kelime koleksiyonu önizlemeden sonra değişti. Önizlemeyi yenile ve yeniden onayla.",
    );
  if (!plan.added && !plan.matched) return data;
  const words = [...data.words];
  const ids = new Set(words.map((w) => w.id));
  for (const row of plan.rows) {
    if (row.status === "add" && row.record) {
      const id = makeId();
      if (!id || ids.has(id))
        throw Error("Yeni kelime kimliği çakıştı. Yeniden dene.");
      ids.add(id);
      words.push({ ...row.record, id });
    } else if (row.status === "match" && row.targetId && row.record) {
      const index = words.findIndex((w) => w.id === row.targetId);
      if (index < 0) throw Error("Eşleşen kart bulunamadı. Önizlemeyi yenile.");
      words[index] = { ...row.record, id: row.targetId };
    }
  }
  return validateNotebook({ ...data, words });
}
export function exportWordTable(
  data: Notebook,
  format: "csv" | "tsv" | "anki",
): { text: string; extension: string; mime: string; warnings: string[] } {
  const separator = format === "csv" ? "," : "\t";
  const headers = [
    "Word",
    "Meaning",
    "Example",
    "Tags",
    "Level",
    "Type",
    "Sentence translation",
  ];
  const quote = (value: string) =>
    /["\r\n]/.test(value) || value.includes(separator) || value.startsWith("#")
      ? `"${value.replace(/"/g, '""')}"`
      : value;
  let changedTags = 0;
  const rows = data.words.map((w) => {
    let tags = JSON.stringify(w.tags ?? []);
    if (format === "anki") {
      if (w.tags?.some((t) => /\s/.test(t))) changedTags++;
      tags = (w.tags ?? []).map((t) => t.replace(/\s+/g, "_")).join(" ");
    }
    return [
      withArticle(w),
      w.meaning,
      w.example,
      tags,
      wordLevel(w, data.stories),
      w.type,
      w.translation,
    ]
      .map(quote)
      .join(separator);
  });
  const preamble =
    format === "anki"
      ? `#separator:Tab\r\n#html:false\r\n#columns:${headers.join("\t")}\r\n`
      : headers.join(separator) + "\r\n";
  const text =
    "\uFEFF" + preamble + rows.join("\r\n") + (rows.length ? "\r\n" : "");
  let size = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    size += code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (size > MAX_TRANSFER_BYTES)
      throw Error(
        "Metin aktarımı 5 MB sınırını aşıyor. Tam koleksiyon için JSON/ZIP yedeğini kullan.",
      );
  }
  return {
    text,
    extension: format === "csv" ? "csv" : "tsv",
    mime: format === "csv" ? "text/csv" : "text/tab-separated-values",
    warnings: changedTags
      ? [
          `${changedTags} kartın Anki etiketlerindeki boşluklar alt çizgiye dönüştürülür; uygulamadaki etiketler değişmez.`,
        ]
      : [],
  };
}
