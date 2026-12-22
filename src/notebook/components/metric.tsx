import { Text, View } from "react-native";
import { styles } from "../styles";

// A small statistic card: label, one big value and a line of context. The
// value carries the label as its accessibility label so tests and screen
// readers can find a number by its name.
export function metric(label: string, value: string, hint: string) {
  return (
    <View
      key={label}
      style={[styles.quote, { flex: 1, minWidth: 145, gap: 6 }]}
    >
      <Text style={styles.label}>{label}</Text>
      <Text accessibilityLabel={label} style={styles.h2}>
        {value}
      </Text>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}
