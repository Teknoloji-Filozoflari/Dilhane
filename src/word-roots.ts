// How a word is built from another one: replace = re- + place.
import { CHANCE, DERIVED } from "./word-root-data.ts";
import { normalizeWord } from "./word-enrichment.ts";

// What prefixes and suffixes usually mean, in Turkish.
const PREFIXES: Record<string, string> = {
  anti: "karşı",
  co: "birlikte",
  counter: "karşı",
  dis: "ayrı, uzağa; tersi",
  down: "aşağı",
  en: "bir hâle getirmek",
  ex: "dışarı",
  fore: "ön, önceden",
  il: "olumsuz",
  im: "olumsuz; içine",
  in: "olumsuz; içine",
  inter: "arasında, karşılıklı",
  ir: "olumsuz",
  mid: "orta",
  mis: "yanlış, kötü",
  non: "değil",
  out: "dışarı; daha fazla",
  over: "üzerinde; aşırı",
  pre: "önceden",
  re: "geri, yeniden",
  semi: "yarı",
  sub: "alt",
  super: "üstün, üstünde",
  trans: "öte, bir yerden bir yere",
  un: "olumsuz, tersi",
  under: "altında; yetersiz",
  up: "yukarı",
};
const SUFFIXES: Record<string, string> = {
  able: "-ebilir, -meye değer",
  age: "isim yapar",
  al: "sıfat veya isim yapar",
  ance: "isim yapar",
  ant: "yapan; sıfat veya isim yapar",
  ary: "ile ilgili",
  ation: "eylemin adı",
  ative: "sıfat yapar",
  dom: "durum, alan",
  ee: "yapılan kişi",
  en: "bir hâle getirmek; -den yapılmış",
  ence: "isim yapar",
  ent: "sıfat veya isim yapar",
  er: "yapan kişi veya araç",
  ery: "iş, yer veya durum",
  ess: "kadın",
  ful: "-li, dolu",
  hood: "durum, dönem",
  ial: "ile ilgili",
  ian: "ile uğraşan kişi",
  ible: "-ebilir",
  ic: "ile ilgili",
  ical: "ile ilgili",
  ify: "bir hâle getirmek",
  ion: "eylemin adı",
  ious: "-li, sıfat yapar",
  ise: "bir hâle getirmek",
  ish: "gibi, -imsi",
  ism: "akım, durum",
  ist: "ile uğraşan kişi",
  ition: "eylemin adı",
  ity: "sıfattan isim yapar",
  ive: "sıfat yapar",
  ize: "bir hâle getirmek",
  less: "-siz",
  ly: "zarf (bazen sıfat) yapar",
  ment: "fiilden isim yapar",
  ness: "sıfattan isim yapar",
  or: "yapan kişi veya araç",
  ous: "-li, sıfat yapar",
  ship: "durum, ilişki",
  th: "isim yapar",
  ure: "eylemin adı",
  ward: "yönünde",
  wards: "yönünde",
  y: "sıfat veya isim yapar",
};

// The words a suffix may have been added to, with the spelling changes undone:
// happiness → happy, creation → create, runner → run, decision → decide.
export function suffixRoots(word: string, suffix: string): string[] {
  if (!word.endsWith(suffix)) return [];
  const stem = word.slice(0, -suffix.length);
  const roots = [stem, `${stem}e`];
  if (stem.endsWith("i")) roots.push(`${stem.slice(0, -1)}y`);
  if (/([bdgklmnprt])\1$/.test(stem)) roots.push(stem.slice(0, -1));
  if (suffix === "ly") {
    if (stem.endsWith("b")) roots.push(`${stem}le`);
    if (stem.endsWith("p")) roots.push(`${stem}le`);
    if (stem.endsWith("ical")) roots.push(stem.slice(0, -2));
  }
  if (suffix === "ity" && stem.endsWith("bil"))
    roots.push(`${stem.slice(0, -2)}le`);
  if (/^(ion|ive|ible|ure)$/.test(suffix) && stem.endsWith("s"))
    for (const end of ["d", "de", "t"]) roots.push(stem.slice(0, -1) + end);
  return roots;
}

export type WordPiece = { text: string; kind: "prefix" | "root" | "suffix" };
export type WordParts = {
  pieces: WordPiece[];
  affix: { text: string; meaning: string };
};
// Cuts a word at the affix that was added to its root. Null when the spelling
// changed in another way (deep → depth); the link holds all the same.
export function splitWord(word: string, root: string): WordParts | null {
  const whole = normalizeWord(word);
  const base = normalizeWord(root);
  const text = word.trim();
  if (whole.length !== text.length) return null;
  if (whole.endsWith(base)) {
    const prefix = whole.slice(0, -base.length);
    if (PREFIXES[prefix])
      return {
        pieces: [
          { text: text.slice(0, prefix.length), kind: "prefix" },
          { text: text.slice(prefix.length), kind: "root" },
        ],
        affix: { text: `${prefix}-`, meaning: PREFIXES[prefix] },
      };
  }
  const suffix = Object.keys(SUFFIXES)
    .sort((a, b) => b.length - a.length)
    .find((end) => suffixRoots(whole, end).includes(base));
  if (!suffix) return null;
  return {
    pieces: [
      { text: text.slice(0, -suffix.length), kind: "root" },
      { text: text.slice(-suffix.length), kind: "suffix" },
    ],
    affix: { text: `-${suffix}`, meaning: SUFFIXES[suffix] },
  };
}

// Too often an ending of another kind (bigger, golden, princess) to ask about
// when the word is not in the reviewed list.
const NOT_GUESSED = new Set(["age", "en", "er", "ess", "or", "th"]);

let tables: {
  derived: Map<string, string[]>;
  root: Map<string, string>;
  chance: Set<string>;
};
function load() {
  if (tables) return tables;
  const derived = new Map<string, string[]>();
  const root = new Map<string, string>();
  for (const line of DERIVED.trim().split("\n")) {
    const [name, words = ""] = line.split(": ");
    derived.set(name, words.split(" "));
    for (const word of words.split(" ")) root.set(word, name);
  }
  tables = { derived, root, chance: new Set(CHANCE.trim().split(/\s+/)) };
  return tables;
}
// Common words made from this one.
export const derivedWords = (word: string): readonly string[] =>
  load().derived.get(normalizeWord(word)) ?? [];
export const listedRoot = (word: string): string | undefined =>
  load().root.get(normalizeWord(word));
// The word this one seems to be made from. Words outside the reviewed list are
// only compared with `has`, the words of the notebook.
export function likelyRoot(
  word: string,
  has: (name: string) => boolean,
): string | undefined {
  const name = normalizeWord(word);
  const listed = listedRoot(name);
  if (listed) return listed;
  if (load().chance.has(name) || !/^[a-z]+$/.test(name)) return undefined;
  const fits = (root: string) => root.length >= 4 && root !== name && has(root);
  for (const suffix of Object.keys(SUFFIXES).sort(
    (a, b) => b.length - a.length,
  )) {
    if (NOT_GUESSED.has(suffix)) continue;
    const root = suffixRoots(name, suffix).find(fits);
    if (root) return root;
  }
  for (const prefix of Object.keys(PREFIXES))
    if (name.startsWith(prefix) && fits(name.slice(prefix.length)))
      return name.slice(prefix.length);
  return undefined;
}
