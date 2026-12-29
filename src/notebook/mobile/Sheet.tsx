import { rounded } from "../../theme";
import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, styles } from "../styles";
import { Icon, type IconName } from "./Icon";

// A panel that rises from the bottom edge. The back button, Escape and a tap
// beside it close it.
export function Sheet({
  title,
  closeLabel,
  header,
  onClose,
  children,
}: {
  title: string;
  closeLabel?: string;
  // Stands in for the title line; the title still names the panel.
  header?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={sheet.overlay}>
        <Pressable
          accessible={false}
          aria-hidden
          tabIndex={-1}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          aria-label={title}
          style={[sheet.panel, { paddingBottom: 14 + insets.bottom }]}
        >
          <View style={sheet.grab} />
          <View style={sheet.head}>
            {header ?? (
              <Text accessibilityRole="header" style={sheet.title}>
                {title}
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel ?? `${title} panelini kapat`}
              onPress={onClose}
              style={styles.closeButton}
            >
              <Icon name="close" size={22} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView
            style={{ flexGrow: 0 }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function SheetRow({
  icon,
  label,
  accessibilityLabel,
  hint,
  tone,
  selected,
  role = "button",
  chevron = false,
  disabled = false,
  onPress,
}: {
  icon?: IconName;
  label: string;
  accessibilityLabel?: string;
  hint?: string;
  tone?: "accent" | "danger";
  selected?: boolean;
  role?: "button" | "menuitem" | "radio";
  chevron?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const ink =
    tone === "danger"
      ? colors.danger
      : tone === "accent" || selected
        ? colors.accent
        : colors.ink;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      aria-checked={role === "radio" ? !!selected : undefined}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        sheet.row,
        (pressed || disabled) && { opacity: 0.5 },
      ]}
    >
      {icon && <Icon name={icon} size={22} color={ink} />}
      <View style={{ flex: 1 }}>
        <Text style={[sheet.rowText, { color: ink }]}>{label}</Text>
        {!!hint && <Text style={sheet.hint}>{hint}</Text>}
      </View>
      {selected && <Icon name="check" size={22} color={colors.accent} />}
      {chevron && <Icon name="right" size={20} color={colors.muted} />}
    </Pressable>
  );
}

export const sheet = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  panel: {
    width: "100%",
    maxWidth: 640,
    maxHeight: "88%",
    paddingTop: 10,
    paddingHorizontal: 20,
    backgroundColor: colors.surface,
    borderTopLeftRadius: rounded(24),
    borderTopRightRadius: rounded(24),
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 6,
    backgroundColor: colors.heroLine,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 48,
    marginRight: -10,
  },
  title: {
    flex: 1,
    fontSize: 20,
    lineHeight: 27,
    fontWeight: "600",
    color: colors.ink,
  },
  row: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowText: { fontSize: 16, lineHeight: 23, fontWeight: "600" },
  hint: { fontSize: 13, lineHeight: 19, color: colors.muted },
});
