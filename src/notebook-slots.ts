// The notebook on a phone, kept in two files that take turns. A save goes to
// the file that does not hold the newest notebook, so an interrupted write can
// only damage the older copy. Each file starts with a line that says which save
// it is and how long the notebook after it must be.
//
// It used to be one AsyncStorage row. Android writes a row of any size but
// cannot read one above 2 MB back, so a larger notebook was lost to the app.
export const SLOTS = ["notebook-a.json", "notebook-b.json"] as const;

export type SlotFiles = {
  // The text of a file, or null when there is none.
  read: (name: string) => Promise<string | null>;
  write: (name: string, text: string) => void | Promise<void>;
  // The stored text of a version that did not use files yet.
  legacy: () => Promise<string | null>;
};
type Copy = { name: string; save: number; value: unknown };

function parse(name: string, text: string): Copy | null {
  const header = /^(\d{1,15}) (\d{1,15})\n/.exec(text);
  if (!header) return null;
  const body = text.slice(header[0].length);
  if (body.length !== Number(header[2])) return null;
  try {
    return { name, save: Number(header[1]), value: JSON.parse(body) };
  } catch {
    return null;
  }
}

export function createSlots({ read, write, legacy }: SlotFiles) {
  // Which file holds the newest notebook; unknown until the files were read.
  let newest: { name: string; save: number } | null = null;

  async function inspect() {
    const texts = await Promise.all(SLOTS.map((name) => read(name)));
    const copies = SLOTS.map((name, i) => {
      const text = texts[i];
      return text === null ? null : parse(name, text);
    }).filter((copy) => copy !== null);
    copies.sort((a, b) => b.save - a.save);
    const copy = copies[0] ?? null;
    newest = copy && { name: copy.name, save: copy.save };
    return { copy, present: texts.filter((text) => text !== null).length };
  }
  return {
    // The stored notebook, or null when nothing was ever saved.
    async load(): Promise<unknown> {
      const { copy, present } = await inspect();
      if (copy) return copy.value;
      // One damaged file is a first save that was cut off, and what it was
      // made from is still there. With two, that is long out of date.
      if (present === SLOTS.length)
        throw new Error("Telefondaki defter dosyaları okunamıyor.");
      const text = await legacy();
      return text === null ? null : JSON.parse(text);
    },
    async save(value: unknown): Promise<void> {
      if (!newest) await inspect();
      const name = SLOTS.find((slot) => slot !== newest?.name)!;
      const save = (newest?.save ?? 0) + 1;
      const body = JSON.stringify(value);
      await write(name, `${save} ${body.length}\n${body}`);
      newest = { name, save };
    },
  };
}
