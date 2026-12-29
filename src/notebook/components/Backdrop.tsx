import { useEffect, useId, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Svg, {
  Defs,
  Path,
  Pattern,
  Circle,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import type { Appearance } from "../../appearance";
import { photoUri } from "../../appearance-store";
import type { Palette } from "../../palette";
import { appearance, theme } from "../../theme";

type Glow = { cx: string; cy: string; r: string; color: string; from: number };

// One drawing for every platform: a small tile repeated, or soft lights.
export function PatternView({
  background,
  palette,
}: {
  background: Appearance["background"];
  palette: Palette;
}) {
  // An id is shared by the whole page on the web, and url(#…) allows no colon.
  const id = useId().replace(/\W/g, "");
  if (background === "none" || background === "photo") return null;
  const { accent, heroLine } = palette;
  const glows: Glow[] =
    background === "glow"
      ? [{ cx: "60%", cy: "0%", r: "75%", color: accent, from: 0.4 }]
      : [
          { cx: "15%", cy: "15%", r: "50%", color: accent, from: 0.34 },
          { cx: "90%", cy: "35%", r: "50%", color: "#2AA7A0", from: 0.3 },
          { cx: "45%", cy: "100%", r: "55%", color: "#7B5FD0", from: 0.3 },
        ];
  const tiles = {
    dots: {
      size: 22,
      art: <Circle cx={11} cy={11} r={1.6} fill={accent} opacity={0.3} />,
    },
    grid: {
      size: 26,
      art: <Path d="M0 .5H26M.5 0V26" stroke={heroLine} opacity={0.6} />,
    },
    lines: {
      size: 30,
      art: <Path d="M0 29.5H30" stroke={heroLine} opacity={0.7} />,
    },
    weave: {
      size: 20,
      art: (
        <Path
          d="M-5 5 5-5M0 20 20 0M15 25 25 15M-5 15 5 25M0 0 20 20M15-5 25 5"
          stroke={accent}
          strokeWidth={5}
          opacity={0.1}
        />
      ),
    },
  };
  const tile =
    background === "glow" || background === "aurora" ? null : tiles[background];
  return (
    <Svg
      width="100%"
      height="100%"
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <Defs>
        {tile ? (
          <Pattern
            id={id}
            width={tile.size}
            height={tile.size}
            patternUnits="userSpaceOnUse"
          >
            {tile.art}
          </Pattern>
        ) : (
          glows.map((glow, index) => (
            <RadialGradient
              key={index}
              id={`${id}${index}`}
              cx={glow.cx}
              cy={glow.cy}
              r={glow.r}
            >
              <Stop offset="0" stopColor={glow.color} stopOpacity={glow.from} />
              <Stop offset="1" stopColor={glow.color} stopOpacity={0} />
            </RadialGradient>
          ))
        )}
      </Defs>
      {tile ? (
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      ) : (
        glows.map((_, index) => (
          <Rect
            key={index}
            width="100%"
            height="100%"
            fill={`url(#${id}${index})`}
          />
        ))
      )}
    </Svg>
  );
}

export function BackdropView({
  look,
  palette,
  photo,
}: {
  look: Pick<Appearance, "background" | "dim">;
  palette: Palette;
  photo: string | null;
}) {
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="backdrop"
      style={[
        StyleSheet.absoluteFill,
        {
          pointerEvents: "none",
          overflow: "hidden",
          backgroundColor: palette.background,
        },
      ]}
    >
      {look.background === "photo" && !!photo && (
        <>
          <Image
            source={{ uri: photo }}
            resizeMode="cover"
            // Phones decode a camera picture at screen size, not in full.
            resizeMethod="resize"
            style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: palette.background, opacity: look.dim / 100 },
            ]}
          />
        </>
      )}
      <PatternView background={look.background} palette={palette} />
    </View>
  );
}

// The stored picture, or null while it is read and when there is none.
export function useStoredPhoto(id: string): string | null {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let open = true;
    photoUri(id)
      .then((found) => {
        if (open) setUri(found);
      })
      .catch(() => {});
    return () => {
      open = false;
    };
  }, [id]);
  return uri;
}

export function Backdrop() {
  const photo = useStoredPhoto(
    appearance.background === "photo" ? appearance.photo : "",
  );
  if (appearance.background === "none") return null;
  return <BackdropView look={appearance} palette={theme} photo={photo} />;
}
