import {
  cardAlpha,
  DEFAULT_COLOR,
  type Appearance,
  type Scheme,
} from "./appearance.ts";

// Study studio: warm paper, ink, and a restrained terracotta accent. Every
// screen reads its colors from here; another color of the user's choice is
// worked into the same palette.
const light = {
  ink: "#252B35",
  muted: "#686D74",
  line: "#E2DED6",
  background: "#F5F2EC",
  surface: "#FFFEFA",
  accent: "#A84427",
  accentSoft: "#F7E5DB",
  amber: "#F2DFAD",
  amberInk: "#785317",
  purple: "#6F5B88",
  purpleSoft: "#EDE7F2",
  sidebar: "#252D38",
  sidebarMuted: "#B9BEC6",
  sidebarAccent: "#D87851",
  onAccent: "#FFFFFF",
  // On the sidebar, the guides and the toast, which are dark in both themes.
  onDark: "#FFFFFF",
  // Buttons and badges that carry dark text.
  glow: "#D97850",
  toast: "#252B35",
  overlay: "#202630A6",
  danger: "#A52A36",
  dangerSoft: "#FFEBEB",
  dangerLine: "#F0D4D8",
  warningInk: "#8B4027",
  success: "#3E6C59",
  successSoft: "#E6EEE4",
  field: "#B9B3A8",
  hero: "#EAE5DB",
  heroLine: "#CDC7BA",
  highlight: "#FFF0C9",
  reviewSoft: "#FFF5DF",
  info: "#5D6E85",
  infoLine: "#B9C8DF",
  infoDashed: "#C7D3E3",
  storyTop: "#5D7FC0",
  quoteLine: "#D9B66F",
  noteInk: "#B3261E",
  noteFocus: "#1F4FB8",
  // Checked together for colour-blind readers, against this surface.
  graphStory: "#5D7FC0",
  graphSynonym: "#0F9A84",
  graphAntonym: "#A8321F",
  graphFamily: "#5A4FCF",
  // The part added to a root: re- in replace.
  affix: "#0B7261",
  // The gender of a German noun, in the usual colors of textbooks.
  articleDer: "#2456B0",
  articleDie: "#B0303E",
  articleDas: "#2B7048",
};
type Base = typeof light;
const dark: Base = {
  ink: "#E7E3DB",
  muted: "#A4A8AE",
  line: "#3A3F47",
  background: "#16191E",
  surface: "#21252C",
  accent: "#D2704C",
  accentSoft: "#3E2A22",
  amber: "#5A4A22",
  amberInk: "#E8C77E",
  purple: "#B9A5D3",
  purpleSoft: "#2F2838",
  sidebar: "#101317",
  sidebarMuted: "#9AA0A8",
  sidebarAccent: "#D87851",
  onAccent: "#FFFFFF",
  onDark: "#FFFFFF",
  glow: "#D97850",
  toast: "#3A404A",
  overlay: "#000000B3",
  danger: "#F08A93",
  dangerSoft: "#3A2226",
  dangerLine: "#5A3036",
  warningInk: "#E7A183",
  success: "#8CC2A8",
  successSoft: "#1F3229",
  field: "#4E535B",
  hero: "#262A31",
  heroLine: "#3A3F47",
  highlight: "#4A3F1F",
  reviewSoft: "#352E1E",
  info: "#A9B7CB",
  infoLine: "#3B4A5F",
  infoDashed: "#3B4A5F",
  storyTop: "#7E9FDB",
  quoteLine: "#8E7640",
  noteInk: "#F28B8B",
  noteFocus: "#8AB8FF",
  graphStory: "#5B8DE0",
  graphSynonym: "#1FA6A0",
  graphAntonym: "#E0672F",
  graphFamily: "#8F6BE8",
  affix: "#3FB8AE",
  articleDer: "#8FB4F5",
  articleDie: "#F0929B",
  articleDas: "#86CBA3",
};
export type Palette = Base & {
  // What a card on a page is painted with. The surface, but it may let the
  // page background through; anything that covers text uses the surface.
  card: string;
  cardLine: string;
};

const parts = (color: string) =>
  [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
const hex = (values: number[]) =>
  "#" +
  values
    .map((value) => Math.round(value).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
export function mix(from: string, to: string, share: number): string {
  const target = parts(to);
  return hex(
    parts(from).map((value, i) => value + (target[i] - value) * share),
  );
}
function luminance(color: string): number {
  const [r, g, b] = parts(color).map((value) => {
    const share = value / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
// The color itself, or the nearest shade towards `end` that can be read
// against all the others.
function readable(color: string, against: string[], end: string): string {
  for (let share = 0; share < 1; share += 0.04) {
    const shade = mix(color, end, share);
    if (against.every((other) => contrast(shade, other) >= 4.6)) return shade;
  }
  return end;
}

export function hslColor(hue: number, saturation: number, lightness: number) {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  return hex(
    [0, 8, 4].map((offset) => {
      const k = (offset + hue / 30) % 12;
      return (
        255 * (lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
      );
    }),
  );
}
export function colorHsl(color: string) {
  const [r, g, b] = parts(color).map((value) => value / 255);
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const lightness = (high + low) / 2;
  const range = high - low;
  if (!range) return { hue: 0, saturation: 0, lightness };
  const sector =
    high === r
      ? ((g - b) / range + 6) % 6
      : high === g
        ? (b - r) / range + 2
        : (r - g) / range + 4;
  return {
    hue: sector * 60,
    saturation: range / (1 - Math.abs(2 * lightness - 1)),
    lightness,
  };
}

// The article colors, readable against the given papers.
const articles = (base: Base, against: string[], end: string) => ({
  articleDer: readable(base.articleDer, against, end),
  articleDie: readable(base.articleDie, against, end),
  articleDas: readable(base.articleDas, against, end),
});

function colored(base: Base, color: string, dimmed: boolean): Base {
  const end = dimmed ? "#FFFFFF" : "#000000";
  const background = mix(base.background, color, 0.05);
  const surface = mix(base.surface, color, 0.03);
  const accentSoft = mix(surface, color, dimmed ? 0.25 : 0.15);
  const papers = [background, surface, accentSoft];
  const accent = readable(
    dimmed ? mix(color, "#FFFFFF", 0.18) : color,
    papers,
    end,
  );
  const sidebar = readable(
    mix(base.sidebar, color, 0.16),
    ["#A7AFBA", base.sidebarMuted],
    "#000000",
  );
  return {
    ...base,
    background,
    surface,
    accent,
    accentSoft,
    muted: readable(base.muted, papers, end),
    ...articles(base, papers, end),
    line: mix(base.line, color, 0.1),
    field: mix(base.field, color, 0.1),
    hero: mix(base.hero, color, 0.08),
    heroLine: mix(base.heroLine, color, 0.1),
    onAccent: dimmed ? "#16191E" : "#FFFFFF",
    sidebar,
    sidebarAccent: readable(color, [sidebar], "#FFFFFF"),
    glow: readable(color, ["#252D38"], "#FFFFFF"),
  };
}

// Lists and titles on a phone stand directly on the picture, so they are made
// readable against the worst one behind the veil: all black or all white.
function onPhoto(base: Base, dim: number, dimmed: boolean): Base {
  const end = dimmed ? "#FFFFFF" : "#000000";
  const veiled = mix(end, base.background, dim / 100);
  return {
    ...base,
    ink: readable(base.ink, [veiled], end),
    muted: readable(base.muted, [veiled, base.accentSoft], end),
    ...articles(base, [veiled, base.accentSoft], end),
  };
}

export function buildPalette(look: Appearance, scheme: Scheme): Palette {
  const base = scheme === "dark" ? dark : light;
  const dimmed = scheme === "dark";
  const tinted =
    look.color === DEFAULT_COLOR ? base : colored(base, look.color, dimmed);
  const palette =
    look.background === "photo" ? onPhoto(tinted, look.dim, dimmed) : tinted;
  const alpha = Math.round(cardAlpha(look) * 255);
  return {
    ...palette,
    card:
      alpha === 255
        ? palette.surface
        : palette.surface + alpha.toString(16).padStart(2, "0").toUpperCase(),
    cardLine:
      look.border === "thick"
        ? mix(palette.line, palette.ink, 0.25)
        : palette.line,
  };
}
