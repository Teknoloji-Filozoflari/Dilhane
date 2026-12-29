// How the app looks on this device. It is not part of the notebook: it is not
// backed up with it or sent to other devices.
export type Scheme = "light" | "dark";
export const MODES = ["system", "light", "dark"] as const;
export const PATTERNS = [
  "none",
  "dots",
  "grid",
  "lines",
  "glow",
  "aurora",
  "weave",
  "photo",
] as const;
export const CORNERS = ["sharp", "slight", "normal", "round"] as const;
export const BORDERS = ["none", "thin", "thick"] as const;
export type Mode = (typeof MODES)[number];
export type Pattern = (typeof PATTERNS)[number];
export type Corners = (typeof CORNERS)[number];
export type Border = (typeof BORDERS)[number];

export type Appearance = {
  mode: Mode;
  color: string;
  background: Pattern;
  // Names the stored picture; empty when there is none.
  photo: string;
  // How far the page color covers the picture, in percent.
  dim: number;
  // How solid cards are, in percent.
  cards: number;
  corners: Corners;
  border: Border;
};

export const DEFAULT_COLOR = "#A84427";
export const COLORS = [
  { name: "Kiremit", color: DEFAULT_COLOR },
  { name: "Gül", color: "#B83262" },
  { name: "Erik", color: "#8A3F8F" },
  { name: "Mor", color: "#6A4FC4" },
  { name: "Lacivert", color: "#3451B2" },
  { name: "Mavi", color: "#1F73C4" },
  { name: "Turkuaz", color: "#0F8290" },
  { name: "Çam", color: "#1D7A5B" },
  { name: "Zeytin", color: "#66762A" },
  { name: "Hardal", color: "#B07A12" },
  { name: "Kahve", color: "#7D5A43" },
  { name: "Kurşun", color: "#59616D" },
];
// Titles stand directly on the picture, so it is never left fully bright.
export const DIM = { min: 65, max: 95 };
export const CARDS = { min: 60, max: 100 };
export const DEFAULT_APPEARANCE: Appearance = {
  mode: "system",
  color: DEFAULT_COLOR,
  background: "none",
  photo: "",
  dim: 75,
  cards: 100,
  corners: "normal",
  border: "thin",
};

// "#a1b2c3", "A1B2C3" and "abc" are all colors people paste.
export function parseColor(text: unknown): string | null {
  const match =
    typeof text === "string" &&
    /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (!match) return null;
  const digits =
    match[1].length === 3 ? match[1].replace(/./g, "$&$&") : match[1];
  return "#" + digits.toUpperCase();
}

// Every value that cannot be used falls back on its own, so a damaged or a
// newer record never keeps the app from starting.
export function parseAppearance(text: string | null): Appearance {
  let raw: Record<string, unknown> = {};
  try {
    const value: unknown = JSON.parse(text ?? "{}");
    if (value && typeof value === "object")
      raw = value as Record<string, unknown>;
  } catch {}
  const fallback = DEFAULT_APPEARANCE;
  const one = <T extends string>(
    value: unknown,
    options: readonly T[],
    other: T,
  ) => options.find((option) => option === value) ?? other;
  const percent = (
    value: unknown,
    { min, max }: { min: number; max: number },
    other: number,
  ) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(max, Math.max(min, Math.round(value)))
      : other;
  // It becomes part of a file name.
  const photo =
    typeof raw.photo === "string" && /^[\w-]{1,40}$/.test(raw.photo)
      ? raw.photo
      : "";
  const background = one(raw.background, PATTERNS, fallback.background);
  return {
    mode: one(raw.mode, MODES, fallback.mode),
    color: parseColor(raw.color) ?? fallback.color,
    background: background === "photo" && !photo ? "none" : background,
    photo,
    dim: percent(raw.dim, DIM, fallback.dim),
    cards: percent(raw.cards, CARDS, fallback.cards),
    corners: one(raw.corners, CORNERS, fallback.corners),
    border: one(raw.border, BORDERS, fallback.border),
  };
}

export const resolveScheme = (
  mode: Mode,
  system: string | null | undefined,
): Scheme =>
  mode === "system" ? (system === "dark" ? "dark" : "light") : mode;

const CORNER_SCALE = { sharp: 0, slight: 0.5, normal: 1, round: 1.75 };
export function cornerRadius(radius: number, corners: Corners): number {
  const scaled = radius * CORNER_SCALE[corners];
  // Large panels are round enough already; more would cut into their text.
  return corners === "round" ? Math.max(radius, Math.min(30, scaled)) : scaled;
}
export const edgeWidth = ({ border }: Pick<Appearance, "border">) =>
  ({ none: 0, thin: 1, thick: 2 })[border];
// Nothing shows through a card on a plain page, so it stays solid there.
export const cardAlpha = ({ background, cards }: Appearance) =>
  background === "none" ? 1 : cards / 100;
