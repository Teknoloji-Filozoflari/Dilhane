import { reloadAppAsync } from "expo";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import type { Appearance } from "./appearance";

// Beside the notebook, but in files of its own: a damaged one costs the look
// and nothing else.
const settings = () => new File(Paths.document, "appearance.json");
const PHOTO = /^wallpaper-[\w-]+$/;
const photoFile = (id: string) => new File(Paths.document, `wallpaper-${id}`);
// Google's device backup skips an app that keeps more than 25 MB.
const MAX_BYTES = 10_000_000;

// Read before the first screen is drawn, so it cannot wait.
export function readAppearance(): string | null {
  try {
    const file = settings();
    return file.exists ? file.textSync() : null;
  } catch {
    return null;
  }
}
export type PickedPhoto = { uri: string; store: (id: string) => Promise<void> };
export async function pickPhoto(): Promise<PickedPhoto | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: "image/*",
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const { uri, size } = result.assets[0];
  const file = new File(uri);
  if ((size ?? file.size) > MAX_BYTES)
    throw new Error("Bu görsel çok büyük. En fazla 10 MB olabilir.");
  return { uri, store: async (id) => void (await file.copy(photoFile(id))) };
}
export async function photoUri(id: string): Promise<string | null> {
  const file = photoFile(id);
  return file.exists ? file.uri : null;
}
export async function saveAppearance(
  next: Appearance,
  photo?: PickedPhoto,
): Promise<void> {
  if (photo) await photo.store(next.photo);
  settings().write(JSON.stringify(next));
  try {
    for (const item of Paths.document.list())
      if (
        item instanceof File &&
        PHOTO.test(item.name) &&
        item.name !== `wallpaper-${next.photo}`
      )
        item.delete();
  } catch {
    // An old picture left behind is removed with the next change.
  }
  await reloadAppAsync("Görünüm değişti");
}
