import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LanguageBadge } from "../components/LanguagePicker";
import { useLanguage } from "../language";
import { colors } from "../styles";
import { Icon, type IconName } from "./Icon";

export function IconButton({
  icon,
  label,
  expanded,
  onPress,
}: {
  icon: IconName;
  label: string;
  // For a button that opens a panel or a field.
  expanded?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={expanded}
      onPress={onPress}
      style={({ pressed }) => [s.icon, pressed && { opacity: 0.5 }]}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

// The line above every page: the language or the way back on the left, what
// this page offers on the right.
export function TopRow({
  back,
  busy,
  onLanguages,
  children,
}: {
  back?: { label: string; onPress: () => void };
  busy: boolean;
  onLanguages: () => void;
  children: ReactNode;
}) {
  const language = useLanguage();
  return (
    <View style={s.row}>
      {back ? (
        <IconButton icon="back" label={back.label} onPress={back.onPress} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Öğrenilen dil: ${language.name}. Değiştir`}
          disabled={busy}
          onPress={onLanguages}
          style={({ pressed }) => [s.language, pressed && { opacity: 0.6 }]}
        >
          <LanguageBadge code={language.code} active small />
          <Text style={s.name}>{language.name}</Text>
          <Icon name="down" size={20} color={colors.muted} />
        </Pressable>
      )}
      <View style={{ flex: 1 }} />
      {children}
    </View>
  );
}
const s = StyleSheet.create({
  row: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  language: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
  },
  name: { fontSize: 16, fontWeight: "600", color: colors.ink },
});
