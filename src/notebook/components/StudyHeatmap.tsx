import { StyleSheet, Text, View } from "react-native";
import { theme } from "../../theme";
import type { HeatCell, Heatmap } from "../../study-insights";
import { styles } from "../styles";

const DAY_LABELS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
// The scale is the accent colour at four strengths; level 0 is the plain well.
const OPACITY = [0, 0.28, 0.5, 0.75, 1] as const;

function label(cell: HeatCell) {
  if (cell.count) return `${cell.day} çalışma yoğunluğu: ${cell.count} kayıt`;
  if (cell.active)
    return `${cell.day} çalışma yoğunluğu: çalışıldı, ayrıntılı cevap kaydı yok`;
  return `${cell.day} çalışma yoğunluğu: kayıt yok`;
}

// A calendar of recorded answers per day, one column per week. The app keeps
// the day of an answer but not the hour, so the map shows days, never hours.
export function StudyHeatmap({ map }: { map: Heatmap }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={s.frame}>
        <View style={s.rowLabels}>
          {DAY_LABELS.map((name, row) => (
            <Text
              key={name}
              accessibilityElementsHidden
              importantForAccessibility="no"
              style={[s.dayLabel, row % 2 ? s.hidden : null]}
            >
              {name}
            </Text>
          ))}
        </View>
        <View style={s.grid}>
          {map.weeks.map((week) => (
            <View key={week[0].day} style={s.column}>
              {week.map((cell) =>
                cell.future ? (
                  <View key={cell.day} style={s.cell} />
                ) : (
                  <View
                    key={cell.day}
                    accessible
                    accessibilityLabel={label(cell)}
                    style={[s.cell, s.well, cell.today && s.today]}
                  >
                    {cell.level > 0 && (
                      <View
                        style={[
                          s.fill,
                          { opacity: OPACITY[cell.level] },
                          !cell.count && s.hollow,
                        ]}
                      />
                    )}
                  </View>
                ),
              )}
            </View>
          ))}
        </View>
      </View>
      <View style={s.legend}>
        <Text style={styles.hint}>Az</Text>
        {OPACITY.map((opacity, level) => (
          <View key={level} style={[s.swatch, s.well]}>
            {level > 0 && <View style={[s.fill, { opacity }]} />}
          </View>
        ))}
        <Text style={styles.hint}>Çok</Text>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  frame: { flexDirection: "row", gap: 6, alignItems: "flex-start" },
  rowLabels: { gap: 3 },
  dayLabel: {
    height: 18,
    fontSize: 10,
    lineHeight: 18,
    color: theme.muted,
  },
  hidden: { opacity: 0 },
  // Wide screens keep near-square cells instead of stretching the weeks.
  grid: { flex: 1, flexDirection: "row", gap: 3, maxWidth: 381 },
  column: { flex: 1, gap: 3, minWidth: 8 },
  cell: { height: 18, width: "100%", borderRadius: 3 },
  well: {
    backgroundColor: theme.background,
    borderWidth: 1,
    borderColor: theme.line,
    overflow: "hidden",
  },
  today: { borderColor: theme.ink, borderWidth: 2 },
  fill: { flex: 1, backgroundColor: theme.success },
  hollow: { backgroundColor: theme.muted },
  legend: { flexDirection: "row", alignItems: "center", gap: 5 },
  swatch: { width: 14, height: 14, borderRadius: 3 },
});
