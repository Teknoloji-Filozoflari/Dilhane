import { useState } from "react";
import type { LanguageCode } from "../../languages";
import { sentenceAt, type Story, type Token, type Word } from "../../model";
import { normalizeWord } from "../../word-enrichment";
import { createWordFinder } from "../../word-forms";
import type { Editor } from "../types";

// Word, phrase and sentence picking in the story reader.
export function useReaderSelection({
  story,
  readingText,
  words,
  language,
  openEditor,
  quickSaveWord,
  setNotice,
  setStoryId,
  scrollToTop,
}: {
  story: Story | undefined;
  readingText: string;
  words: Word[];
  language: LanguageCode;
  openEditor: (
    kind: Editor["kind"],
    row?: Word,
    preset?: Record<string, string>,
  ) => void;
  quickSaveWord: (preset: Record<string, string>) => Promise<boolean>;
  setNotice: (message: string) => void;
  setStoryId: (id: string) => void;
  scrollToTop: () => void;
}) {
  const [phraseMode, setPhraseMode] = useState(false);
  const [quickSave, setQuickSave] = useState(false);
  const [phraseToWord, setPhraseToWord] = useState(false);
  const [phraseStart, setPhraseStart] = useState<Token | null>(null);
  const [sentenceMode, setSentenceMode] = useState(false);
  const inStory = (word: Word) =>
    word.storyId === story?.id || !!word.storyIds?.includes(story?.id ?? "");
  // `card` is the saved word behind a tapped form ("called" → "call").
  function openStoryWord(
    selection: string,
    start: number,
    end: number,
    card?: Word,
  ) {
    if (!story) return;
    if (selection.length > 500) {
      setNotice("Daha kısa bir ifade seç; en fazla 500 karakter.");
      return;
    }
    const candidates = words.filter(
      (word) => normalizeWord(word.word) === normalizeWord(selection),
    );
    const existing = card ?? candidates.find(inStory) ?? candidates[0];
    const sentence = sentenceAt(readingText, start, end);
    if (quickSave && !existing) {
      void quickSaveWord({
        word: selection,
        level: "",
        storyId: story.id,
        example: sentence,
        type: /\s/.test(selection) ? "phrase" : "",
        sourceStoryId: story.id,
        sourceSentence: sentence,
        sourceSelection: selection,
      });
      return;
    }
    openEditor("words", existing, {
      ...(!existing
        ? {
            word: selection,
            level: "",
            storyId: story.id,
            example: sentence,
            type: /\s/.test(selection) ? "phrase" : "",
          }
        : {}),
      sourceStoryId: story.id,
      sourceSentence: sentence,
      sourceSelection: selection,
    });
  }
  function pickToken(token: Token) {
    if (!story) return;
    let start = token.start,
      end = token.end;
    if (sentenceMode) {
      setSentenceMode(false);
      const selection = sentenceAt(readingText, start, end);
      if (selection.length > 5000) {
        setNotice("Daha kısa bir cümle seç.");
        return;
      }
      openEditor("storyNotes", undefined, {
        storyId: story.id,
        selection,
        title: selection.slice(0, 80),
      });
      return;
    }
    if (phraseMode) {
      if (!phraseStart) {
        setPhraseStart(token);
        return;
      }
      start = Math.min(phraseStart.start, token.start);
      end = Math.max(phraseStart.end, token.end);
      setPhraseStart(null);
      setPhraseMode(false);
      const selection = readingText.slice(start, end).trim();
      if (phraseToWord) {
        openStoryWord(selection, start, end);
        return;
      }
      if (selection.length > 5000) {
        setNotice("Daha kısa bir ifade seç.");
        return;
      }
      openEditor("storyNotes", undefined, {
        storyId: story.id,
        selection,
        title: selection.slice(0, 80),
      });
      return;
    }
    const word = readingText.slice(start, end);
    if (word.length > 500) {
      setNotice("Daha kısa bir ifade seç; en fazla 500 karakter.");
      return;
    }
    // The marks in the text come from this story's cards, so a tap opens the
    // card that is marked: the phrase, or the word this is a form of.
    const marked = createWordFinder(words.filter(inStory), language)
      .find(readingText)
      .find((match) => match.start < end && match.end > start);
    if (marked)
      openStoryWord(
        readingText.slice(marked.start, marked.end),
        marked.start,
        marked.end,
        marked.word,
      );
    else
      openStoryWord(
        word,
        start,
        end,
        createWordFinder(words, language).card(word),
      );
  }
  function openChapter(row: Story) {
    setStoryId(row.id);
    setPhraseMode(false);
    setPhraseStart(null);
    setSentenceMode(false);
    scrollToTop();
  }
  return {
    phraseMode,
    setPhraseMode,
    quickSave,
    setQuickSave,
    phraseToWord,
    setPhraseToWord,
    phraseStart,
    setPhraseStart,
    sentenceMode,
    setSentenceMode,
    pickToken,
    openChapter,
  };
}
