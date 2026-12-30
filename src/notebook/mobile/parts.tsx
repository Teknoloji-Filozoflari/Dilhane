import { useEffect, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { levelColors, rounded } from "../../theme";
import { ArticleWord } from "../components/ArticleWord";
import { colors, serif, styles } from "../styles";
import { Icon } from "./Icon";
import { usePhone } from "./phone";

export function PageTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" aria-level={1} style={s.title}>
      {children}
    </Text>
  );
}
export function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" aria-level={2} style={s.heading}>
      {children}
    </Text>
  );
}

// One line of tabs that slides sideways when it does not fit.
export function SectionTabs<T extends string>({
  label,
  value,
  tabs,
  onChange,
}: {
  label: string;
  value: T;
  tabs: { key: T; title: string; count?: number }[];
  onChange: (key: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={s.tabs}
      contentContainerStyle={s.tabsContent}
      accessibilityRole="tablist"
      aria-label={label}
    >
      {tabs.map((tab) => {
        const active = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            aria-selected={active}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(tab.key)}
            style={[s.tab, active && s.tabActive]}
          >
            <Text style={[s.tabText, active && s.tabTextActive]}>
              {tab.title}
              {tab.count ? ` ${tab.count}` : ""}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// Filters in one sliding line.
export function Chips({
  value,
  options,
  name = (label) => label,
  role = "button",
  onChange,
  children,
}: {
  value: string;
  options: { value: string; label: string }[];
  name?: (label: string) => string;
  // "tab" when a choice opens another exercise instead of filtering a list.
  role?: "button" | "tab";
  onChange: (value: string) => void;
  children?: ReactNode;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={s.bleed}
      contentContainerStyle={s.chips}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole={role}
            accessibilityLabel={name(option.label)}
            aria-pressed={role === "button" ? active : undefined}
            aria-selected={role === "tab" ? active : undefined}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={s.chipTarget}
          >
            <View style={[s.chip, active && { backgroundColor: colors.ink }]}>
              <Text
                style={[s.chipText, active && { color: colors.background }]}
              >
                {option.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
      {children}
    </ScrollView>
  );
}
export function ChipButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[s.chipTarget, disabled && { opacity: 0.5 }]}
    >
      <View style={[s.chip, s.chipOutline]}>
        <Text style={[s.chipText, { color: colors.accent }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

export function LevelSquare({ level }: { level: string }) {
  const palette = levelColors[level];
  return (
    <View
      style={[s.level, { backgroundColor: palette?.background ?? colors.hero }]}
    >
      <Text style={[s.levelText, { color: palette?.ink ?? colors.muted }]}>
        {level || "–"}
      </Text>
    </View>
  );
}

// One line of a list: what it is, a word about it, and where it leads.
export function ListRow({
  title,
  article,
  forms,
  detail,
  accessibilityLabel,
  level,
  foreign = false,
  end = "right",
  selected,
  onPress,
}: {
  title: string;
  // The article the title begins with, and the forms of a verb below it.
  article?: string;
  forms?: string;
  detail?: string;
  accessibilityLabel?: string;
  level?: string;
  // Text in the learned language is set in the serif face.
  foreign?: boolean;
  end?: "right" | "check" | { text: string };
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && { opacity: 0.55 }]}
    >
      {level !== undefined && <LevelSquare level={level} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={foreign ? s.rowForeign : s.rowTitle}>
          <ArticleWord name={title} article={article} />
        </Text>
        {!!forms && <Text style={s.rowDetail}>{forms}</Text>}
        {!!detail && (
          <Text numberOfLines={2} style={s.rowDetail}>
            {detail}
          </Text>
        )}
      </View>
      {typeof end === "object" ? (
        <Text style={s.rowDetail}>{end.text}</Text>
      ) : (
        <Icon name={end} size={20} color={colors.muted} />
      )}
    </Pressable>
  );
}

// The search field of a list page. It shows while the search button is on or
// something is still being searched for.
export function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { searching, setSearching, setSearchable } = usePhone();
  useEffect(() => {
    setSearchable(true);
    return () => setSearchable(false);
  }, [setSearchable]);
  if (!searching && !value) return null;
  return (
    <View style={s.search}>
      <Icon name="search" size={20} color={colors.muted} />
      <TextInput
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChange}
        autoFocus={searching}
        autoCorrect={false}
        returnKeyType="search"
        style={s.searchInput}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Aramayı kapat"
        onPress={() => {
          onChange("");
          setSearching(false);
        }}
        style={styles.closeButton}
      >
        <Icon name="close" size={20} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  title: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "700",
    letterSpacing: -0.6,
    color: colors.ink,
    marginBottom: 8,
  },
  heading: {
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "600",
    color: colors.ink,
    marginTop: 20,
    marginBottom: 4,
  },
  tabs: {
    flexGrow: 0,
    marginHorizontal: -20,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tabsContent: { paddingHorizontal: 20, gap: 22 },
  tab: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
    paddingTop: 3,
  },
  tabActive: { borderBottomColor: colors.accent },
  tabText: { fontSize: 15, color: colors.muted },
  tabTextActive: { color: colors.ink, fontWeight: "600" },
  bleed: { flexGrow: 0, marginHorizontal: -20 },
  chips: { paddingHorizontal: 20, gap: 8 },
  chipTarget: { minHeight: 44, minWidth: 44, justifyContent: "center" },
  chip: {
    minHeight: 36,
    paddingHorizontal: 13,
    borderRadius: rounded(18),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.hero,
  },
  chipOutline: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipText: { fontSize: 14, color: colors.ink },
  level: {
    width: 38,
    height: 38,
    borderRadius: rounded(10),
    alignItems: "center",
    justifyContent: "center",
  },
  levelText: { fontSize: 13, fontWeight: "600" },
  row: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowTitle: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "600",
    color: colors.ink,
  },
  rowForeign: {
    fontFamily: serif,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "600",
    color: colors.ink,
  },
  rowDetail: { fontSize: 13, lineHeight: 19, color: colors.muted },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingLeft: 14,
    marginTop: 4,
    marginBottom: 8,
    borderRadius: rounded(12),
    borderWidth: 1,
    borderColor: colors.field,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    fontSize: 16,
    color: colors.ink,
  },
});
