import { useEffect, useMemo, useState } from "react";
import type { Word } from "../../model";
import {
  aboveLevel,
  fetchTextLevel,
  textLevelAvailable,
  type TextLevel,
} from "../../text-level-client";

const STORAGE_KEY = "english-desk-reader-level";
function storedLevel() {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) || "B1";
  } catch {
    return "B1";
  }
}

export function useTextLevel(text: string, words: Word[]) {
  const [result, setResult] = useState<TextLevel | null>(null);
  const [error, setError] = useState("");
  const [highlight, setHighlight] = useState(false);
  const [readerLevel, setReaderLevelState] = useState(storedLevel);
  useEffect(() => {
    if (!textLevelAvailable || !text.trim()) return;
    const controller = new AbortController();
    setResult(null);
    setError("");
    fetchTextLevel(text, controller.signal).then(setResult, (failure) => {
      if (!controller.signal.aborted)
        setError(failure instanceof Error ? failure.message : String(failure));
    });
    return () => controller.abort();
  }, [text]);
  const known = useMemo(
    () =>
      new Set(words.map((word) => word.word.trim().toLocaleLowerCase("en"))),
    [words],
  );
  const hardWords = useMemo(() => {
    const map = new Map<string, string>();
    if (!result) return map;
    for (const [word, level] of Object.entries(result.words))
      if (aboveLevel(level, readerLevel) && !known.has(word))
        map.set(word, level);
    return map;
  }, [result, readerLevel, known]);
  function setReaderLevel(level: string) {
    setReaderLevelState(level);
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, level);
    } catch {
      /* The choice still applies for this session. */
    }
  }
  return {
    available: textLevelAvailable,
    result,
    error,
    highlight,
    setHighlight,
    readerLevel,
    setReaderLevel,
    hardWords,
  };
}
