import { useEffect, useId, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { theme, rounded } from "../../theme";

export type MenuAction = {
  label: string;
  hint?: string;
  onPress: () => void;
  // Marks a mode that is switched on.
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  // Starts a new group with a line above it.
  divided?: boolean;
};

// React Native's types leave these web attributes out.
const web = (props: Record<string, string>) => props as object;

// One button that opens a list of actions below its right edge. On the web it
// follows the menu keyboard pattern: arrows move, Escape closes, Tab leaves.
export function ActionMenu({
  label,
  actions,
}: {
  label: string;
  actions: MenuAction[];
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<View>(null);
  const trigger = useRef<View>(null);
  const id = useId();
  useEffect(() => {
    if (!open || Platform.OS !== "web") return;
    const node = root.current as unknown as HTMLElement;
    const items = () => [
      ...node.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([aria-disabled="true"])',
      ),
    ];
    items()[0]?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!node.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") return setOpen(false);
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
        return;
      }
      const list = items();
      const at = list.indexOf(document.activeElement as HTMLElement);
      const next = {
        ArrowDown: (at + 1) % list.length,
        ArrowUp: (Math.max(at, 0) - 1 + list.length) % list.length,
        Home: 0,
        End: list.length - 1,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      list[next]?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    node.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      node.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <View ref={root} style={s.root}>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-expanded={open}
        {...web({ "aria-haspopup": "menu" })}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [
          s.trigger,
          open && s.triggerOpen,
          pressed && { opacity: 0.6 },
        ]}
      >
        <Text style={s.triggerText}>☰ Menü</Text>
      </Pressable>
      {open && (
        <View
          accessibilityRole="menu"
          accessibilityLabel={label}
          style={s.list}
        >
          {actions.map((action, index) => (
            <Pressable
              key={action.label}
              accessibilityRole="menuitem"
              accessibilityLabel={action.label}
              {...web(
                action.hint ? { "aria-describedby": `${id}-${index}` } : {},
              )}
              disabled={action.disabled}
              onPress={() => {
                setOpen(false);
                if (Platform.OS === "web") trigger.current?.focus();
                action.onPress();
              }}
              style={({ pressed }) => [
                s.item,
                action.divided && s.divided,
                action.active && s.active,
                pressed && { backgroundColor: theme.accentSoft },
                action.disabled && { opacity: 0.45 },
              ]}
            >
              <Text
                style={[
                  s.itemText,
                  action.active && { color: theme.accent },
                  action.danger && { color: theme.danger },
                ]}
              >
                {action.label}
              </Text>
              {!!action.hint && (
                <Text nativeID={`${id}-${index}`} style={s.hint}>
                  {action.hint}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { zIndex: 20 },
  trigger: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: rounded(8),
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  triggerOpen: { borderColor: theme.accent },
  triggerText: { fontSize: 14, fontWeight: "600", color: theme.ink },
  list: {
    position: "absolute",
    top: "100%",
    right: 0,
    // Fits a 320 px wide phone without leaving the screen.
    width: 264,
    marginTop: 6,
    padding: 6,
    borderRadius: rounded(12),
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
    boxShadow: "0 10px 30px #00000040",
  },
  item: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 9,
    justifyContent: "center",
    borderRadius: rounded(8),
    gap: 2,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: theme.line,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    marginTop: 5,
    paddingTop: 12,
  },
  active: { backgroundColor: theme.accentSoft },
  itemText: { fontSize: 14, fontWeight: "600", color: theme.ink },
  hint: { fontSize: 12, lineHeight: 17, color: theme.muted },
});
