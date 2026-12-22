import { useMemo } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type { BrowserState } from "../../CollectionBrowser";
import type { Notebook, Story, StoryNoteCategory } from "../../model";
import { STORY_NOTE_CATEGORIES } from "../../model";
import { StoryLibrary } from "../../StoryLibrary";
import { Blank, Button } from "../components/ui";
import { StoryRecommendations } from "../components/StoryRecommendations";
import type { StoryTab, StudyView } from "../hooks/useStudyView";
import {
  Chips,
  ListRow,
  PageTitle,
  SearchField,
  SectionTabs,
} from "../mobile/parts";
import { usePhone } from "../mobile/phone";
import { styles } from "../styles";
import { storyNoteLabels, type Editor } from "../types";
import { useLanguage } from "../language";
type Props = {
  noteFilters: StudyView["noteFilters"];
  data: Notebook;
  desktop: boolean;
  storyBrowser: BrowserState;
  setStoryBrowser: (state: BrowserState) => void;
  busy: boolean;
  storageError: string;
  importStatus: string | null;
  importStory: () => Promise<void>;
  openEditor: (
    kind: Editor["kind"],
    row?: Story,
    preset?: Record<string, string>,
  ) => void;
  tab: StoryTab;
  setTab: (tab: StoryTab) => void;
  onRead: (story: Story) => void;
  onOpenNote: (id: string) => void;
};
export function StoriesScreen({
  noteFilters,
  data,
  desktop,
  storyBrowser,
  setStoryBrowser,
  busy,
  storageError,
  importStatus,
  importStory,
  openEditor,
  tab,
  setTab,
  onRead,
  onOpenNote,
}: Props) {
  const { phone } = usePhone();
  const {
    noteSearch,
    setNoteSearch,
    noteCategory,
    setNoteCategory,
    notePage,
    setNotePage,
  } = noteFilters;
  // Coverage is measured with the English word lists.
  const { levels } = useLanguage();
  const matchedNotes = useMemo(
    () =>
      (data.storyNotes ?? []).filter(
        (note) =>
          (noteCategory === "all" || note.category === noteCategory) &&
          `${note.title} ${note.body} ${note.selection} ${(note.tags ?? []).join(" ")} ${data.stories.find((s) => s.id === note.storyId)?.title ?? ""}`
            .toLocaleLowerCase("tr")
            .includes(noteSearch.trim().toLocaleLowerCase("tr")),
      ),
    [data.storyNotes, data.stories, noteCategory, noteSearch],
  );
  const notePages = Math.max(1, Math.ceil(matchedNotes.length / 20));
  const library = (
    <StoryLibrary
      stories={data.stories}
      words={data.words}
      wide={desktop}
      browserState={storyBrowser}
      onBrowserStateChange={setStoryBrowser}
      disabled={busy || !!storageError || !!importStatus}
      onImport={() => {
        void importStory();
      }}
      onAdd={(level) =>
        openEditor("stories", undefined, { level: level ?? "" })
      }
      onRead={onRead}
      recommendations={
        levels && <StoryRecommendations data={data} onRead={onRead} />
      }
    />
  );
  const searchLabel = "Hikâye notlarında ara";
  const searchHint = "Başlık, not, seçili ifade veya etiket ara…";
  function search(value: string) {
    setNoteSearch(value);
    setNotePage(1);
  }
  const categories = ["all", ...STORY_NOTE_CATEGORIES].map((category) => ({
    value: category,
    label:
      category === "all"
        ? "Tümü"
        : storyNoteLabels[category as StoryNoteCategory],
  }));
  function choose(category: string) {
    setNoteCategory(category);
    setNotePage(1);
  }
  const list = (
    <>
      {phone ? (
        <>
          <SearchField
            label={searchLabel}
            placeholder={searchHint}
            value={noteSearch}
            onChange={search}
          />
          <Chips value={noteCategory} options={categories} onChange={choose} />
        </>
      ) : (
        <>
          <View style={styles.sectionHeading}>
            <Text style={styles.h2}>Hikâye notlarım</Text>
            <Text style={styles.meta}>
              {data.storyNotes?.length ?? 0} kayıt
            </Text>
          </View>
          <TextInput
            accessibilityLabel={searchLabel}
            placeholder={searchHint}
            value={noteSearch}
            onChangeText={search}
            style={styles.input}
          />
          <View style={styles.levels}>
            {categories.map(({ value, label }) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: noteCategory === value }}
                onPress={() => choose(value)}
                style={[
                  styles.level,
                  noteCategory === value && styles.activeNav,
                ]}
              >
                <Text
                  style={
                    noteCategory === value ? styles.activeText : styles.meta
                  }
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <Text style={styles.meta}>{matchedNotes.length} sonuç</Text>
      {matchedNotes
        .slice(
          (Math.min(notePage, notePages) - 1) * 20,
          Math.min(notePage, notePages) * 20,
        )
        .map((note) =>
          phone ? (
            <ListRow
              key={note.id}
              title={note.title}
              detail={[
                storyNoteLabels[note.category],
                data.stories.find((s) => s.id === note.storyId)?.title,
                ...(note.tags ?? []).map((tag) => `#${tag}`),
              ]
                .filter(Boolean)
                .join(" · ")}
              onPress={() => onOpenNote(note.storyId)}
            />
          ) : (
            <Pressable
              key={note.id}
              accessibilityRole="button"
              onPress={() => {
                onOpenNote(note.storyId);
              }}
              style={[styles.card, { marginBottom: 10, padding: 16 }]}
            >
              <Text style={styles.meta}>
                {storyNoteLabels[note.category]} ·{" "}
                {data.stories.find((s) => s.id === note.storyId)?.title}
              </Text>
              <Text style={styles.h2}>{note.title}</Text>
              <Text style={styles.muted}>
                {(note.tags ?? []).map((tag) => `#${tag}`).join("  ")}
              </Text>
            </Pressable>
          ),
        )}
      {notePages > 1 && (
        <View style={styles.actions}>
          <Button
            secondary
            disabled={notePage <= 1}
            onPress={() => setNotePage((page) => page - 1)}
          >
            ← Önceki
          </Button>
          <Text style={styles.meta}>
            Sayfa {notePage} / {notePages}
          </Text>
          <Button
            secondary
            disabled={notePage >= notePages}
            onPress={() => setNotePage((page) => page + 1)}
          >
            Sonraki →
          </Button>
        </View>
      )}
      {!(data.storyNotes ?? []).length && (
        <Blank
          title="Henüz hikâye notun yok"
          description="Hikâyede ifade veya cümle seçerek not ekle; etiketlediğin notları burada bul."
        />
      )}
    </>
  );
  if (!phone)
    return (
      <>
        {library}
        {list}
      </>
    );
  const shown = tab === "advice" && !levels ? "list" : tab;
  return (
    <>
      <PageTitle>Hikâyeler</PageTitle>
      <SectionTabs
        label="Hikâye bölümleri"
        value={shown}
        tabs={[
          { key: "list", title: "Okuma listem" },
          { key: "notes", title: "Notlarım" },
          ...(levels ? [{ key: "advice" as const, title: "Sana uygun" }] : []),
        ]}
        onChange={setTab}
      />
      {shown === "list" ? (
        library
      ) : shown === "notes" ? (
        list
      ) : (
        <StoryRecommendations data={data} onRead={onRead} />
      )}
    </>
  );
}
