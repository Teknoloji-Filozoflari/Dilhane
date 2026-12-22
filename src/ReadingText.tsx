import { theme } from "./theme";
import React, { useMemo } from "react";
import { Platform, Text } from "react-native";
import { tokenize, Token, Word, StoryNote } from "./model";
import { createWordFinder, rootPieces } from "./word-forms";
import { inFocus } from "./note-focus";
import { useLanguage } from "./notebook/language";
export function ReadingText({
  text,
  savedWords,
  savedNotes = [],
  selectedStart,
  onPick,
  fontSize = 22,
  lineHeight = 1.9,
  underline = false,
}: {
  text: string;
  savedWords: Word[];
  savedNotes?: StoryNote[];
  selectedStart?: number;
  onPick: (token: Token) => void;
  fontSize?: number;
  lineHeight?: number;
  // Highlighting needs the desktop app's level service; the experimental mobile
  // reader leaves it out.
  hardWords?: Map<string, string>;
  // Saved words get a line below them instead of a tinted background.
  underline?: boolean;
}) {
  const { code } = useLanguage();
  const matches = useMemo(
    () => createWordFinder(savedWords, code).find(text),
    [savedWords, text, code],
  );
  const noteRanges = savedNotes.flatMap((note) => {
    const start = text.indexOf(note.selection);
    return start < 0
      ? []
      : [{ start, end: start + note.selection.length, focus: note.focus }];
  });
  return (
    <Text
      android_hyphenationFrequency="none"
      textBreakStrategy="simple"
      style={{
        fontFamily: Platform.OS === "android" ? "serif" : "Georgia",
        fontSize,
        lineHeight: fontSize * lineHeight,
        color: theme.ink,
        marginTop: 25,
      }}
    >
      {tokenize(text).map((token, index) => {
        const match = matches.find(
          (item) => item.start < token.end && item.end > token.start,
        );
        const marked = noteRanges.filter(
          (range) =>
            range.focus?.length &&
            token.start < range.end &&
            token.end > range.start,
        );
        const focused = marked.some((range) =>
          inFocus(
            range.focus,
            token.start - range.start,
            token.end - range.start,
          ),
        );
        const ink = focused
          ? theme.noteFocus
          : marked.length
            ? theme.noteInk
            : undefined;
        const meaning = match?.word.meaning.trim();
        const pieces = rootPieces(token.text, token.start, match).map(
          (piece, pieceIndex) =>
            piece.root ? (
              <Text
                key={pieceIndex}
                style={{
                  color: focused ? ink : theme.accent,
                  backgroundColor:
                    underline || selectedStart === token.start
                      ? undefined
                      : theme.accentSoft,
                }}
              >
                {piece.text}
              </Text>
            ) : (
              piece.text
            ),
        );
        if (!token.isWord)
          return (
            <Text key={index} style={ink ? { color: ink } : undefined}>
              {pieces}
            </Text>
          );
        return (
          <Text
            key={index}
            accessibilityRole="button"
            accessibilityLabel={
              meaning
                ? `${token.text}: ${meaning}`
                : `${token.text} kelimesini seç`
            }
            onPress={() => onPick(token)}
            style={{
              ...(ink ? { color: ink } : {}),
              ...(underline && match
                ? {
                    textDecorationLine: "underline",
                    textDecorationColor: theme.accent,
                  }
                : {}),
              ...(focused ? { fontWeight: "700" } : {}),
              backgroundColor:
                selectedStart === token.start
                  ? theme.amber
                  : !match &&
                      !ink &&
                      noteRanges.some(
                        (range) =>
                          token.start < range.end && token.end > range.start,
                      )
                    ? theme.highlight
                    : undefined,
            }}
          >
            {pieces}
          </Text>
        );
      })}
    </Text>
  );
}
