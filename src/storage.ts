import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Paths } from "expo-file-system";
import {
  emptyDesk,
  englishLibrary,
  validateLibrary,
  type Library,
} from "./library";
import { createSlots } from "./notebook-slots";

const file = (name: string) => new File(Paths.document, name);
const slots = createSlots({
  read: async (name) => (file(name).exists ? file(name).text() : null),
  write: (name, text) => file(name).write(text),
  // Never changed or removed: it is also the copy an older version can open.
  legacy: () => AsyncStorage.getItem("english-desk-native-v1"),
});
export async function loadLibrary(): Promise<Library> {
  const stored = await slots.load();
  return stored === null
    ? englishLibrary(emptyDesk())
    : validateLibrary(stored);
}
export async function saveLibrary(
  library: Library,
  _base?: Library,
  _options?: { keepCopy?: boolean },
): Promise<Library> {
  await slots.save(validateLibrary(library));
  return library;
}
// The notebook on the device has no second writer.
export function watchLibrary(
  _onNewer: (accept: () => Library | null) => void,
): { check: () => Promise<void>; stop: () => void } {
  return { check: async () => {}, stop: () => {} };
}

export type NotebookSnapshot = { id: string; createdAt: string; size: number };
// Automatic copies are kept by the local web server only.
export const snapshotsSupported = false;
export async function listSnapshots(): Promise<NotebookSnapshot[]> {
  return [];
}
export async function restoreSnapshot(_id: string): Promise<Library> {
  throw new Error(
    "Otomatik kopyalar yalnız bilgisayardaki yerel web sürümünde tutulur.",
  );
}
