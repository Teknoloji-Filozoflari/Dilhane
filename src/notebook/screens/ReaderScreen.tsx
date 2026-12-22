import React, { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import type { Notebook, Story, StoryNote, Token, Word } from "../../model";
import { ReadingText } from "../../ReadingText";
import { StoryAudio } from "../../StoryAudio";
import { StorySeriesPanel } from "../../StorySeriesPanel";
import { ActionMenu } from "../components/ActionMenu";
import { NoteSelection } from "../components/NoteSelection";
import { Blank, Button } from "../components/ui";
import type { StudyView } from "../hooks/useStudyView";
import { styles } from "../styles";
import { storyNoteLabels, type Editor, type Persist } from "../types";
import { useTextLevel } from "../hooks/useTextLevel";
import { LEVELS } from "../../model";
import { useLanguage } from "../language";
type Props = {
  readerSettings: StudyView["readerSettings"];
  data: Notebook;
  story: Story;
  desktop: boolean;
  busy: boolean;
  editor: Editor | null;
  selectedWord: Word | undefined;
  readingText: string;
  phraseMode: boolean;
  onSelectWordPhrase: () => void;
  setPhraseToWord: (value: boolean) => void;
  setPhraseMode: (value: boolean) => void;
  phraseStart: Token | null;
  setPhraseStart: (value: Token | null) => void;
  sentenceMode: boolean;
  setSentenceMode: (value: boolean) => void;
  persist: Persist;
  onBack: () => void;
  openEditor: (kind: Editor["kind"], row?: Story | StoryNote) => void;
  deleteItem: (kind: Editor["kind"], id: string) => void;
  setNotice: (message: string) => void;
  openChapter: (story: Story) => void;
  pickToken: (token: Token) => void;
  quickSave: boolean;
  setQuickSave: (value: boolean) => void;
  wordCard: (word: Word) => React.ReactNode;
};
export function ReaderScreen({
  readerSettings,
  data,
  story,
  desktop,
  busy,
  editor,
  selectedWord,
  readingText,
  phraseMode,
  onSelectWordPhrase,
  setPhraseToWord,
  setPhraseMode,
  phraseStart,
  setPhraseStart,
  sentenceMode,
  setSentenceMode,
  persist,
  onBack,
  openEditor,
  deleteItem,
  setNotice,
  openChapter,
  pickToken,
  quickSave,
  setQuickSave,
  wordCard,
}: Props) {
  const storyWords = useMemo(
    () =>
      data.words.filter(
        (w) => w.storyId === story.id || w.storyIds?.includes(story.id),
      ),
    [data.words, story.id],
  );
  const level = useTextLevel(story.text, data.words, useLanguage().levels);
  const estimate = level.result?.estimate ?? "";
  const {
    readerSize,
    setReaderSize,
    readerSpacing,
    setReaderSpacing,
    readerSettingsOpen,
    setReaderSettingsOpen,
  } = readerSettings;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        style={styles.back}
        onPress={() => onBack()}
      >
        <Text style={styles.textButtonLabel}>← Hikâyelerime dön</Text>
      </Pressable>
      <View style={[styles.reader, !desktop && { padding: 22 }]}>
        <View style={styles.readerTop}>
          <View style={styles.readerTags}>
            <View style={[styles.tag, { marginBottom: 0 }]}>
              <Text style={styles.tagText}>
                {story.level}
                {story.sample ? " · Örnek hikâye" : ""}
              </Text>
            </View>
            {story.read && <Text style={styles.readMark}>✓ Okundu</Text>}
          </View>
          <ActionMenu
            label="Hikâye menüsü"
            actions={[
              {
                label: "Kelime/ifade kaydet",
                hint: "Birkaç kelimeyi tek kart yap.",
                onPress: onSelectWordPhrase,
              },
              {
                label: quickSave
                  ? "⚡ Tek tıkla kaydet: Açık"
                  : "⚡ Tek tıkla kaydet",
                hint: "Dokunduğun kelime hemen eklenir.",
                active: quickSave,
                onPress: () => setQuickSave(!quickSave),
              },
              {
                label: phraseMode ? "Seçimi iptal et" : "İfade seç",
                hint: phraseMode ? undefined : "Birkaç kelimeye not ekle.",
                active: phraseMode,
                onPress: () => {
                  setPhraseToWord(false);
                  setPhraseMode(!phraseMode);
                  setPhraseStart(null);
                  setSentenceMode(false);
                },
              },
              {
                label: sentenceMode ? "Cümle seçimini iptal et" : "Cümleyi seç",
                hint: sentenceMode ? undefined : "Bütün cümleye not ekle.",
                active: sentenceMode,
                onPress: () => {
                  setSentenceMode(!sentenceMode);
                  setPhraseMode(false);
                  setPhraseStart(null);
                },
              },
              {
                label: story.read ? "✓ Okundu · Geri al" : "Okudum",
                divided: true,
                disabled: busy,
                onPress: () => {
                  void persist((current) => ({
                    ...current,
                    stories: current.stories.map((s) =>
                      s.id === story.id ? { ...s, read: !s.read } : s,
                    ),
                  }));
                },
              },
              {
                label: "Okuma görünümü",
                active: readerSettingsOpen,
                onPress: () => setReaderSettingsOpen((value) => !value),
              },
              ...(level.available && !level.boxOpen
                ? [
                    {
                      label: "Tahmini seviyeyi göster",
                      onPress: () => level.setBoxOpen(true),
                    },
                  ]
                : []),
              {
                label: "Düzenle",
                divided: true,
                onPress: () => openEditor("stories", story),
              },
              {
                label: "Sil",
                danger: true,
                onPress: () => deleteItem("stories", story.id),
              },
            ]}
          />
        </View>
        <Text style={styles.readerTitle}>{story.title}</Text>
        <Text style={styles.hint}>
          Bir kelimeye dokununca kartı açılır. Birkaç kelimeyi birlikte
          kaydetmek veya not eklemek için sağ üstteki menüyü kullan.
        </Text>
        {readerSettingsOpen && (
          <View style={styles.tip}>
            <Text style={styles.hint}>
              Yalnızca okuma metninin görünümünü değiştirir.
            </Text>
            <View style={styles.actions}>
              <Button
                secondary
                onPress={() => setReaderSize((size) => Math.max(18, size - 2))}
              >
                Yazı küçült
              </Button>
              <Text style={styles.meta}>{readerSize} px</Text>
              <Button
                secondary
                onPress={() => setReaderSize((size) => Math.min(30, size + 2))}
              >
                Yazı büyüt
              </Button>
              <Button
                secondary
                onPress={() =>
                  setReaderSpacing((value) => (value === 1.9 ? 2.2 : 1.9))
                }
              >
                {readerSpacing === 1.9
                  ? "Satır aralığını aç"
                  : "Satır aralığını daralt"}
              </Button>
              <Button
                secondary
                onPress={() => {
                  setReaderSize(22);
                  setReaderSpacing(1.9);
                }}
              >
                Varsayılana dön
              </Button>
            </View>
          </View>
        )}
        {level.available && level.boxOpen && (level.result || level.error) && (
          <View style={[styles.tip, styles.tipClosable]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tahmini seviye kutusunu kapat"
              style={styles.tipClose}
              onPress={() => {
                level.setBoxOpen(false);
                setNotice(
                  "Tahmini seviye gizlendi. Menüden yeniden açabilirsin.",
                );
              }}
            >
              <Text style={styles.tipCloseText}>×</Text>
            </Pressable>
            {level.error ? (
              <Text style={styles.hint}>{level.error}</Text>
            ) : estimate ? (
              <Text style={styles.tipText}>
                Tahmini seviye:{" "}
                <Text style={{ fontWeight: "700" }}>{estimate}</Text>
                {` · ${estimate} ve altındaki kelimelerin payı: %${level.result?.coverage[estimate]?.toLocaleString("tr-TR")}.`}
                {story.level && story.level !== estimate
                  ? ` Hikâyede kayıtlı seviye ${story.level}.`
                  : ""}
              </Text>
            ) : (
              <Text style={styles.hint}>
                Seviye tahmini için metin çok kısa.
              </Text>
            )}
            <View style={styles.actions}>
              {!!estimate && story.level !== estimate && (
                <Button
                  small
                  secondary
                  disabled={busy}
                  onPress={() => {
                    void persist((current) => ({
                      ...current,
                      stories: current.stories.map((s) =>
                        s.id === story.id ? { ...s, level: estimate } : s,
                      ),
                    }));
                  }}
                >
                  {`Hikâyenin seviyesini ${estimate} yap`}
                </Button>
              )}
              <Button
                small
                secondary={!level.highlight}
                onPress={() => level.setHighlight(!level.highlight)}
              >
                {level.highlight
                  ? "Zor kelimeleri gizle"
                  : "Zor kelimeleri göster"}
              </Button>
            </View>
            {level.highlight && (
              <>
                <View style={styles.actions}>
                  <Text style={styles.meta}>Seviyem:</Text>
                  {LEVELS.slice(0, 5).map((option) => (
                    <Button
                      key={option}
                      small
                      secondary={level.readerLevel !== option}
                      onPress={() => level.setReaderLevel(option)}
                    >
                      {option}
                    </Button>
                  ))}
                </View>
                <Text accessibilityLiveRegion="polite" style={styles.hint}>
                  {level.hardWords.size
                    ? `${level.readerLevel} üstünde olup defterinde bulunmayan ${level.hardWords.size} farklı kelimenin altı noktalı çizgiyle işaretli. Üzerine gelince seviyesi görünür; dokununca kaydedebilirsin.`
                    : `Bu metinde ${level.readerLevel} üstünde olup defterinde bulunmayan kelime yok.`}
                </Text>
              </>
            )}
          </View>
        )}
        {quickSave && !phraseMode && !sentenceMode && (
          <View style={styles.tip}>
            <Text accessibilityLiveRegion="polite" style={styles.tipText}>
              Bir kelimeye dokununca cümlesiyle birlikte hemen kartlarına
              eklenir. Zaten kayıtlı kelimeler düzenleme formunda açılır.
            </Text>
            <View style={styles.actions}>
              <Button small secondary onPress={() => setQuickSave(false)}>
                Tek tıkla kaydetmeyi kapat
              </Button>
            </View>
          </View>
        )}
        {phraseMode && (
          <View style={styles.tip}>
            <Text accessibilityLiveRegion="polite" style={styles.tipText}>
              {phraseStart
                ? `“${phraseStart.text}” seçildi. Şimdi ifadenin son kelimesine dokun.`
                : "İfadenin ilk ve son kelimesine dokun. Tek kelime için aynı kelimeye iki kez dokun."}
            </Text>
            <View style={styles.actions}>
              <Button
                small
                secondary
                onPress={() => {
                  setPhraseMode(false);
                  setPhraseStart(null);
                }}
              >
                Seçimi iptal et
              </Button>
            </View>
          </View>
        )}
        {sentenceMode && (
          <View style={styles.tip}>
            <Text accessibilityLiveRegion="polite" style={styles.tipText}>
              Not almak istediğin cümlenin içindeki herhangi bir kelimeye dokun.
            </Text>
            <View style={styles.actions}>
              <Button small secondary onPress={() => setSentenceMode(false)}>
                Cümle seçimini iptal et
              </Button>
            </View>
          </View>
        )}
        <StorySeriesPanel
          stories={data.stories}
          currentId={story.id}
          onOpen={openChapter}
        />
        {!!story.audioId && (
          <StoryAudio
            key={story.id}
            audioId={story.audioId}
            pauseForEditor={!!editor || !!selectedWord}
          />
        )}
        <ReadingText
          text={readingText}
          savedWords={storyWords}
          savedNotes={(data.storyNotes ?? []).filter(
            (note) => note.storyId === story.id,
          )}
          selectedStart={phraseStart?.start}
          onPick={pickToken}
          fontSize={readerSize}
          lineHeight={readerSpacing}
          hardWords={level.highlight ? level.hardWords : undefined}
        />
        <StorySeriesPanel
          compact
          stories={data.stories}
          currentId={story.id}
          onOpen={openChapter}
        />
      </View>
      <View style={styles.sectionHeading}>
        <Text style={styles.h2}>Bu hikâyeden kelimeler</Text>
        <Text style={styles.meta}>{storyWords.length} kayıt</Text>
      </View>
      <View style={styles.cards}>{storyWords.map(wordCard)}</View>
      {!storyWords.length && (
        <Blank
          title="Kelimelerin burada birikecek"
          description="Hikâyedeki bir kelimeye dokunup Türkçe anlamını ekle."
        />
      )}
      <View style={styles.sectionHeading}>
        <Text style={styles.h2}>Bu hikâyeden notlar</Text>
        <Text style={styles.meta}>
          {
            (data.storyNotes ?? []).filter((note) => note.storyId === story.id)
              .length
          }{" "}
          kayıt
        </Text>
      </View>
      {(data.storyNotes ?? [])
        .filter((note) => note.storyId === story.id)
        .map((note) => (
          <View key={note.id} style={[styles.card, { marginBottom: 16 }]}>
            <Text style={styles.meta}>{storyNoteLabels[note.category]}</Text>
            <Text style={[styles.h2, { marginTop: 8 }]}>{note.title}</Text>
            {!!note.tags?.length && (
              <Text style={styles.muted}>
                {note.tags.map((tag) => `#${tag}`).join("  ")}
              </Text>
            )}
            <View style={styles.quote}>
              <NoteSelection selection={note.selection} focus={note.focus} />
            </View>
            <Text selectable style={styles.grammarText}>
              {note.body}
            </Text>
            <View style={styles.actions}>
              <Button secondary onPress={() => openEditor("storyNotes", note)}>
                Düzenle
              </Button>
              <Button danger onPress={() => deleteItem("storyNotes", note.id)}>
                Sil
              </Button>
            </View>
          </View>
        ))}
      {!(data.storyNotes ?? []).some((note) => note.storyId === story.id) && (
        <Blank
          title="Hikâye notların burada birikecek"
          description="İfade veya cümle seçerek gramer, kelime kalıbı ve bağlaç notlarını bu hikâyeye kaydet."
        />
      )}
    </>
  );
}
