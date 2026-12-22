import { useEffect, useRef, useState } from "react";
import type { Notebook } from "../../model";
import { loadNotebook, saveNotebook, watchNotebook } from "../../storage";
import { errorMessage } from "../types";
const empty: Notebook = {
  version: 1,
  stories: [],
  words: [],
  grammar: [],
  storyNotes: [],
};
export function useNotebook(
  onNotice: (message: string) => void,
  onSaveError: (message: string) => void,
) {
  const [data, setData] = useState<Notebook>(empty);
  const dataRef = useRef<Notebook>(empty);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  useEffect(() => {
    let active = true;
    loadNotebook()
      .then((value) => {
        if (active) {
          dataRef.current = value;
          setData(value);
        }
      })
      .catch((error) => {
        if (active)
          setStorageError(
            `Kayıtlar okunamadı: ${errorMessage(error)} Mevcut verilerin üzerine yazılmadı. Otomatik kopyalardan veya yedekten geri dönebilirsin.`,
          );
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  // Follow what other devices save to the same notebook. A change being saved
  // from here comes first; the next check picks the newer copy up again.
  const checkRef = useRef<() => Promise<void>>(async () => {});
  const noticeRef = useRef(onNotice);
  useEffect(() => {
    noticeRef.current = onNotice;
  });
  useEffect(() => {
    if (!ready || storageError) return;
    const watcher = watchNotebook((accept) => {
      if (busyRef.current) return;
      const newer = accept();
      if (!newer) return;
      dataRef.current = newer;
      setData(newer);
      noticeRef.current("Başka cihazda yapılan değişiklikler yüklendi.");
    });
    checkRef.current = watcher.check;
    return watcher.stop;
  }, [ready, storageError]);
  async function commit(
    operation: (current: Notebook) => Promise<Notebook>,
    recovery = false,
  ) {
    if (busyRef.current) return false;
    if (storageError && !recovery) {
      onNotice(
        "Kayıt sorunu giderilene kadar düzenleme kapalı. Önce yedeğini geri yükle.",
      );
      return false;
    }
    busyRef.current = true;
    setBusy(true);
    let failed = false;
    try {
      const next = await operation(dataRef.current);
      dataRef.current = next;
      setData(next);
      setStorageError("");
      return true;
    } catch (error) {
      failed = true;
      const message = `Kaydedilemedi: ${errorMessage(error)}`;
      onNotice(message);
      onSaveError(message);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
      // After a conflict the screen must show what the server really has.
      if (failed) void checkRef.current();
    }
  }
  function persist(update: (current: Notebook) => Notebook, recovery = false) {
    return commit(async (current) => {
      const next = update(current);
      if (next === current) return current;
      return saveNotebook(next, current);
    }, recovery);
  }
  return { data, dataRef, ready, storageError, busy, persist, commit };
}
