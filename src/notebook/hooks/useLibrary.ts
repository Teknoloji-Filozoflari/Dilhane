import { useEffect, useRef, useState } from "react";
import { loadActiveLanguage, saveActiveLanguage } from "../../active-language";
import { LANGUAGES, type LanguageCode } from "../../languages";
import {
  deskCodes,
  emptyDesk,
  englishLibrary,
  withDesk,
  withoutDesk,
  type Library,
} from "../../library";
import { loadLibrary, saveLibrary, watchLibrary } from "../../storage";
import { errorMessage } from "../types";

type CommitOptions = {
  // Allowed while the stored library cannot be read, to replace it.
  recovery?: boolean;
  onError?: (message: string) => void;
};

// Owns everything that is stored and the choice of the open language. Screens
// work on one desk of it through useNotebook.
export function useLibrary() {
  const [library, setLibrary] = useState<Library>(() =>
    englishLibrary(emptyDesk()),
  );
  const libraryRef = useRef(library);
  const [preferred, setPreferred] = useState<LanguageCode | null>(null);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const show = (next: Library) => {
    libraryRef.current = next;
    setLibrary(next);
  };
  useEffect(() => {
    let active = true;
    void loadActiveLanguage().then(async (code) => {
      try {
        const value = await loadLibrary();
        if (active) show(value);
      } catch (error) {
        if (active)
          setStorageError(
            `Kayıtlar okunamadı: ${errorMessage(error)} Mevcut verilerin üzerine yazılmadı. Otomatik kopyalardan veya yedekten geri dönebilirsin.`,
          );
      }
      if (!active) return;
      setPreferred(code);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  // Follow what other devices save to the same library. A change being saved
  // from here comes first; the next check picks the newer copy up again.
  const checkRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    if (!ready || storageError) return;
    const watcher = watchLibrary((accept) => {
      if (busyRef.current) return;
      const newer = accept();
      if (!newer) return;
      show(newer);
      setNotice("Başka cihazda yapılan değişiklikler yüklendi.");
    });
    checkRef.current = watcher.check;
    return watcher.stop;
  }, [ready, storageError]);

  async function commit(
    operation: (current: Library) => Promise<Library>,
    { recovery = false, onError }: CommitOptions = {},
  ) {
    if (busyRef.current) return false;
    if (storageError && !recovery) {
      setNotice(
        "Kayıt sorunu giderilene kadar düzenleme kapalı. Önce yedeğini geri yükle.",
      );
      return false;
    }
    busyRef.current = true;
    setBusy(true);
    let failed = false;
    try {
      show(await operation(libraryRef.current));
      setStorageError("");
      return true;
    } catch (error) {
      failed = true;
      const message = `Kaydedilemedi: ${errorMessage(error)}`;
      setNotice(message);
      onError?.(message);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
      // After a conflict the screen must show what the server really has.
      if (failed) void checkRef.current();
    }
  }

  const languages = deskCodes(library);
  // A language removed on another device leaves this one on the next in line.
  const language =
    preferred && languages.includes(preferred) ? preferred : languages[0];
  function select(code: LanguageCode) {
    if (busyRef.current) return;
    saveActiveLanguage(code);
    setPreferred(code);
  }
  async function add(code: LanguageCode) {
    const saved = await commit(async (current) =>
      current.desks[code]
        ? current
        : saveLibrary(withDesk(current, code, emptyDesk()), current),
    );
    if (!saved) return false;
    select(code);
    setNotice(`${LANGUAGES[code].name} masan hazır.`);
    return true;
  }
  async function remove(code: LanguageCode) {
    const removed = await commit(async (current) =>
      saveLibrary(withoutDesk(current, code), current, { keepCopy: true }),
    );
    if (removed) setNotice(`${LANGUAGES[code].name} kaldırıldı.`);
    return removed;
  }
  return {
    library,
    libraryRef,
    languages,
    language,
    select,
    add,
    remove,
    commit,
    ready,
    storageError,
    busy,
    notice,
    setNotice,
  };
}
export type LibraryController = ReturnType<typeof useLibrary>;
