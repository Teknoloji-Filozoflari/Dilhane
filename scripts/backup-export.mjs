// Gathers what goes into a backup archive: the chosen notebook sections and the
// audio files they reference, within the size limits the archive format
// enforces. Manual export and automatic backups share this one implementation.
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { emptyDesk, englishLibrary } from "../src/library.ts";
import { makeLibraryBackup } from "../src/library-backup.ts";
import {
  backupAudioIds,
  MAX_ARCHIVE_BYTES,
  MAX_JSON_BYTES,
} from "./backup-archive.mjs";

export const MISSING_AUDIO = "Bir hikâyenin ses dosyası bulunamadı.";

export async function collectBackup({
  directory,
  data,
  sections,
  includeAudio,
}) {
  const bundle = makeLibraryBackup(data ?? englishLibrary(emptyDesk()), {
    sections,
    includeAudio,
  });
  const files = new Map();
  let total = 0;
  if (bundle.includeAudio)
    for (const id of backupAudioIds(bundle)) {
      const file = join(directory, "story-audio", id + ".mp3");
      let info;
      try {
        info = await stat(file);
      } catch {
        throw Object.assign(
          new Error(`${MISSING_AUDIO} Sesleri hariç tutarak yeniden dene.`),
          { code: "MISSING_AUDIO" },
        );
      }
      if (!info.isFile() || !info.size || info.size > 512_000_000)
        throw Error("Bir hikâyenin ses dosyası boş veya okunamıyor.");
      total += info.size;
      files.set(id, file);
    }
  const json = Buffer.byteLength(JSON.stringify(bundle));
  if (json > MAX_JSON_BYTES)
    throw Error("JSON içeriği 20 MB sınırını aşıyor; bölümleri ayrı aktar.");
  if (total + json > MAX_ARCHIVE_BYTES)
    throw Error("Yedek 2 GB sınırını aşıyor; bölümleri ayrı aktar.");
  return { bundle, files };
}
