import { Appearance, Platform } from "react-native";
// Study studio: warm paper, ink, and a restrained terracotta accent.
// Every screen reads its colors from here, so the dark palette only has to be
// defined once. The palette is chosen when the app starts.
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
  onAccent: "#FFFFFF",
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
};
export type Palette = typeof light;
const dark: Palette = {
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
  onAccent: "#FFFFFF",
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
};
export type ThemePreference = "system" | "light" | "dark";
export const THEME_KEY = "english-desk-theme";
export function readThemePreference(): ThemePreference {
  if (Platform.OS !== "web") return "system";
  try {
    const value = globalThis.localStorage?.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}
export function resolveScheme(
  preference: ThemePreference,
  system: string | null | undefined,
): "light" | "dark" {
  return preference === "system"
    ? system === "dark"
      ? "dark"
      : "light"
    : preference;
}
export const themePreference = readThemePreference();
export const scheme = resolveScheme(
  themePreference,
  Appearance.getColorScheme(),
);
export const theme: Palette = scheme === "dark" ? dark : light;
// Changing the theme rebuilds every stylesheet, so the page reloads.
export function setThemePreference(next: ThemePreference) {
  if (Platform.OS !== "web") return;
  try {
    if (next === "system") globalThis.localStorage?.removeItem(THEME_KEY);
    else globalThis.localStorage?.setItem(THEME_KEY, next);
  } catch {}
  globalThis.location?.reload();
}
export const levelColors: Record<string, { ink: string; background: string }> =
  scheme === "dark"
    ? {
        A1: { ink: "#9CCDB5", background: "#1F3229" },
        A2: { ink: "#93CED3", background: "#1D3134" },
        B1: { ink: "#A9BDE3", background: "#232C3D" },
        B2: { ink: "#CDB5DB", background: "#2F2838" },
        C1: { ink: "#E2BC8F", background: "#372B1D" },
        C2: { ink: "#E0AEBD", background: "#372329" },
      }
    : {
        A1: { ink: "#3E6C59", background: "#E6EEE4" },
        A2: { ink: "#366A70", background: "#E3EEEE" },
        B1: { ink: "#4B628C", background: "#E8ECF4" },
        B2: { ink: "#785C86", background: "#EEE7F2" },
        C1: { ink: "#8A5C30", background: "#F3E9D8" },
        C2: { ink: "#885363", background: "#F2E5EA" },
      };
