import { rounded } from "../../theme";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { colors } from "../styles";
import { Icon } from "./Icon";
import type { AddOption, Slot } from "./phone";
import { Sheet, SheetRow } from "./Sheet";

export function Fab({ label, items }: Slot<AddOption>) {
  const [open, setOpen] = useState(false);
  const only = items.length === 1 ? items[0] : null;
  const disabled = items.every((item) => item.disabled);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-expanded={only ? undefined : open}
        disabled={disabled}
        onPress={() => (only ? only.onPress() : setOpen(true))}
        style={({ pressed }) => [
          s.button,
          (pressed || disabled) && { opacity: 0.6 },
        ]}
      >
        <Icon name="plus" size={22} color={colors.onAccent} />
        <Text style={s.text}>{label}</Text>
      </Pressable>
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          {items.map((item) => (
            <SheetRow
              key={item.label}
              label={item.label}
              hint={item.hint}
              disabled={item.disabled}
              chevron
              onPress={() => {
                setOpen(false);
                item.onPress();
              }}
            />
          ))}
        </Sheet>
      )}
    </>
  );
}
const s = StyleSheet.create({
  button: {
    position: "absolute",
    right: 16,
    bottom: 14,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 16,
    paddingRight: 20,
    borderRadius: rounded(16),
    backgroundColor: colors.accent,
    boxShadow: "0 6px 16px #5A28154D",
  },
  text: { fontSize: 16, fontWeight: "600", color: colors.onAccent },
});
