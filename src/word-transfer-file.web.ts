import * as DocumentPicker from "expo-document-picker";
import {
  checkTransferFile,
  decodeTransferBytes,
  exportWordTable,
} from "./word-transfer";
import { wordLevel, type Notebook } from "./model";
import { saveFile } from "./shell.web";
export async function chooseWordTable(): Promise<{
  name: string;
  text: string;
} | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      ".csv",
      ".tsv",
      ".txt",
      ".apkg",
      "text/csv",
      "text/tab-separated-values",
      "text/plain",
    ],
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset.file) throw Error("Kelime dosyası okunamadı.");
  if (/\.apkg$/i.test(asset.name))
    return { name: asset.name, text: await readAnkiPackage(asset.file) };
  checkTransferFile(asset.name, asset.file.size);
  return {
    name: asset.name,
    text: decodeTransferBytes(new Uint8Array(await asset.file.arrayBuffer())),
  };
}
export async function downloadWordTable(
  data: Notebook,
  format: "csv" | "tsv" | "anki",
): Promise<void> {
  const result = exportWordTable(data, format);
  const blob = new Blob([result.text], {
    type: `${result.mime};charset=utf-8`,
  });
  await saveFile(
    blob,
    `english-desk-${format}-${Date.now()}.${result.extension}`,
  );
}

export const ankiPackageSupported = true;
async function ankiRequest(path: string, init: RequestInit) {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw Error("Yerel uygulama sunucusuna ulaşılamadı.");
  }
  if (!response.ok) {
    const result = response.headers
      .get("content-type")
      ?.includes("application/json")
      ? await response.json()
      : {};
    throw Error(result.error ?? "Anki paketi işlenemedi.");
  }
  return response;
}
// The local server reads the package's SQLite collection and returns Anki's
// plain-text note export, so the usual preview and mapping apply.
async function readAnkiPackage(file: Blob): Promise<string> {
  const response = await ankiRequest("/api/anki/import", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: file,
  });
  const result = await response.json();
  return result.text;
}
export async function downloadAnkiPackage(data: Notebook): Promise<number> {
  const words = data.words.map((w) => ({
    id: w.id,
    word: w.word,
    meaning: w.meaning,
    type: w.type,
    example: w.example,
    translation: w.translation,
    level: wordLevel(w, data.stories),
    tags: w.tags ?? [],
  }));
  const response = await ankiRequest("/api/anki/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ words }),
  });
  await saveFile(await response.blob(), `english-desk-${Date.now()}.apkg`);
  return words.filter((w) => w.word.trim()).length;
}
