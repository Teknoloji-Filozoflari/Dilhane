import { rounded, theme } from "../../theme";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { houseWindows } from "../../house";

// The house keeps its colours in the dark theme: it is a picture of evening.
const WALL = { left: "#252D38", right: "#2E3846" };
const LIT = { left: "#8A5A2A", right: "#99662F" };
const OUTLINE = "M175 10 10 92V316H340V92Z";
// The same shape from the ridge on, its rounded edge included.
const RIGHT_HALF = "M175 2 343.5 84.8Q348 87 348 92V316Q348 324 340 324H175Z";

export function HouseCard({
  total,
  done,
  title,
  detail,
  action,
}: {
  total: number;
  done: number;
  title: string;
  detail: string;
  action: { label: string; onPress: () => void };
}) {
  const { windows, lit, complete } = houseWindows(total, done);
  const wall = complete ? LIT : WALL;
  const progress = total > 0 ? Math.round((100 * done) / total) : 100;
  return (
    <View style={s.house}>
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 350 326"
        preserveAspectRatio="none"
      >
        <Path
          d={OUTLINE}
          fill={wall.left}
          stroke={wall.left}
          strokeWidth={16}
          strokeLinejoin="round"
        />
        <Path d={RIGHT_HALF} fill={wall.right} />
      </Svg>
      <View style={s.inside}>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Günlük kelime ilerlemesi"
          accessibilityValue={{ min: 0, max: 100, now: progress }}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          style={[
            s.windows,
            // A single row stands a little lower, where two would.
            windows <= 5 && { width: windows * 42, marginVertical: 19 },
          ]}
        >
          {Array.from({ length: windows }, (_, index) => (
            <View
              key={index}
              testID={index < lit ? "window-lit" : "window-dark"}
              style={[s.window, index < lit && s.windowLit]}
            />
          ))}
        </View>
        <Text style={s.title}>{title}</Text>
        <Text style={[s.detail, complete && { color: "#FFF3DC" }]}>
          {detail}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => [s.button, pressed && { opacity: 0.75 }]}
        >
          <Text style={s.buttonText}>{action.label}</Text>
        </Pressable>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  house: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    minHeight: 326,
  },
  inside: {
    flex: 1,
    alignItems: "center",
    paddingTop: 88,
    paddingHorizontal: 28,
    paddingBottom: 28,
  },
  windows: {
    width: 210,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    rowGap: 10,
    marginBottom: 18,
  },
  window: {
    width: 28,
    height: 28,
    marginHorizontal: 7,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: "#465263",
  },
  windowLit: { backgroundColor: "#EDB45F" },
  title: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 4,
  },
  detail: {
    fontSize: 14,
    lineHeight: 20,
    color: "#C9CED6",
    textAlign: "center",
    marginBottom: 16,
  },
  button: {
    alignSelf: "stretch",
    minHeight: 48,
    marginTop: "auto",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: rounded(12),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.glow,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2630",
    textAlign: "center",
  },
});
