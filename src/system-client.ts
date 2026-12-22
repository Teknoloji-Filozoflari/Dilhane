import { Platform } from "react-native";

// What the local server reports about privacy, automatic backups and access.
export type AutoBackupSettings = {
  enabled: boolean;
  folder: string;
  everyHours: number;
  keep: number;
  includeAudio: boolean;
};
export type AutoBackupStatus = {
  running: boolean;
  lastSuccessAt: number | null;
  lastFile: string;
  lastBytes: number;
  lastError: string;
  lastWarning: string;
  nextRunAt: number | null;
};
export type SystemSettings = {
  offlineMode: boolean;
  offlineLocked: boolean;
  autoBackup: AutoBackupSettings;
  autoBackupStatus: AutoBackupStatus;
  // Set by a server administrator: backups may only go inside this folder.
  backupRoot: string;
  access: { protected: boolean; loopbackOnly: boolean; desktop: boolean };
};
export type SystemPatch = {
  offlineMode?: boolean;
  autoBackup?: Partial<AutoBackupSettings>;
};

// Only the local web/desktop version has a server to ask.
export const systemSupported = Platform.OS === "web";

async function call(
  path: string,
  method: "GET" | "PUT" | "POST",
  body?: unknown,
): Promise<SystemSettings & { file?: string; bytes?: number }> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new Error("Yerel uygulama sunucusuna ulaşılamadı.");
  }
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new Error("Bu ayarlar için uygulamayı yerel başlatıcıyla aç.");
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "İşlem tamamlanamadı.");
  return result;
}

export const loadSystem = () => call("/api/system/settings", "GET");
export const saveSystem = (patch: SystemPatch) =>
  call("/api/system/settings", "PUT", patch);
export const runAutoBackup = () => call("/api/system/auto-backup/run", "POST");
export async function signOut(): Promise<void> {
  await fetch("/api/access/logout", { method: "POST" });
  window.location.reload();
}
// The report arrives as an attachment, so following the link saves a file and
// leaves the page where it is.
export function downloadDiagnostics(): void {
  const link = document.createElement("a");
  link.href = "/api/system/diagnostics";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
