import { rounded } from "../../theme";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchWord } from "../../dictionary-client";
import { withArticle } from "../../german";
import type { Word } from "../../model";
import { mergeLookup, type WordLookup } from "../../word-enrichment";
import { WORD_TYPES, wordTypeKey } from "../../word-types";
import { formsTag } from "../../word-drills";
import { ArticleWord } from "../components/ArticleWord";
import { SpeakButton } from "../components/SpeakButton";
import { Button } from "../components/ui";
import type { WordTap } from "../hooks/useReaderSelection";
import { useLanguage } from "../language";
import { colors, serif, styles } from "../styles";
import { Icon } from "./Icon";

function describe(word: Word) {
  const type = WORD_TYPES.find(([key]) => key === wordTypeKey(word.type))?.[1];
  return [type?.toLocaleLowerCase("tr") ?? word.type, word.level]
    .filter(Boolean)
    .join(", ");
}

// What a tapped word means, below the text that is being read. The text stays
// usable: tapping another word shows that one instead.
export function WordSheet({
  tap,
  card,
  words,
  disabled,
  onAdd,
  onEdit,
  onNote,
  onClose,
  onHeight,
}: {
  tap: WordTap;
  // The saved card behind the word, if there is one.
  card?: Word;
  words: Word[];
  disabled: boolean;
  // `found` is what the dictionary says, or null without a meaning.
  onAdd: (found: WordLookup | null) => Promise<void>;
  onEdit: () => void;
  onNote: () => void;
  onClose: () => void;
  onHeight: (height: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const { code, dictionary } = useLanguage();
  const lookUp = !card && Platform.OS === "web" && dictionary;
  const [state, setState] = useState<"searching" | "done">(
    lookUp ? "searching" : "done",
  );
  const [found, setFound] = useState<Word | null>(null);
  const [adding, setAdding] = useState(false);
  const search = useRef<Promise<WordLookup | null> | null>(null);
  // Only the first reading of these counts; the panel is new for each word.
  const [asked] = useState({ tap, words, lookUp });
  useEffect(() => {
    if (!asked.lookUp) return;
    const controller = new AbortController();
    const { text, sentence } = asked.tap;
    const blank: Word = {
      id: "",
      word: text,
      meaning: "",
      type: "",
      synonyms: "",
      antonyms: "",
      example: sentence,
      translation: "",
      storyId: "",
      level: "",
    };
    search.current = fetchWord(text, "", sentence, controller.signal, code)
      .then((result) => (result.meaning.trim() ? result : null))
      .catch(() => null);
    void search.current.then((result) => {
      if (controller.signal.aborted) return;
      setFound(result && mergeLookup(blank, result, code, asked.words));
      setState("done");
    });
    return () => controller.abort();
  }, [asked, code]);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [onClose]);
  const shown = card ?? found;
  const title = shown ? withArticle(shown) : tap.text;
  const details = shown ? describe(shown) : "";
  const forms = shown ? formsTag(shown, code) : "";
  return (
    <View
      role="dialog"
      aria-label={`Kelime: ${tap.text}`}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      style={[s.panel, { paddingBottom: 16 + insets.bottom }]}
    >
      <View style={s.head}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={s.word}>
            <ArticleWord name={title} article={shown?.noun?.article} />
          </Text>
          {!!details && <Text style={s.detail}>{details}</Text>}
          {!!forms && <Text style={s.detail}>{forms}</Text>}
        </View>
        <SpeakButton text={title} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kelime panelini kapat"
          onPress={onClose}
          style={styles.closeButton}
        >
          <Icon name="close" size={22} color={colors.muted} />
        </Pressable>
      </View>
      <Text accessibilityLiveRegion="polite" style={s.meaning}>
        {shown
          ? shown.meaning || "Türkçe anlam bekliyor"
          : state === "searching"
            ? "Sözlükte aranıyor…"
            : lookUp
              ? "Sözlükte karşılığı bulunamadı. Anlamını kendin yazabilirsin."
              : "Bu kelime kartlarında yok."}
      </Text>
      <Text numberOfLines={3} style={s.sentence}>
        {tap.sentence}
      </Text>
      <View style={s.actions}>
        {card ? (
          <Button onPress={onEdit}>Kartı düzenle</Button>
        ) : (
          <Button
            disabled={disabled || adding}
            onPress={() => {
              setAdding(true);
              void (search.current ?? Promise.resolve(null))
                .then(onAdd)
                .finally(() => setAdding(false));
            }}
          >
            {adding ? "Ekleniyor…" : "Kelimelerime ekle"}
          </Button>
        )}
        <Button secondary onPress={onNote}>
          Not al
        </Button>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  panel: {
    position: "absolute",
    bottom: 0,
    alignSelf: "center",
    width: "100%",
    maxWidth: 640,
    paddingTop: 16,
    paddingHorizontal: 20,
    gap: 8,
    backgroundColor: colors.surface,
    borderTopLeftRadius: rounded(24),
    borderTopRightRadius: rounded(24),
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.line,
    boxShadow: "0 -8px 24px #2B181424",
  },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  word: {
    fontFamily: serif,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "600",
    color: colors.ink,
  },
  detail: { fontSize: 14, lineHeight: 20, color: colors.muted },
  meaning: { fontSize: 17, lineHeight: 25, color: colors.ink },
  sentence: {
    fontFamily: serif,
    fontSize: 15,
    lineHeight: 23,
    color: colors.muted,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 6 },
});
