import { theme } from "./theme";
import React, { useMemo } from "react";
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
  hardWords,
}: {
  text: string;
  savedWords: Word[];
  savedNotes?: StoryNote[];
  selectedStart?: number;
  onPick: (token: Token) => void;
  fontSize?: number;
  lineHeight?: number;
  /** Lowercased words to mark as likely unknown, with their CEFR level. */
  hardWords?: Map<string, string>;
}) {
  const matches = useMemo(
    () => createWordFinder(savedWords).find(text),
    [savedWords, text],
  );
  const matchAt = (start: number, end: number) =>
    matches.find((match) => match.start < end && match.end > start);
  const noteRanges = savedNotes.flatMap((note) => {
    const start = text.indexOf(note.selection);
    return start < 0
      ? []
      : [{ start, end: start + note.selection.length, note }];
  });
  let offset = 0;
  return (
    <div
      lang="en"
      style={{
        fontFamily: "Georgia, serif",
        fontSize,
        lineHeight,
        color: theme.ink,
        marginTop: 25,
        minWidth: 0,
        whiteSpace: "normal",
        overflowWrap: "normal",
        wordBreak: "normal",
        hyphens: "none",
      }}
    >
      <style>{`.reading-saved-word[data-meaning]:hover::after,.reading-saved-word[data-meaning]:focus-visible::after{content:attr(data-meaning);position:absolute;z-index:10;left:50%;bottom:calc(100% + 8px);transform:translateX(-50%);padding:7px 11px;border-radius:8px;background:${theme.ink};color:${theme.onAccent};font:14px/1.35 system-ui,sans-serif;white-space:normal;width:max-content;max-width:min(300px,80vw);box-shadow:0 5px 18px #252B3540;pointer-events:none}`}</style>
      {text.split(/(\n\n+)/).map((part, index) => {
        const start = offset;
        offset += part.length;
        if (/^\n\n+$/.test(part))
          return <div key={index} style={{ height: "1em" }} />;
        // Keep words and adjacent punctuation together; wrap only at whitespace.
        let cursor = start;
        return part.split(/(\s+)/).map((chunk, chunkIndex) => {
          const chunkStart = cursor;
          cursor += chunk.length;
          if (/^\s+$/.test(chunk)) {
            // A saved phrase is marked as one piece, spaces included.
            const phrase = matchAt(chunkStart, cursor);
            return phrase ? (
              <span
                key={`${index}-${chunkIndex}`}
                style={{ background: theme.accentSoft }}
              >
                {" "}
              </span>
            ) : (
              " "
            );
          }
          return (
            <span
              key={`${index}-${chunkIndex}`}
              style={{ whiteSpace: "nowrap" }}
            >
              {tokenize(chunk).map((token, tokenIndex) => {
                const absolute = {
                  ...token,
                  start: token.start + chunkStart,
                  end: token.end + chunkStart,
                };
                const match = token.isWord
                  ? matchAt(absolute.start, absolute.end)
                  : undefined;
                const savedWord = match?.word;
                const phrase = !!match && match.roots.length > 1;
                const meaning = savedWord?.meaning.trim();
                // "called (call)": the card behind another form or a phrase.
                const name =
                  !savedWord ||
                  savedWord.word.trim().toLocaleLowerCase("en") ===
                    token.text.toLocaleLowerCase("en")
                    ? token.text
                    : `${token.text} (${savedWord.word.trim()})`;
                const hardLevel = savedWord
                  ? undefined
                  : hardWords?.get(token.text.toLocaleLowerCase("en"));
                const note = noteRanges.find(
                  (range) =>
                    absolute.start < range.end && absolute.end > range.start,
                )?.note;
                return token.isWord ? (
                  <span
                    key={tokenIndex}
                    role="button"
                    tabIndex={0}
                    className={savedWord ? "reading-saved-word" : undefined}
                    data-meaning={meaning || undefined}
                    title={
                      meaning ||
                      (note ? `${note.title}: ${note.body}` : undefined) ||
                      (hardLevel
                        ? `${hardLevel} seviyesinde kelime`
                        : undefined)
                    }
                    aria-label={
                      meaning
                        ? `${name}: ${meaning}`
                        : note
                          ? `${token.text}: ${note.title}`
                          : hardLevel
                            ? `${token.text}, ${hardLevel} seviyesinde kelime. Seç`
                            : `${token.text} kelimesini seç`
                    }
                    onClick={() => onPick(absolute)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onPick(absolute);
                      }
                    }}
                    style={{
                      cursor: "pointer",
                      position: "relative",
                      borderRadius: 3,
                      background:
                        selectedStart === absolute.start
                          ? theme.amber
                          : phrase
                            ? theme.accentSoft
                            : !savedWord && note
                              ? theme.highlight
                              : undefined,
                      ...(hardLevel
                        ? {
                            textDecorationLine: "underline",
                            textDecorationStyle: "dotted",
                            textDecorationColor: theme.danger,
                            textDecorationThickness: 2,
                            textUnderlineOffset: 4,
                          }
                        : {}),
                    }}
                  >
                    {rootPieces(token.text, absolute.start, match).map(
                      (piece, pieceIndex) =>
                        piece.root ? (
                          <span
                            key={pieceIndex}
                            className="reading-root"
                            style={{
                              color: theme.accent,
                              borderRadius: 3,
                              background:
                                phrase || selectedStart === absolute.start
                                  ? undefined
                                  : theme.accentSoft,
                            }}
                          >
                            {piece.text}
                          </span>
                        ) : (
                          piece.text
                        ),
                    )}
                  </span>
                ) : (
                  token.text
                );
              })}
            </span>
          );
        });
      })}
    </div>
  );
}
