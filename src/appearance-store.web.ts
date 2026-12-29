import * as DocumentPicker from "expo-document-picker";
import type { Appearance } from "./appearance";

const KEY = "dilhane-appearance";
// Up to 0.3.3 only the mode could be chosen.
const OLD_KEY = "english-desk-theme";
const MAX_EDGE = 2560;

export function readAppearance(): string | null {
  try {
    return (
      localStorage.getItem(KEY) ??
      JSON.stringify({ mode: localStorage.getItem(OLD_KEY) })
    );
  } catch {
    return null;
  }
}

// The picture is kept in the browser's database: it is too large for
// localStorage, and the server never sees it.
function photos<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("dilhane-appearance", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("photos");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const change = db.transaction("photos", mode);
      const request = run(change.objectStore("photos"));
      change.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      change.onabort = () => {
        db.close();
        reject(change.error);
      };
    };
  });
}
async function shrink(file: Blob): Promise<Blob> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  // JPEG has no transparency; without this it would turn black.
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("canvas"))),
      "image/jpeg",
      0.85,
    ),
  );
}
export type PickedPhoto = { uri: string; store: (id: string) => Promise<void> };
export async function pickPhoto(): Promise<PickedPhoto | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: "image/*",
    multiple: false,
    base64: false,
  });
  const file = result.canceled ? null : result.assets[0].file;
  if (!file) return null;
  let photo: Blob;
  try {
    photo = await shrink(file);
  } catch {
    throw new Error("Bu görsel açılamadı. JPG, PNG veya WebP dosyası seç.");
  }
  return {
    uri: URL.createObjectURL(photo),
    store: async (id) =>
      void (await photos("readwrite", (store) => store.put(photo, id))),
  };
}
export async function photoUri(id: string): Promise<string | null> {
  const photo = await photos<unknown>("readonly", (store) => store.get(id));
  return photo instanceof Blob ? URL.createObjectURL(photo) : null;
}
export async function saveAppearance(
  next: Appearance,
  photo?: PickedPhoto,
): Promise<void> {
  if (photo) await photo.store(next.photo);
  localStorage.setItem(KEY, JSON.stringify(next));
  try {
    const kept = await photos("readonly", (store) => store.getAllKeys());
    for (const id of kept)
      if (id !== next.photo)
        await photos("readwrite", (store) => store.delete(id));
  } catch {
    // An old picture left behind is removed with the next change.
  }
  location.reload();
}
