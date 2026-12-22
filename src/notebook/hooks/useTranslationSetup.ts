import { useCallback, useEffect, useRef, useState } from "react";
import {
  startTranslationInstall,
  translationSetupAvailable,
  translationStatus,
  type TranslationStatus,
} from "../../translation-client";
import type { Language } from "../../languages";
import { errorMessage } from "../types";

export function useTranslationSetup(
  { code, translation }: Language,
  setNotice: (message: string) => void,
) {
  const available = translationSetupAvailable && translation;
  const [status, setStatus] = useState<TranslationStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const wasInstalling = useRef(false);
  const refresh = useCallback(async () => {
    try {
      const next = await translationStatus(code);
      setStatus(next);
      setError("");
      if (wasInstalling.current && !next.installing && next.ready)
        setNotice(
          "Türkçe çeviri kuruldu. Kelimelerim > Eksikleri tamamla artık çalışır.",
        );
      wasInstalling.current = next.installing;
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, [setNotice, code]);
  useEffect(() => {
    if (available) void refresh();
  }, [refresh, available]);
  const installing = !!status?.installing;
  useEffect(() => {
    if (!installing) return;
    const timer = setInterval(() => void refresh(), 1500);
    return () => clearInterval(timer);
  }, [installing, refresh]);
  async function install() {
    setError("");
    try {
      const next = await startTranslationInstall(code);
      wasInstalling.current = next.installing;
      setStatus(next);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }
  return {
    status,
    // The sidebar offers the install only where it can run and is still needed.
    needed: !!status?.supported && (!status.ready || installing),
    open,
    show: () => {
      setOpen(true);
      void refresh();
    },
    close: () => setOpen(false),
    install,
    error: error || status?.error || "",
  };
}
export type TranslationSetupController = ReturnType<typeof useTranslationSetup>;
