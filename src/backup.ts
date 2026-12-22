import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { Library } from "./library";
import type {
  BackupImport,
  BackupOptions,
  LibraryRestoreOptions,
  RestoreSummary,
} from "./backup-types";
import {
  libraryCounts,
  makeLibraryBackup,
  parseLibraryBackup,
  planLibraryRestore,
} from "./library-backup";
import { saveLibrary } from "./storage";

export async function exportBackup(
  library: Library,
  options: BackupOptions,
): Promise<void> {
  if (!(await Sharing.isAvailableAsync()))
    throw Error("Bu cihazda dosya paylaşımı desteklenmiyor.");
  const file = new File(Paths.cache, `english-desk-${Date.now()}.json`);
  file.create();
  file.write(
    JSON.stringify(
      makeLibraryBackup(library, { ...options, includeAudio: false }),
      null,
      2,
    ),
  );
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    UTI: "public.json",
    dialogTitle: "English Desk yedeğini kaydet",
  });
}
export async function chooseBackup(): Promise<BackupImport | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/plain"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset.size && asset.size > 20_000_000)
    throw Error("JSON yedeği en fazla 20 MB olabilir.");
  const bundle = parseLibraryBackup(
    JSON.parse(await new File(asset.uri).text()),
  );
  return {
    bundle,
    sections: bundle.sections,
    counts: libraryCounts(bundle, []),
    warnings: [],
  };
}
export async function unlockBackup(
  _source: BackupImport,
  _password: string,
): Promise<BackupImport> {
  throw Error("Şifreli yedekler yalnız bilgisayardaki sürümde açılır.");
}
export async function previewRestore(
  source: BackupImport,
  options: LibraryRestoreOptions,
  current: Library,
  _signal?: AbortSignal,
): Promise<{ summary: RestoreSummary; warnings: string[] }> {
  if (!source.bundle) throw Error("Yedek bulunamadı.");
  const plan = planLibraryRestore(current, source.bundle, options, []);
  return { summary: plan.summary, warnings: plan.warnings };
}
export async function applyBackup(
  source: BackupImport,
  options: LibraryRestoreOptions,
  current: Library,
): Promise<Library> {
  if (!source.bundle) throw Error("Yedek bulunamadı.");
  const plan = planLibraryRestore(current, source.bundle, options, []);
  await saveLibrary(plan.data);
  return plan.data;
}

export async function discardBackup(_source: BackupImport): Promise<void> {}
