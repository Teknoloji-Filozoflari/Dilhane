import { useState } from "react";
import { View } from "react-native";
import type { MenuAction } from "../components/ActionMenu";
import type { Slot } from "./phone";
import { Sheet, SheetRow } from "./Sheet";
import { IconButton } from "./TopRow";

// Three dots that open a list of actions as a panel at the bottom.
export function MenuActions({ label, items }: Slot<MenuAction>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        icon="more"
        label={label}
        expanded={open}
        onPress={() => setOpen(true)}
      />
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <View accessibilityRole="menu" accessibilityLabel={label}>
            {items.map((item) => (
              <SheetRow
                key={item.label}
                role="menuitem"
                label={item.label}
                hint={item.hint}
                tone={
                  item.danger ? "danger" : item.active ? "accent" : undefined
                }
                disabled={item.disabled}
                onPress={() => {
                  setOpen(false);
                  item.onPress();
                }}
              />
            ))}
          </View>
        </Sheet>
      )}
    </>
  );
}
