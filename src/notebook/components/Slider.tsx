import { useRef } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import { colors } from "../styles";

// A bar to drag along, for a finger, a mouse, the arrow keys and a screen
// reader alike.
export function Slider({
  label,
  value,
  min,
  max,
  step = 5,
  text,
  track,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  text: string;
  // Shades to choose from, painted along the bar instead of how full it is.
  track?: string[];
  onChange: (value: number) => void;
}) {
  const width = useRef(1);
  const start = useRef({ at: 0, page: 0 });
  const set = (next: number) => {
    const bounded = Math.min(max, Math.max(min, next));
    if (bounded !== value) onChange(bounded);
  };
  const setAt = (x: number) => {
    const share = Math.min(1, Math.max(0, x / width.current));
    set(min + Math.round((share * (max - min)) / step) * step);
  };
  const share = Math.min(1, Math.max(0, (value - min) / (max - min)));
  // React Native Web passes key presses on; the phone types do not list them.
  const keys = {
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      const move = {
        ArrowRight: value + step,
        ArrowUp: value + step,
        ArrowLeft: value - step,
        ArrowDown: value - step,
        Home: min,
        End: max,
      }[event.key];
      if (move === undefined) return;
      event.preventDefault();
      set(move);
    },
  } as ViewProps;
  return (
    <View
      {...keys}
      accessible
      focusable
      tabIndex={0}
      role="slider"
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text }}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={text}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) =>
        set(value + (nativeEvent.actionName === "increment" ? step : -step))
      }
      onLayout={({ nativeEvent }) => {
        width.current = nativeEvent.layout.width || 1;
      }}
      onStartShouldSetResponder={() => true}
      // The list around it must not take the finger over for scrolling.
      onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent }) => {
        start.current = { at: nativeEvent.locationX, page: nativeEvent.pageX };
        setAt(nativeEvent.locationX);
      }}
      onResponderMove={({ nativeEvent }) =>
        setAt(start.current.at + nativeEvent.pageX - start.current.page)
      }
      style={s.area}
    >
      <View style={s.track}>
        {track ? (
          track.map((color, index) => (
            <View key={index} style={{ flex: 1, backgroundColor: color }} />
          ))
        ) : (
          <View
            style={{ width: `${share * 100}%`, backgroundColor: colors.accent }}
          />
        )}
      </View>
      <View style={[s.thumb, { left: `${share * 100}%` }]} />
    </View>
  );
}
const s = StyleSheet.create({
  area: { height: 44, justifyContent: "center" },
  track: {
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
    flexDirection: "row",
    backgroundColor: colors.line,
    pointerEvents: "none",
  },
  thumb: {
    position: "absolute",
    width: 24,
    height: 24,
    marginLeft: -12,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    pointerEvents: "none",
  },
});
