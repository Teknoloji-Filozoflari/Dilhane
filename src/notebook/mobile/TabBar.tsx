import { rounded } from "../../theme";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../styles";
import type { Page } from "../types";
import { Icon, type IconName } from "./Icon";

const tabs: { key: Page; title: string; icon: IconName }[] = [
  { key: "today", title: "Bugün", icon: "home" },
  { key: "stories", title: "Hikâyeler", icon: "book" },
  { key: "words", title: "Kelimeler", icon: "cards" },
  { key: "grammar", title: "Gramer", icon: "grammar" },
  { key: "exams", title: "Sınavlar", icon: "exam" },
];

export function TabBar({ page, go }: { page: Page; go: (page: Page) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      aria-label="Sayfalar"
      style={[s.bar, { paddingBottom: 6 + insets.bottom }]}
    >
      {tabs.map((tab) => {
        const active = tab.key === page;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            aria-selected={active}
            accessibilityState={{ selected: active }}
            onPress={() => go(tab.key)}
            style={({ pressed }) => [s.tab, pressed && { opacity: 0.6 }]}
          >
            <View style={[s.pill, active && s.pillActive]}>
              <Icon
                name={tab.icon}
                color={active ? colors.accent : colors.muted}
              />
            </View>
            <Text numberOfLines={1} style={[s.label, active && s.labelActive]}>
              {tab.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
const s = StyleSheet.create({
  bar: {
    flexDirection: "row",
    justifyContent: "center",
    paddingTop: 6,
    paddingHorizontal: 4,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  tab: { flex: 1, maxWidth: 130, minHeight: 54, alignItems: "center", gap: 2 },
  pill: {
    width: 56,
    height: 32,
    borderRadius: rounded(16),
    alignItems: "center",
    justifyContent: "center",
  },
  pillActive: { backgroundColor: colors.accentSoft },
  label: { fontSize: 12, lineHeight: 17, color: colors.muted },
  labelActive: { color: colors.accent, fontWeight: "600" },
});
