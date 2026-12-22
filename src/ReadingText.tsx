import { theme } from "./theme";
import React, { useMemo } from "react";
import { Platform, Text } from "react-native";
import { tokenize, Token, Word, StoryNote } from "./model";
import { createWordFinder, rootPieces } from "./word-forms";
export function ReadingText({
  text,
  savedWords,
  savedNotes = [],
  selectedStart,
  onPick,
  fontSize = 22,
  lineHeight = 1.9,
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
}) {
  const matches = useMemo(
    () => createWordFinder(savedWords).find(text),
    [savedWords, text],
  );
  const noteRanges = savedNotes.flatMap((note) => {
    const start = text.indexOf(note.selection);
    return start < 0 ? [] : [{ start, end: start + note.selection.length }];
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
        const meaning = match?.word.meaning.trim();
        const pieces = rootPieces(token.text, token.start, match).map(
          (piece, pieceIndex) =>
            piece.root ? (
              <Text
                key={pieceIndex}
                style={{
                  color: theme.accent,
                  backgroundColor:
                    selectedStart === token.start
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
        if (!token.isWord) return <Text key={index}>{pieces}</Text>;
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
              backgroundColor:
                selectedStart === token.start
                  ? theme.amber
                  : !match &&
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
