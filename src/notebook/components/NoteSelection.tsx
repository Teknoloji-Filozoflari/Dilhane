import { Pressable, StyleSheet, Text, View } from "react-native";
import { tokenize } from "../../model";
import {
  focusPieces,
  inFocus,
  toggleFocus,
  type TextRange,
} from "../../note-focus";
import { theme, rounded } from "../../theme";
import { styles } from "../styles";
import { Button } from "./ui";

// The picked text of a story note; its focus has a colour of its own.
export function NoteSelection({
  selection,
  focus = [],
}: {
  selection: string;
  focus?: TextRange[];
}) {
  return (
    <Text selectable style={[styles.quoteText, !!focus.length && s.sentence]}>
      “
      {focusPieces(selection, focus).map((piece, index) =>
        piece.focus ? (
          <Text key={index} style={s.focus}>
            {piece.text}
          </Text>
        ) : (
          piece.text
        ),
      )}
      ”
    </Text>
  );
}

// The same text in the note form: tapping its words sets the focus.
export function NoteFocusPicker({
  selection,
  focus,
  onChange,
}: {
  selection: string;
  focus: TextRange[];
  onChange: (focus: TextRange[]) => void;
}) {
  const tokens = tokenize(selection);
  return (
    <View style={styles.quote}>
      <View style={s.words}>
        {tokens.map((token, index) => {
          if (!token.isWord)
            // Spaces are drawn as gaps; other signs stay next to their word.
            return token.text.trim() ? (
              <Text
                key={index}
                style={[
                  s.word,
                  !!focus.length && s.sentence,
                  /\s$/.test(token.text) && s.gap,
                ]}
              >
                {token.text.trim()}
              </Text>
            ) : (
              <View key={index} style={s.gap} />
            );
          const on = inFocus(focus, token.start, token.end);
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={`${token.text}: notun konusu`}
              aria-pressed={on}
              onPress={() =>
                onChange(toggleFocus(selection, focus, token.start))
              }
              style={({ pressed }) => [
                s.button,
                on && s.buttonOn,
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text
                style={[s.word, !!focus.length && s.sentence, on && s.focus]}
              >
                {token.text}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>
        Not cümlenin yalnız bir kısmıyla ilgiliyse o kelimelere dokun; hikâyede
        ve notta ayrı renkte görünürler.
      </Text>
      {!!focus.length && (
        <View style={styles.actions}>
          <Button small secondary onPress={() => onChange([])}>
            İşareti kaldır
          </Button>
        </View>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  words: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  word: { color: theme.ink, fontSize: 17, lineHeight: 26 },
  gap: { width: undefined, minWidth: 5 },
  button: {
    minHeight: 34,
    justifyContent: "center",
    borderRadius: rounded(5),
    borderBottomWidth: 2,
    borderBottomColor: theme.line,
  },
  buttonOn: { borderBottomColor: theme.noteFocus },
  sentence: { color: theme.noteInk },
  focus: { color: theme.noteFocus, fontWeight: "700" },
});
