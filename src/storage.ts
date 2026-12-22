import AsyncStorage from "@react-native-async-storage/async-storage";
import { Notebook, validateNotebook } from "./model";
import { initialNotebook } from "./sample";

const STORAGE_KEY = "english-desk-native-v1";
export async function loadNotebook(): Promise<Notebook> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw === null
    ? JSON.parse(JSON.stringify(initialNotebook))
    : validateNotebook(JSON.parse(raw));
}
export async function saveNotebook(
  notebook: Notebook,
  _base?: Notebook,
): Promise<Notebook> {
  const checked = validateNotebook(notebook);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
  return notebook;
}
// The notebook on the device has no second writer.
export function watchNotebook(
  _onNewer: (accept: () => Notebook | null) => void,
): { check: () => Promise<void>; stop: () => void } {
  return { check: async () => {}, stop: () => {} };
}

export type NotebookSnapshot = { id: string; createdAt: string; size: number };
// Automatic copies are kept by the local web server only.
export const snapshotsSupported = false;
export async function listSnapshots(): Promise<NotebookSnapshot[]> {
  return [];
}
export async function restoreSnapshot(_id: string): Promise<Notebook> {
  throw new Error(
    "Otomatik kopyalar yalnız bilgisayardaki yerel web sürümünde tutulur.",
  );
}
