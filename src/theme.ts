import { Appearance as System } from "react-native";
import {
  cornerRadius,
  edgeWidth,
  parseAppearance,
  resolveScheme,
} from "./appearance";
import { readAppearance } from "./appearance-store";
import { buildPalette, type Palette } from "./palette";

export type { Palette };
// The look is chosen when the app starts: every stylesheet is built from it
// once, so a change starts the app again (see appearance-store).
export const appearance = parseAppearance(readAppearance());
export const scheme = resolveScheme(appearance.mode, System.getColorScheme());
export const theme: Palette = buildPalette(appearance, scheme);
// A corner as designed, in the shape the user chose.
export const rounded = (radius: number) =>
  cornerRadius(radius, appearance.corners);
// A card on a page. Buttons and fields keep their own thin line.
export const cardFrame = {
  backgroundColor: theme.card,
  borderWidth: edgeWidth(appearance),
  borderColor: theme.cardLine,
};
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
