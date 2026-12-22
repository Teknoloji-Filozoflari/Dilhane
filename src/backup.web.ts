import type { Library } from "./library";
import { acceptSavedLibrary, notebookRevision } from "./storage.web";
import type {
  BackupImport,
  BackupOptions,
  LibraryRestoreOptions,
  RestoreSummary,
} from "./backup-types";

async function api(path: string, body: unknown, signal?: AbortSignal) {
  const response = await fetch("/api/backups/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Yedek işlemleri için uygulamayı yerel başlatıcıyla aç.");
  const result = await response.json();
  if (!response.ok) throw Error(result.error ?? "Yedek işlemi başarısız.");
  return result;
}
export async function exportBackup(
  _library: Library,
  options: BackupOptions,
): Promise<void> {
  const result = await api("export", {
    ...options,
    revision: notebookRevision(),
  });
  const link = document.createElement("a");
  link.href = result.downloadUrl;
  link.download = result.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
export async function chooseBackup(): Promise<BackupImport | null> {
  const { getDocumentAsync } = await import("expo-document-picker");
  const result = await getDocumentAsync({
    type: [
      "application/zip",
      "application/x-zip-compressed",
      "application/json",
      "text/plain",
      "application/octet-stream",
    ],
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset.file) throw Error("Dosya okunamadı.");
  if (asset.file.size > 2_000_000_000)
    throw Error("Yedek en fazla 2 GB olabilir.");
  const form = new FormData();
  form.append("backup", asset.file, asset.name);
  const response = await fetch("/api/backups/preview", {
    method: "POST",
    body: form,
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Yedek için yerel uygulama sunucusu gerekli.");
  const source = await response.json();
  if (!response.ok) throw Error(source.error ?? "Yedek okunamadı.");
  return source;
}
export async function unlockBackup(
  source: BackupImport,
  password: string,
): Promise<BackupImport> {
  return api("unlock", { token: source.token, password });
}
export async function previewRestore(
  source: BackupImport,
  options: LibraryRestoreOptions,
  current: Library,
  signal?: AbortSignal,
): Promise<{ summary: RestoreSummary; warnings: string[] }> {
  return api(
    "plan",
    { token: source.token, ...options, revision: notebookRevision() },
    signal,
  );
}
export async function applyBackup(
  source: BackupImport,
  options: LibraryRestoreOptions,
  _current: Library,
): Promise<Library> {
  const result = await api("restore", {
    token: source.token,
    ...options,
    revision: notebookRevision(),
  });
  return acceptSavedLibrary(result);
}

export async function discardBackup(source: BackupImport): Promise<void> {
  if (source.token) await api("discard", { token: source.token });
}
