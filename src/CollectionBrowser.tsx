import { theme, levelColors, cardFrame, rounded } from "./theme";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GERMAN_ARTICLES } from "./german";
import { LEVELS } from "./model";
import { pageSlice } from "./pagination";
import { WORD_TYPES, isVerbType, wordTypeKey } from "./word-types";
import { articleColors } from "./notebook/components/ArticleWord";
import { useLanguage } from "./notebook/language";
import { SearchField } from "./notebook/mobile/parts";
import { usePhone } from "./notebook/mobile/phone";
import { PhoneList } from "./notebook/mobile/PhoneList";
type Item = {
  id: string;
  title: string;
  // The word without its article, which it is sorted by: "der Bahnhof" is in B.
  name?: string;
  // The article of a German noun and the forms of a verb.
  article?: string;
  forms?: string;
  search: string;
  level: string;
  read?: boolean;
  members?: Item[];
  // The line under the title and the next study day, on a phone.
  detail?: string;
  due?: string;
  wordType?: string;
  verbRegularity?: string;
};
export type BrowserState = {
  query: string;
  level: string;
  sort: string;
  status: string;
  wordType: string;
  verbRegularity: string;
  article: string;
  page: number;
};
export const initialBrowserState: BrowserState = {
  query: "",
  level: "all",
  sort: "new",
  status: "all",
  wordType: "all",
  verbRegularity: "all",
  article: "all",
  page: 1,
};
type DropdownField = "wordType" | "verbRegularity" | "article";
// The second filter belongs to one kind of word, so another kind clears it.
const cleared = (field: string) =>
  field === "wordType" ? { verbRegularity: "all", article: "all" } : {};
type Props = {
  items: Item[];
  kind: "words" | "stories";
  onOpen: (id: string) => void;
  wide: boolean;
  state?: BrowserState;
  onStateChange?: (state: BrowserState) => void;
  renderAction?: (id: string) => React.ReactNode;
};

export function CollectionBrowser({
  items,
  kind,
  onOpen,
  state,
  onStateChange,
  renderAction,
}: Props) {
  const [localState, setLocalState] =
    useState<BrowserState>(initialBrowserState);
  const { code, inflection, levels: levelled } = useLanguage();
  const noLevel = levelled ? "Seviye bekliyor" : "Seviyesiz";
  const { phone } = usePhone();
  const [gridWidth, setGridWidth] = useState(0);
  const [openFilter, setOpenFilter] = useState<DropdownField | null>(null);
  const browser = state ?? localState;
  const change = onStateChange ?? setLocalState;
  const {
    query,
    level,
    sort,
    status,
    wordType = "all",
    verbRegularity = "all",
    article = "all",
    page,
  } = browser;
  const gap = 12;
  const minimumTileWidth = kind === "stories" ? 235 : 185;
  const maximumColumns = kind === "stories" ? 4 : 5;
  const columns = gridWidth
    ? Math.max(
        1,
        Math.min(
          maximumColumns,
          Math.floor((gridWidth + gap) / (minimumTileWidth + gap)),
        ),
      )
    : 1;
  const tileWidth = gridWidth
    ? (gridWidth - gap * (columns - 1)) / columns
    : "100%";
  const counts = useMemo(() => {
    const result: Record<string, number> = { all: items.length, pending: 0 };
    for (const item of items) {
      const key = item.level || "pending";
      result[key] = (result[key] ?? 0) + 1;
    }
    return result;
  }, [items]);
  const typeCounts = useMemo(() => {
    const result: Record<string, number> = { all: items.length };
    for (const item of items) {
      const key = wordTypeKey(item.wordType ?? "");
      result[key] = (result[key] ?? 0) + 1;
      if (key === "phrasal verb") result.verb = (result.verb ?? 0) + 1;
    }
    return result;
  }, [items]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("tr");
    const rows = items.filter((group) =>
      (group.members ?? [group]).some(
        (item) =>
          (level === "all" ||
            (level === "pending" ? !item.level : item.level === level)) &&
          (status === "all" || (status === "read" ? item.read : !item.read)) &&
          (kind !== "words" ||
            ((wordType === "all" ||
              wordTypeKey(item.wordType ?? "") === wordType ||
              (wordType === "verb" &&
                wordTypeKey(item.wordType ?? "") === "phrasal verb")) &&
              (verbRegularity === "all" ||
                ((wordTypeKey(item.wordType ?? "") === "verb" ||
                  wordTypeKey(item.wordType ?? "") === "phrasal verb") &&
                  (item.verbRegularity || "pending") === verbRegularity)) &&
              (article === "all" ||
                (wordTypeKey(item.wordType ?? "") === "noun" &&
                  (item.article || "pending") === article)))) &&
          (!needle || item.search.toLocaleLowerCase("tr").includes(needle)),
      ),
    );
    if (sort === "new") return rows.reverse();
    return rows.sort(
      (a, b) =>
        (a.name ?? a.title).localeCompare(b.name ?? b.title, code, {
          sensitivity: "base",
          numeric: true,
        }) * (sort === "az" ? 1 : -1),
    );
  }, [
    items,
    kind,
    level,
    status,
    wordType,
    verbRegularity,
    article,
    query,
    sort,
    code,
  ]);
  const result = pageSlice(filtered, page);
  const typeOptions: readonly (readonly [string, string, number])[] = [
    ["all", "Tüm türler", items.length],
    ...WORD_TYPES.map(
      ([key, name]) => [key, name, typeCounts[key] ?? 0] as const,
    ),
    ["pending", "Tür bekliyor", typeCounts.pending ?? 0],
    ["other", "Diğer", typeCounts.other ?? 0],
  ];
  const verbsOnly = wordType === "verb" || wordType === "phrasal verb";
  const regularities: readonly (readonly [string, string, number])[] = [
    [
      "all",
      "Tüm fiiller",
      items.filter((item) => {
        const key = wordTypeKey(item.wordType ?? "");
        return wordType === "verb"
          ? key === "verb" || key === "phrasal verb"
          : key === "phrasal verb";
      }).length,
    ],
    [
      "regular",
      "Düzenli",
      items.filter(
        (item) =>
          item.verbRegularity === "regular" &&
          (wordType === "verb"
            ? isVerbType(item.wordType ?? "")
            : wordTypeKey(item.wordType ?? "") === "phrasal verb"),
      ).length,
    ],
    [
      "irregular",
      "Düzensiz",
      items.filter(
        (item) =>
          item.verbRegularity === "irregular" &&
          (wordType === "verb"
            ? isVerbType(item.wordType ?? "")
            : wordTypeKey(item.wordType ?? "") === "phrasal verb"),
      ).length,
    ],
    [
      "pending",
      "Belirlenmemiş",
      items.filter(
        (item) =>
          !item.verbRegularity &&
          (wordType === "verb"
            ? isVerbType(item.wordType ?? "")
            : wordTypeKey(item.wordType ?? "") === "phrasal verb"),
      ).length,
    ],
  ];
  const nounsOnly = inflection === "de" && wordType === "noun";
  const nouns = items.filter(
    (item) => wordTypeKey(item.wordType ?? "") === "noun",
  );
  const articleOptions: readonly (readonly [string, string, number])[] = [
    ["all", "Tüm artikeller", nouns.length],
    ...[...GERMAN_ARTICLES, "pending"].map(
      (value) =>
        [
          value,
          value === "pending" ? "Belirlenmemiş" : value,
          nouns.filter((item) => (item.article || "pending") === value).length,
        ] as const,
    ),
  ];
  const chosen = { wordType, verbRegularity, article };
  function selectFilter(field: DropdownField, value: string) {
    change({
      ...browser,
      [field]: value,
      ...cleared(field),
      page: 1,
    });
    setOpenFilter(null);
  }
  function dropdown(
    field: DropdownField,
    label: string,
    options: readonly (readonly [string, string, number])[],
  ) {
    const open = openFilter === field;
    const text =
      options.find(([value]) => value === chosen[field])?.[1] ?? "Diğer";
    return (
      <View style={s.dropdownWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${text}`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpenFilter(open ? null : field)}
          style={[s.dropdownToggle, open && s.dropdownOpen]}
        >
          <Text style={s.dropdownLabel}>{label}</Text>
          <Text style={s.dropdownValue}>
            {text} {open ? "▴" : "▾"}
          </Text>
        </Pressable>
        {open && (
          <ScrollView style={s.dropdownMenu} nestedScrollEnabled>
            {options.map(([value, name, count]) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: chosen[field] === value }}
                onPress={() => selectFilter(field, value)}
                style={[
                  s.dropdownOption,
                  chosen[field] === value && s.dropdownSelected,
                ]}
              >
                <Text style={s.dropdownOptionText}>{name}</Text>
                <Text style={s.meta}>{count}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
    );
  }
  function chip(
    value: string,
    label: string,
    selected: string,
    field: "level" | "sort" | "status",
  ) {
    return (
      <Pressable
        key={value}
        accessibilityRole="button"
        accessibilityState={{ selected: selected === value }}
        onPress={() =>
          change({
            ...browser,
            [field]: value,
            ...cleared(field),
            page: 1,
          })
        }
        style={[
          s.chip,
          selected === value && s.active,
          selected !== value &&
            levelColors[value] && {
              backgroundColor: levelColors[value].background,
            },
        ]}
      >
        <Text style={[s.chipText, selected === value && s.activeText]}>
          {label}
        </Text>
      </Pressable>
    );
  }
  function tile(item: Item) {
    const palette = levelColors[item.level];
    const itemArticle = GERMAN_ARTICLES.find((name) => name === item.article);
    return (
      <View
        key={item.id}
        style={[
          s.tile,
          kind === "stories" ? s.storyTile : s.wordTile,
          { width: tileWidth, borderTopColor: palette?.ink ?? theme.line },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.title}
          onPress={() => onOpen(item.id)}
          style={({ pressed }) => [
            { gap: 8, minHeight: 44 },
            pressed && s.pressedTile,
          ]}
        >
          <View style={s.tileMeta}>
            <Text
              style={[
                s.badge,
                {
                  backgroundColor: palette?.background ?? theme.background,
                  color: palette?.ink ?? theme.muted,
                },
              ]}
            >
              {item.level || noLevel}
            </Text>
            {!!itemArticle && (
              <Text
                style={[
                  s.badge,
                  s.articleBadge,
                  {
                    color: articleColors[itemArticle],
                    borderColor: articleColors[itemArticle],
                  },
                ]}
              >
                {itemArticle}
              </Text>
            )}
            {kind === "stories" && item.read && (
              <Text style={s.readBadge}>✓ Okundu</Text>
            )}
          </View>
          <Text style={[s.title, kind === "words" && s.wordTitle]}>
            {itemArticle ? item.name : item.title}
          </Text>
          {!!item.forms && <Text style={s.forms}>{item.forms}</Text>}
        </Pressable>
        {renderAction?.(item.id)}
      </View>
    );
  }
  function grid(rows: Item[]) {
    return (
      <View
        style={s.grid}
        onLayout={(event) => {
          const width = Math.round(event.nativeEvent.layout.width);
          setGridWidth((current) => (current === width ? current : width));
        }}
      >
        {rows.map(tile)}
      </View>
    );
  }
  const searchLabel = kind === "words" ? "Kelimelerde ara" : "Hikâyelerde ara";
  const searchHint =
    kind === "words"
      ? "Kelime veya Türkçe anlam ara…"
      : "Başlık veya hikâye içinde ara…";
  const search = (value: string) =>
    change({ ...browser, query: value, page: 1 });
  const pager = result.pages > 1 && (
    <View style={[s.row, { justifyContent: "center", paddingVertical: 16 }]}>
      <Pressable
        accessibilityRole="button"
        disabled={result.page === 1}
        onPress={() => change({ ...browser, page: result.page - 1 })}
        style={[s.chip, result.page === 1 && s.disabled]}
      >
        <Text style={s.chipText}>← Önceki</Text>
      </Pressable>
      <Text style={s.meta}>
        Sayfa {result.page} / {result.pages}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={result.page === result.pages}
        onPress={() => change({ ...browser, page: result.page + 1 })}
        style={[s.chip, result.page === result.pages && s.disabled]}
      >
        <Text style={s.chipText}>Sonraki →</Text>
      </Pressable>
    </View>
  );
  if (phone) {
    const set = (field: keyof BrowserState) => (value: string) =>
      change({
        ...browser,
        [field]: value,
        ...cleared(field),
        page: 1,
      });
    const levelName = (value: string) =>
      value === "all" ? "Tümü" : value === "pending" ? noLevel : value;
    return (
      <View>
        <SearchField
          label={searchLabel}
          placeholder={searchHint}
          value={query}
          onChange={search}
        />
        <PhoneList
          unit={kind === "words" ? "kelime" : "metin"}
          rows={result.rows}
          total={result.total}
          // Words follow the chosen order; stories stand under their level.
          grouped={kind === "stories" ? [...LEVELS, ""] : []}
          noLevel={noLevel}
          levels={["all", ...LEVELS, "pending"]
            .filter((value) => counts[value] || value === level)
            .map((value) => ({
              value,
              label: levelName(value),
              count: counts[value] ?? 0,
            }))}
          level={level}
          onLevel={set("level")}
          sort={{
            title: "Sıralama",
            value: sort,
            neutral: "new",
            options: [
              { value: "new", label: "Son eklenen" },
              { value: "az", label: "A–Z" },
              { value: "za", label: "Z–A" },
            ],
            onChange: set("sort"),
          }}
          filters={
            kind === "stories"
              ? [
                  {
                    title: "Okuma durumu",
                    value: status,
                    neutral: "all",
                    options: [
                      { value: "all", label: "Tüm hikâyeler" },
                      { value: "unread", label: "Okunmadı" },
                      { value: "read", label: "Okundu" },
                    ],
                    onChange: set("status"),
                  },
                ]
              : [
                  {
                    title: "Kelime türü",
                    value: wordType,
                    neutral: "all",
                    options: typeOptions
                      .filter(([value, , count]) => count || value === wordType)
                      .map(([value, label, count]) => ({
                        value,
                        label,
                        count,
                      })),
                    onChange: set("wordType"),
                  },
                  ...(verbsOnly
                    ? [
                        {
                          title: "Fiil türü",
                          value: verbRegularity,
                          neutral: "all",
                          options: regularities.map(
                            ([value, label, count]) => ({
                              value,
                              label,
                              count,
                            }),
                          ),
                          onChange: set("verbRegularity"),
                        },
                      ]
                    : []),
                  ...(nounsOnly
                    ? [
                        {
                          title: "Artikel",
                          value: article,
                          neutral: "all",
                          options: articleOptions.map(
                            ([value, label, count]) => ({
                              value,
                              label,
                              count,
                            }),
                          ),
                          onChange: set("article"),
                        },
                      ]
                    : []),
                ]
          }
          filtered={
            !!query.trim() ||
            level !== "all" ||
            status !== "all" ||
            wordType !== "all" ||
            verbRegularity !== "all" ||
            article !== "all"
          }
          onClear={() => change({ ...initialBrowserState, sort })}
          pager={pager}
          onOpen={onOpen}
        />
      </View>
    );
  }
  return (
    <View style={{ gap: 20 }}>
      <View style={s.panel}>
        <TextInput
          accessibilityLabel={searchLabel}
          placeholder={searchHint}
          value={query}
          onChangeText={search}
          style={s.search}
        />
        <View style={s.row}>
          {["all", ...LEVELS, "pending"].map((value) =>
            chip(
              value,
              `${value === "all" ? "Tümü" : value === "pending" ? noLevel : value} · ${counts[value] ?? 0}`,
              level,
              "level",
            ),
          )}
        </View>
        {kind === "words" && (
          <View style={s.row}>
            {dropdown("wordType", "Kelime türü", typeOptions)}
            {verbsOnly && dropdown("verbRegularity", "Fiil türü", regularities)}
            {nounsOnly && dropdown("article", "Artikel", articleOptions)}
          </View>
        )}
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <View style={s.row}>
            {chip("new", "Son eklenen", sort, "sort")}
            {chip("az", "A–Z", sort, "sort")}
            {chip("za", "Z–A", sort, "sort")}
          </View>
          {kind === "stories" && (
            <View style={s.row}>
              {chip("all", "Tüm hikâyeler", status, "status")}
              {chip("unread", "Okunmadı", status, "status")}
              {chip("read", "Okundu", status, "status")}
            </View>
          )}
        </View>
      </View>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text accessibilityLiveRegion="polite" style={s.meta}>
          {result.total} sonuç · {result.start}–{result.end} gösteriliyor
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => change(initialBrowserState)}
          style={s.chip}
        >
          <Text style={s.chipText}>Filtreleri temizle</Text>
        </Pressable>
      </View>
      {result.total === 0 ? (
        <View style={s.panel}>
          <Text style={s.empty}>Kayıt bulunamadı</Text>
          <Text style={s.meta}>
            Aramanı veya filtrelerini değiştirebilirsin.
          </Text>
        </View>
      ) : (
        [...LEVELS, ""].map((group) => {
          const rows = result.rows.filter((item) => item.level === group);
          return rows.length ? (
            <View key={group} style={{ gap: 12 }}>
              <Text
                accessibilityRole="header"
                style={[
                  s.group,
                  { color: levelColors[group]?.ink ?? theme.muted },
                ]}
              >
                {group || noLevel}
              </Text>
              {grid(rows)}
            </View>
          ) : null;
        })
      )}
      {pager}
    </View>
  );
}
const s = StyleSheet.create({
  panel: {
    ...cardFrame,
    borderRadius: rounded(18),
    padding: 18,
    gap: 12,
  },
  search: {
    minHeight: 52,
    backgroundColor: theme.background,
    borderRadius: rounded(12),
    padding: 14,
    fontSize: 16,
    color: theme.ink,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
    maxWidth: "100%",
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: rounded(24),
    justifyContent: "center",
  },
  chipText: { fontSize: 14, color: theme.muted },
  active: { backgroundColor: theme.accent },
  activeText: { color: theme.onAccent, fontWeight: "600" },
  meta: { fontSize: 14, color: theme.muted, lineHeight: 22 },
  group: { fontSize: 18, fontWeight: "600", color: theme.ink, marginTop: 8 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "flex-start",
  },
  tile: {
    ...cardFrame,
    borderTopWidth: 3,
    borderRadius: rounded(12),
    justifyContent: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 8,
  },
  storyTile: { minHeight: 88 },
  wordTile: { minHeight: 72 },
  pressedTile: { backgroundColor: theme.accentSoft },
  tileMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  title: { fontSize: 17, lineHeight: 23, color: theme.ink, fontWeight: "600" },
  wordTitle: { fontSize: 18, lineHeight: 24 },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: rounded(5),
    fontSize: 11,
    fontWeight: "700",
  },
  articleBadge: { borderWidth: 1, paddingVertical: 1 },
  forms: { fontSize: 12, lineHeight: 17, color: theme.muted },
  readBadge: { color: theme.accent, fontSize: 11, fontWeight: "600" },
  empty: { fontSize: 21, color: theme.ink },
  dropdownWrap: { minWidth: 190, flexGrow: 1, maxWidth: 280 },
  dropdownToggle: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: rounded(12),
    backgroundColor: theme.background,
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: "center",
  },
  dropdownOpen: { borderColor: theme.accent },
  dropdownLabel: { color: theme.muted, fontSize: 12, fontWeight: "600" },
  dropdownValue: { color: theme.ink, fontSize: 15, fontWeight: "600" },
  dropdownMenu: {
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: rounded(12),
    backgroundColor: theme.surface,
    marginTop: 6,
    padding: 4,
    maxHeight: 320,
    overflow: "scroll",
  },
  dropdownOption: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: rounded(8),
  },
  dropdownSelected: { backgroundColor: theme.accentSoft },
  dropdownOptionText: { color: theme.ink, fontSize: 14 },
  disabled: { opacity: 0.35 },
});
