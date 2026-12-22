import { useRef, useState } from "react";
import {
  listSnapshots,
  restoreSnapshot,
  type NotebookSnapshot,
} from "../../storage";
import { errorMessage } from "../types";
import type { LibraryController } from "./useLibrary";

type Commit = LibraryController["commit"];
export function useSnapshots(
  commit: Commit,
  setNotice: (message: string) => void,
) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);
  const [snapshots, setSnapshots] = useState<NotebookSnapshot[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const workingRef = useRef(false);
  async function show() {
    setOpen(true);
    setSelected(null);
    setError("");
    setLoading(true);
    try {
      setSnapshots(await listSnapshots());
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }
  function close() {
    if (workingRef.current) return;
    setOpen(false);
    setSelected(null);
  }
  async function restore(id: string) {
    if (workingRef.current) return;
    workingRef.current = true;
    setWorking(true);
    setError("");
    let failure = "";
    try {
      const ok = await commit(
        async () => {
          try {
            return await restoreSnapshot(id);
          } catch (error) {
            failure = errorMessage(error);
            throw error;
          }
        },
        { recovery: true },
      );
      if (ok) {
        setOpen(false);
        setSelected(null);
        setNotice(
          "Bütün diller seçtiğin otomatik kopyaya döndü. Önceki hâli de yeni bir kopya olarak saklandı.",
        );
      } else setError(failure || "Kopya geri yüklenemedi.");
    } finally {
      workingRef.current = false;
      setWorking(false);
    }
  }
  return {
    open,
    loading,
    working,
    snapshots,
    selected,
    setSelected,
    error,
    show,
    close,
    restore,
  };
}
export type SnapshotController = ReturnType<typeof useSnapshots>;
