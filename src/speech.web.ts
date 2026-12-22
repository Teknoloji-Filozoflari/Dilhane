import { useSyncExternalStore } from "react";
import { inMobileApp, tellMobileApp } from "./shell.web";
import { speechParts } from "./speech-parts";

// Chrome falls silent after about 15 seconds of one utterance.
const LONGEST = 200;

// Pronunciation with the browser's built-in voices (Web Speech API). They are
// installed with the operating system; no text leaves the device unless the
// browser itself uses an online voice.
const supported = () =>
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  typeof SpeechSynthesisUtterance !== "undefined";
const localeOf = (voice: SpeechSynthesisVoice) =>
  voice.lang.replace("_", "-").toLowerCase();
// espeak-ng lists every voice again for each of its effects ("English+whisper").
const plain = (voice: SpeechSynthesisVoice) => !voice.name.includes("+");
// Kept until the list changes: Linux can report thousands of voices.
const found = new Map<string, SpeechSynthesisVoice | undefined>();
function voiceFor(locale: string) {
  if (!found.has(locale)) found.set(locale, pickVoice(locale.toLowerCase()));
  return found.get(locale);
}
function pickVoice(locale: string) {
  const language = locale.split("-")[0];
  const voices = window.speechSynthesis
    .getVoices()
    .filter((voice) => localeOf(voice).split("-")[0] === language);
  const local = voices.filter((voice) => voice.localService);
  return (
    local.find((voice) => localeOf(voice) === locale && plain(voice)) ??
    local.find(plain) ??
    local[0] ??
    voices[0]
  );
}
// The API exists even where the computer has no voice and every request fails,
// so only a real voice of that language counts.
// The Android app's web view has no voices; the app around it speaks instead.
export const speechAvailable = (locale = "en-US") =>
  inMobileApp() || (supported() && !!voiceFor(locale));
// Browsers load the voice list late and report it with an event.
function subscribe(onChange: () => void) {
  if (!supported()) return () => {};
  const { speechSynthesis } = window;
  const refresh = () => {
    found.clear();
    onChange();
  };
  speechSynthesis.addEventListener("voiceschanged", refresh);
  return () => speechSynthesis.removeEventListener("voiceschanged", refresh);
}
export const useSpeechAvailable = (locale = "en-US") =>
  useSyncExternalStore(
    subscribe,
    () => speechAvailable(locale),
    () => false,
  );

let ended: (() => void) | undefined;
// Calls `onEnd` once: when the text is over or another one takes its place.
export function speak(
  text: string,
  rate = 0.9,
  locale = "en-US",
  onEnd?: () => void,
) {
  const value = text.trim();
  if (!value || !speechAvailable(locale)) return;
  ended?.();
  ended = onEnd;
  const done = () => {
    // A text that was replaced reports its end late.
    if (ended !== onEnd) return;
    ended = undefined;
    onEnd?.();
  };
  if (inMobileApp()) {
    window.englishDeskSpoken = done;
    tellMobileApp({ type: "speak", text: value, rate, language: locale });
    return;
  }
  const voice = voiceFor(locale);
  const parts = speechParts(value, LONGEST);
  window.speechSynthesis.cancel();
  parts.forEach((part, index) => {
    const utterance = new SpeechSynthesisUtterance(part);
    utterance.lang = locale;
    utterance.rate = rate;
    if (voice) utterance.voice = voice;
    if (index === parts.length - 1) {
      utterance.onend = done;
      utterance.onerror = done;
    }
    window.speechSynthesis.speak(utterance);
  });
}
export function stopSpeaking() {
  ended = undefined;
  if (inMobileApp()) tellMobileApp({ type: "stop" });
  else if (supported()) window.speechSynthesis.cancel();
}
