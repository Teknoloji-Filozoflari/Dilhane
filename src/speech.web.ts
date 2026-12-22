import { useSyncExternalStore } from "react";
import { inMobileApp, tellMobileApp } from "./shell.web";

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

export function speak(text: string, rate = 0.9, locale = "en-US") {
  const value = text.trim();
  if (!value || !speechAvailable(locale)) return;
  if (inMobileApp()) {
    tellMobileApp({ type: "speak", text: value, rate, language: locale });
    return;
  }
  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = locale;
  utterance.rate = rate;
  const voice = voiceFor(locale);
  if (voice) utterance.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
