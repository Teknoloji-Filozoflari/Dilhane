import * as Speech from "expo-speech";
import { speechParts } from "./speech-parts";

// Android refuses texts longer than 4000 characters.
const LONGEST = 3500;
// Pronunciation with the device's own voice; nothing is sent online.
export const useSpeechAvailable = (_locale = "en-US") => true;
let ended: (() => void) | undefined;
// Calls `onEnd` once: when the text is over or another one takes its place.
export function speak(
  text: string,
  rate = 0.9,
  locale = "en-US",
  onEnd?: () => void,
) {
  const parts = speechParts(text, LONGEST);
  if (!parts.length) return;
  ended?.();
  ended = onEnd;
  const done = () => {
    // A text that was replaced reports its end late.
    if (ended !== onEnd) return;
    ended = undefined;
    onEnd?.();
  };
  void Speech.stop();
  parts.forEach((part, index) =>
    Speech.speak(part, {
      language: locale,
      rate,
      ...(index === parts.length - 1 ? { onDone: done, onError: done } : {}),
    }),
  );
}
export function stopSpeaking() {
  ended = undefined;
  void Speech.stop();
}
