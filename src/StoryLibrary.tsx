import { theme, cardFrame, rounded } from "./theme";
import { StudyHeader } from "./StudyHeader";
import { CollectionBrowser, type BrowserState } from "./CollectionBrowser";
import React, { useMemo, useState } from "react";
import { storyLibraryItems, SUCCESS_SERIES } from "./story-series";
import { StorySeriesPanel } from "./StorySeriesPanel";
import {
  Modal,
  ScrollView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LEVELS, Level, Story, type Word } from "./model";
import { useLanguage } from "./notebook/language";
import { AddButton, usePhone } from "./notebook/mobile/phone";

type Props = {
  stories: Story[];
  words: Word[];
  wide: boolean;
  onRead: (story: Story) => void;
  onAdd: (level?: Level) => void;
  onImport: () => void;
  disabled: boolean;
  browserState: BrowserState;
  onBrowserStateChange: (state: BrowserState) => void;
  // Shown between the reading progress and the story list.
  recommendations?: React.ReactNode;
};
function Action({
  label,
  onPress,
  primary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        primary && s.primary,
        (pressed || disabled) && { opacity: 0.5 },
      ]}
    >
      <Text style={[s.actionText, primary && { color: theme.onAccent }]}>
        {label}
      </Text>
    </Pressable>
  );
}
export function StoryLibrary({
  stories,
  words,
  wide,
  onRead,
  onAdd,
  onImport,
  disabled,
  browserState,
  onBrowserStateChange,
  recommendations,
}: Props) {
  const language = useLanguage();
  const { phone } = usePhone();
  const [seriesOpen, setSeriesOpen] = useState(false);
  const items = useMemo(() => {
    const saved = new Map<string, number>();
    for (const word of words)
      for (const id of new Set([word.storyId, ...(word.storyIds ?? [])]))
        if (id) saved.set(id, (saved.get(id) ?? 0) + 1);
    return storyLibraryItems(stories, saved);
  }, [stories, words]);
  const fileLabel =
    Platform.OS === "web" ? "PDF / dosya ekle" : "Metin dosyası ekle";
  const fileHint =
    Platform.OS === "web"
      ? "PDF, Markdown veya TXT dosyalarını tek tek ekleyebilirsin. Dosyalar bu cihazda işlenir."
      : "Markdown veya TXT dosyalarını ekleyebilirsin. PDF için bilgisayardaki web sürümünü kullan.";
  const write = () =>
    onAdd(
      LEVELS.includes(browserState.level as Level)
        ? (browserState.level as Level)
        : undefined,
    );
  const header = phone ? (
    <AddButton
      label="Metin ekle"
      options={[
        { label: fileLabel, hint: fileHint, disabled, onPress: onImport },
        {
          label: "Metin yaz",
          hint: "Kendi metnini yapıştır veya yaz.",
          disabled,
          onPress: write,
        },
      ]}
    />
  ) : (
    <>
      <StudyHeader
        eyebrow="OKU · KEŞFET · ÖĞREN"
        title="Bir hikâyeyle başla."
        description={`Merak ettiğin bir dünyaya adım at. Her sayfada ${language.name} bilgine yeni bir şey kat.`}
        count={stories.length}
        unit="okuma metni"
        wide={wide}
      />
      <View style={s.heading}>
        <View style={{ gap: 9, flexShrink: 1 }}>
          <Text style={s.title}>Kütüphanem</Text>
          <Text style={s.description}>
            Seviyeni seç. Bir başlığa dokun. Okumaya başla.
          </Text>
        </View>
        <View style={s.actions}>
          <Action
            label={fileLabel}
            primary
            disabled={disabled}
            onPress={onImport}
          />
          <Action label="+ Metin yaz" disabled={disabled} onPress={write} />
        </View>
      </View>
      <View style={s.progressRow}>
        <Text style={s.progressText}>
          {stories.filter((story) => story.read).length} / {stories.length}{" "}
          metin okundu
        </Text>
        <View style={s.progressTrack}>
          <View
            style={[
              s.progressFill,
              {
                width: `${stories.length ? Math.round((stories.filter((story) => story.read).length / stories.length) * 100) : 0}%`,
              },
            ]}
          />
        </View>
      </View>
      {recommendations}
    </>
  );
  return (
    <>
      {header}
      <CollectionBrowser
        kind="stories"
        wide={wide}
        state={browserState}
        onStateChange={onBrowserStateChange}
        items={items}
        onOpen={(id) => {
          if (id === SUCCESS_SERIES) {
            setSeriesOpen(true);
            return;
          }
          const story = stories.find((row) => row.id === id);
          if (story) onRead(story);
        }}
      />
      <Modal
        visible={seriesOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSeriesOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#0008",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              maxHeight: "90%",
              width: "100%",
              maxWidth: 600,
              alignSelf: "center",
              backgroundColor: theme.surface,
              borderRadius: rounded(14),
              padding: 16,
            }}
          >
            <Action label="Kapat" onPress={() => setSeriesOpen(false)} />
            <ScrollView>
              <StorySeriesPanel
                stories={stories}
                onOpen={(story) => {
                  setSeriesOpen(false);
                  onRead(story);
                }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
      {!phone && <Text style={s.footnote}>{fileHint}</Text>}
    </>
  );
}
const s = StyleSheet.create({
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 22,
  },
  progressText: { fontSize: 12, color: theme.muted },
  progressTrack: {
    height: 4,
    flex: 1,
    maxWidth: 180,
    borderRadius: 2,
    backgroundColor: theme.line,
    overflow: "hidden",
  },
  progressFill: { height: 4, backgroundColor: theme.accent },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    color: theme.accent,
    marginBottom: 12,
  },
  heading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "600",
    color: theme.ink,
    letterSpacing: -1,
  },
  description: { color: theme.muted, fontSize: 16, lineHeight: 25 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  action: {
    minHeight: 44,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: rounded(8),
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: theme.accent, borderColor: theme.accent },
  actionText: { fontSize: 14, fontWeight: "600", color: theme.ink },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 22 },
  filter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: rounded(9),
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  activeFilter: { backgroundColor: theme.ink, borderColor: theme.ink },
  filterText: { fontSize: 16, fontWeight: "600", color: theme.ink },
  filterCount: { color: "#718199", fontSize: 13 },
  searchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 14,
    marginBottom: 18,
  },
  search: {
    minHeight: 48,
    flexGrow: 1,
    flexBasis: 240,
    maxWidth: 470,
    padding: 13,
    fontSize: 16,
    color: theme.ink,
    backgroundColor: theme.surface,
    borderRadius: rounded(8),
    borderWidth: 1,
    borderColor: theme.field,
  },
  meta: { fontSize: 14, lineHeight: 22, color: theme.muted },
  section: { marginBottom: 24 },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 14,
    marginTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  sectionTitle: { fontSize: 23, fontWeight: "700", color: theme.ink },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: 18 },
  card: {
    ...cardFrame,
    width: "100%",
    padding: 24,
    borderRadius: rounded(13),
    minHeight: 96,
    justifyContent: "center",
    alignItems: "center",
  },
  half: { flexBasis: "45%", flexGrow: 1, width: "48%" },
  badge: { fontSize: 12, color: theme.muted, marginBottom: 13 },
  storyTitle: {
    fontSize: 26,
    fontFamily: Platform.OS === "android" ? "serif" : "Georgia",
    color: theme.ink,
    textAlign: "center",
  },
  preview: { fontSize: 16, lineHeight: 25, color: "#63738a", marginBottom: 23 },
  cardBottom: {
    marginTop: "auto",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
    alignItems: "center",
  },
  empty: {
    padding: 22,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: theme.infoDashed,
    borderRadius: rounded(11),
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    alignItems: "center",
    justifyContent: "space-between",
  },
  footnote: { color: theme.muted, fontSize: 14, lineHeight: 23, marginTop: 8 },
  review: {
    padding: 20,
    borderRadius: rounded(12),
    backgroundColor: theme.reviewSoft,
    gap: 12,
    marginBottom: 16,
  },
  reviewRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "center",
    justifyContent: "space-between",
  },
  reviewTitle: { color: theme.ink, fontSize: 16, flexShrink: 1 },
});
