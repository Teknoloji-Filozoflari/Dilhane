import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  emptyDesk,
  englishLibrary,
  validateLibrary,
  type Library,
} from "./library";

const STORAGE_KEY = "english-desk-native-v1";
const SINGLE_LANGUAGE_COPY = STORAGE_KEY + ".single-language";
// The stored text while it is still the notebook of a version that knew one
// language; kept aside when the first save replaces it.
let singleLanguage: string | null = null;
export async function loadLibrary(): Promise<Library> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw === null) return englishLibrary(emptyDesk());
  const stored = JSON.parse(raw);
  const library = validateLibrary(stored);
  singleLanguage = stored.version === 2 ? null : raw;
  return library;
}
export async function saveLibrary(
  library: Library,
  _base?: Library,
  _options?: { keepCopy?: boolean },
): Promise<Library> {
  const checked = validateLibrary(library);
  if (singleLanguage !== null) {
    // Storage that is nearly full must not stop the person from saving.
    await AsyncStorage.setItem(SINGLE_LANGUAGE_COPY, singleLanguage).catch(
      () => {},
    );
    singleLanguage = null;
  }
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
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
