import { useEffect, useMemo, useState } from "react";
import type { Word } from "../../model";
import {
  aboveLevel,
  fetchTextLevel,
  textLevelAvailable,
  type TextLevel,
} from "../../text-level-client";
import { createWordFinder } from "../../word-forms";

const LEVEL_KEY = "english-desk-reader-level";
const BOX_KEY = "english-desk-level-box";
function stored(key: string, fallback: string) {
  try {
    return globalThis.localStorage?.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, value: string) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    /* The choice still applies for this session. */
  }
}

export function useTextLevel(
  text: string,
  words: Word[],
  // The estimate knows English word lists only.
  supported: boolean,
) {
  const available = textLevelAvailable && supported;
  const [result, setResult] = useState<TextLevel | null>(null);
  const [error, setError] = useState("");
  const [highlight, setHighlight] = useState(false);
  const [readerLevel, setReaderLevelState] = useState(() =>
    stored(LEVEL_KEY, "B1"),
  );
  // Closing the estimate hides it in every story until it is asked for again.
  const [boxOpen, setBoxOpenState] = useState(
    () => stored(BOX_KEY, "open") !== "closed",
  );
  useEffect(() => {
    if (!available || !text.trim()) return;
    const controller = new AbortController();
    setResult(null);
    setError("");
    fetchTextLevel(text, controller.signal).then(setResult, (failure) => {
      if (!controller.signal.aborted)
        setError(failure instanceof Error ? failure.message : String(failure));
    });
    return () => controller.abort();
  }, [text, available]);
  const finder = useMemo(() => createWordFinder(words), [words]);
  const hardWords = useMemo(() => {
    const map = new Map<string, string>();
    if (!result) return map;
    for (const [word, level] of Object.entries(result.words))
      if (aboveLevel(level, readerLevel) && !finder.card(word))
        map.set(word, level);
    return map;
  }, [result, readerLevel, finder]);
  function setReaderLevel(level: string) {
    setReaderLevelState(level);
    store(LEVEL_KEY, level);
  }
  function setBoxOpen(open: boolean) {
    setBoxOpenState(open);
    store(BOX_KEY, open ? "open" : "closed");
  }
  return {
    available,
    result,
    error,
    highlight,
    setHighlight,
    readerLevel,
    setReaderLevel,
    hardWords,
    boxOpen,
    setBoxOpen,
  };
}
