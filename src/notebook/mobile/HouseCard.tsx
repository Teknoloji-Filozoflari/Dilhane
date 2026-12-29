import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { houseLines } from "../../house";
import { cardFrame, rounded, theme } from "../../theme";

// The pages keep the colors of the logo in every theme; see assets/logo.svg.
const PAGE = { left: "#FFFBF2", right: "#252D38" };

// The lines of one page around the middle of the logo's two.
function pageLines(count: number, right: boolean) {
  const gap = count > 1 ? Math.min(52, 108 / (count - 1)) : 52;
  return Array.from({ length: count }, (_, index) => {
    const y = 282 + (index - (count - 1) / 2) * gap;
    return {
      d: right
        ? `M370 ${y}Q332 ${y - 6} 300 ${y + 10}`
        : `M142 ${y}Q180 ${y - 6} 212 ${y + 10}`,
      width: Math.min(17, gap * 0.55),
      right,
    };
  });
}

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
  const { lines, lit } = houseLines(total, done);
  const left = Math.ceil(lines / 2);
  const progress = total > 0 ? Math.round((100 * done) / total) : 100;
  return (
    <View style={s.card}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Günlük kelime ilerlemesi"
        accessibilityValue={{ min: 0, max: 100, now: progress }}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        style={s.cover}
      >
        <Svg width={168} height={158} viewBox="92 102 328 308">
          <Path
            d="M244 118 108 220V384C160 366 206 372 244 402Z"
            fill={PAGE.left}
            stroke={PAGE.left}
            strokeWidth={16}
            strokeLinejoin="round"
          />
          <Path
            d="M268 118 404 220V384C352 366 306 372 268 402Z"
            fill={PAGE.right}
            stroke={PAGE.right}
            strokeWidth={16}
            strokeLinejoin="round"
          />
          {[...pageLines(left, false), ...pageLines(lines - left, true)].map(
            ({ d, width, right }, index) => (
              <Path
                key={d}
                testID={index < lit ? "line-lit" : "line-dark"}
                d={d}
                fill="none"
                strokeWidth={width}
                strokeLinecap="round"
                stroke={
                  index < lit
                    ? right
                      ? "#EDB45F"
                      : theme.glow
                    : right
                      ? "#4A5667"
                      : "#E3DCCD"
                }
              />
            ),
          )}
        </Svg>
      </View>
      <View style={s.body}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.detail}>{detail}</Text>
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
  card: {
    ...cardFrame,
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    overflow: "hidden",
    borderRadius: rounded(22),
  },
  cover: {
    alignItems: "center",
    paddingVertical: 20,
    backgroundColor: theme.glow,
  },
  body: { padding: 20 },
  title: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "600",
    color: theme.ink,
    textAlign: "center",
    marginBottom: 4,
  },
  detail: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.muted,
    textAlign: "center",
    marginBottom: 16,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: rounded(12),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.accent,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.onAccent,
    textAlign: "center",
  },
});
