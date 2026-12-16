import { useCallback, useRef, useState } from "react";
import {
  downloadDiagnostics,
  loadSystem,
  runAutoBackup,
  saveSystem,
  signOut,
  type AutoBackupSettings,
  type SystemSettings,
} from "../../system-client";
import { errorMessage } from "../types";

type Job = "" | "offline" | "schedule" | "run" | "signout";
export function useSystem(setNotice: (message: string) => void) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [job, setJob] = useState<Job>("");
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [draft, setDraft] = useState<AutoBackupSettings | null>(null);
  const [error, setError] = useState("");
  const busy = useRef(false);

  const apply = useCallback((next: SystemSettings, keepDraft = false) => {
    setSettings(next);
    if (!keepDraft)
      setDraft({
        ...next.autoBackup,
        // A confined server has one place for backups; start there.
        folder: next.autoBackup.folder || next.backupRoot,
      });
  }, []);
  async function show() {
    setOpen(true);
    setError("");
    setLoading(true);
    try {
      apply(await loadSystem());
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setLoading(false);
    }
  }
  async function run(kind: Job, action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setJob(kind);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      busy.current = false;
      setJob("");
    }
  }
  return {
    open,
    loading,
    job,
    settings,
    draft,
    error,
    show,
    close: () => {
      if (!busy.current) setOpen(false);
    },
    setDraft: (change: Partial<AutoBackupSettings>) =>
      setDraft((current) => (current ? { ...current, ...change } : current)),
    // Whether the form differs from what the server has stored.
    dirty:
      !!settings &&
      !!draft &&
      JSON.stringify(draft) !==
        JSON.stringify({
          ...settings.autoBackup,
          folder: settings.autoBackup.folder || settings.backupRoot,
        }),
    toggleOffline: (value: boolean) =>
      run("offline", async () => {
        apply(await saveSystem({ offlineMode: value }), true);
        setNotice(
          value
            ? "Çevrimdışı mod açık. Uygulama internete bağlanmayacak."
            : "Çevrimdışı mod kapalı.",
        );
      }),
    saveSchedule: () =>
      run("schedule", async () => {
        if (!draft) return;
        apply(
          await saveSystem({
            autoBackup: { ...draft, folder: draft.folder.trim() },
          }),
        );
        setNotice(
          draft.enabled
            ? "Otomatik yedek ayarları kaydedildi."
            : "Otomatik yedek kapalı.",
        );
      }),
    backupNow: () =>
      run("run", async () => {
        const result = await runAutoBackup();
        apply(result, true);
        setNotice(`Yedek alındı: ${result.file ?? ""}`);
      }),
    signOut: () => run("signout", () => signOut()),
    downloadReport: downloadDiagnostics,
  };
}
export type SystemController = ReturnType<typeof useSystem>;
