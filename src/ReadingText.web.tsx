import { theme } from "./theme";
import React, { useMemo, useRef } from "react";
import { tokenize, Token, Word, StoryNote } from "./model";
import { createWordFinder, rootPieces } from "./word-forms";
import { inFocus } from "./note-focus";
import { useLanguage } from "./notebook/language";
import {
  WordTooltip,
  type TooltipContent,
  type TooltipHandle,
} from "./WordTooltip";

export function ReadingText({
  text,
  savedWords,
  savedNotes = [],
  selectedStart,
  onPick,
  fontSize = 22,
  lineHeight = 1.9,
  hardWords,
  underline = false,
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
  /** Saved words get a line below them instead of a tinted background. */
  underline?: boolean;
}) {
  const { code } = useLanguage();
  const matches = useMemo(
    () => createWordFinder(savedWords, code).find(text),
    [savedWords, text, code],
  );
  const matchAt = (start: number, end: number) =>
    matches.find((match) => match.start < end && match.end > start);
  const noteRanges = savedNotes.flatMap((note) => {
    const start = text.indexOf(note.selection);
    return start < 0
      ? []
      : [{ start, end: start + note.selection.length, note }];
  });
  const noteAt = (start: number, end: number) =>
    noteRanges.find((range) => start < range.end && end > range.start);
  // A note with a focus colours its text: the focus and the words around it.
  const noteInk = (start: number, end: number) => {
    const marked = noteRanges.filter(
      ({ note, ...range }) =>
        note.focus?.length && start < range.end && end > range.start,
    );
    if (!marked.length) return undefined;
    return marked.some((range) =>
      inFocus(range.note.focus, start - range.start, end - range.start),
    )
      ? theme.noteFocus
      : theme.noteInk;
  };
  const tooltip = useRef<TooltipHandle>(null);
  let offset = 0;
  return (
    <div
      lang={code}
      style={{
        position: "relative",
        zIndex: 2,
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
      <WordTooltip ref={tooltip} />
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
                style={underline ? undefined : { background: theme.accentSoft }}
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
                const note = noteAt(absolute.start, absolute.end)?.note;
                const ink = noteInk(absolute.start, absolute.end);
                const tip: TooltipContent = [];
                if (meaning)
                  tip.push({
                    title:
                      name === token.text ? undefined : savedWord?.word.trim(),
                    text: meaning,
                  });
                if (note) tip.push({ title: note.title, text: note.body });
                if (hardLevel)
                  tip.push({ text: `${hardLevel} seviyesinde kelime` });
                return token.isWord ? (
                  <span
                    key={tokenIndex}
                    role="button"
                    tabIndex={0}
                    onPointerEnter={(event) => {
                      // A tap opens the card; the balloon is for pointing.
                      if (event.pointerType !== "touch" && tip.length)
                        tooltip.current?.show(event.currentTarget, tip);
                    }}
                    onPointerLeave={() => tooltip.current?.hide()}
                    onFocus={(event) => {
                      if (
                        tip.length &&
                        event.currentTarget.matches(":focus-visible")
                      )
                        tooltip.current?.show(event.currentTarget, tip);
                    }}
                    onBlur={() => tooltip.current?.hide()}
                    aria-label={
                      meaning
                        ? `${name}: ${meaning}`
                        : note
                          ? `${token.text}: ${note.title}`
                          : hardLevel
                            ? `${token.text}, ${hardLevel} seviyesinde kelime. Seç`
                            : `${token.text} kelimesini seç`
                    }
                    onClick={() => {
                      tooltip.current?.hide();
                      onPick(absolute);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onPick(absolute);
                      }
                    }}
                    style={{
                      cursor: "pointer",
                      color: ink,
                      fontWeight: ink === theme.noteFocus ? 700 : undefined,
                      position: "relative",
                      borderRadius: 3,
                      background:
                        selectedStart === absolute.start
                          ? theme.amber
                          : phrase && !underline
                            ? theme.accentSoft
                            : !savedWord && note && !ink
                              ? theme.highlight
                              : undefined,
                      ...(underline && savedWord
                        ? {
                            textDecorationLine: "underline",
                            textDecorationColor: theme.accent,
                            textDecorationThickness: 2,
                            textUnderlineOffset: 5,
                          }
                        : {}),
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
                              color:
                                ink === theme.noteFocus ? ink : theme.accent,
                              borderRadius: 3,
                              background:
                                underline ||
                                phrase ||
                                selectedStart === absolute.start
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
                ) : ink ? (
                  <span key={tokenIndex} style={{ color: ink }}>
                    {token.text}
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
