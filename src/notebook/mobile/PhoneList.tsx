import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../styles";
import { Button } from "../components/ui";
import { Icon } from "./Icon";
import { Chips, ListRow } from "./parts";
import { Sheet, SheetRow } from "./Sheet";

export type PhoneRow = {
  id: string;
  title: string;
  article?: string;
  forms?: string;
  level: string;
  detail?: string;
  due?: string;
  read?: boolean;
};
type Option = { value: string; label: string; count?: number };
export type FilterGroup = {
  title: string;
  value: string;
  // The choice that filters nothing out.
  neutral: string;
  options: Option[];
  onChange: (value: string) => void;
};

// The list of stories or words on a phone: one line of level filters, one
// line for the order, and then the records.
export function PhoneList({
  unit,
  rows,
  total,
  grouped,
  noLevel,
  levels,
  level,
  onLevel,
  sort,
  filters,
  filtered,
  onClear,
  pager,
  onOpen,
}: {
  unit: string;
  rows: PhoneRow[];
  total: number;
  grouped: string[];
  noLevel: string;
  levels: Option[];
  level: string;
  onLevel: (level: string) => void;
  sort: FilterGroup;
  filters: FilterGroup[];
  filtered: boolean;
  onClear: () => void;
  pager: ReactNode;
  onOpen: (id: string) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const chosen = (group: FilterGroup) =>
    group.options.find((option) => option.value === group.value)?.label ?? "";
  const active = filters.filter((group) => group.value !== group.neutral);
  const line = (row: PhoneRow) => (
    <ListRow
      key={row.id}
      foreign
      level={row.level}
      title={row.title}
      article={row.article}
      forms={row.forms}
      detail={row.detail}
      end={row.due ? { text: row.due } : row.read ? "check" : "right"}
      onPress={() => onOpen(row.id)}
    />
  );
  return (
    <View>
      {levels.length > 2 && (
        <Chips
          value={level}
          options={levels}
          name={(label) =>
            `${label}, ${levels.find((item) => item.label === label)?.count ?? 0} kayıt`
          }
          onChange={onLevel}
        />
      )}
      <View style={s.line}>
        <Text accessibilityLiveRegion="polite" style={s.meta}>
          {total} {unit}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sırala ve filtrele: ${[sort, ...active].map(chosen).join(", ")}`}
          aria-expanded={choosing}
          onPress={() => setChoosing(true)}
          style={({ pressed }) => [s.sort, pressed && { opacity: 0.5 }]}
        >
          <Text numberOfLines={1} style={[s.meta, { flexShrink: 1 }]}>
            {[sort, ...active].map(chosen).join(" · ")}
          </Text>
          <Icon name="down" size={18} color={colors.muted} />
        </Pressable>
      </View>
      {filtered && (
        <View style={s.clear}>
          <Button small secondary onPress={onClear}>
            Filtreleri temizle
          </Button>
        </View>
      )}
      {!total ? (
        <View style={s.empty}>
          <Text style={s.emptyTitle}>
            {filtered ? "Kayıt bulunamadı" : `Henüz ${unit} yok`}
          </Text>
          <Text style={s.meta}>
            {filtered
              ? "Aramanı veya filtrelerini değiştirebilirsin."
              : "Sağ alttaki düğmeyle ilkini ekle."}
          </Text>
        </View>
      ) : grouped.length ? (
        grouped.map((group) => {
          const part = rows.filter((row) => row.level === group);
          return part.length ? (
            <View key={group}>
              <Text accessibilityRole="header" style={s.group}>
                {group || noLevel}
              </Text>
              {part.map(line)}
            </View>
          ) : null;
        })
      ) : (
        rows.map(line)
      )}
      {pager}
      {choosing && (
        <Sheet title="Sırala ve filtrele" onClose={() => setChoosing(false)}>
          {[sort, ...filters].map((group) => (
            <View key={group.title} accessibilityRole="radiogroup">
              <Text style={s.group}>{group.title}</Text>
              {group.options.map((option) => (
                <SheetRow
                  key={option.value}
                  role="radio"
                  label={option.label}
                  hint={
                    option.count === undefined
                      ? undefined
                      : `${option.count} ${unit}`
                  }
                  selected={option.value === group.value}
                  onPress={() => {
                    group.onChange(option.value);
                    setChoosing(false);
                  }}
                />
              ))}
            </View>
          ))}
        </Sheet>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  line: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  sort: {
    minHeight: 44,
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  meta: { fontSize: 14, lineHeight: 21, color: colors.muted },
  clear: { flexDirection: "row", marginBottom: 6 },
  group: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    color: colors.muted,
    marginTop: 12,
  },
  empty: { paddingVertical: 28, gap: 6 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.ink },
});
