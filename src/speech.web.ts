import { useSyncExternalStore } from "react";
import { inMobileApp, tellMobileApp } from "./shell.web";

// Pronunciation with the browser's built-in English voice (Web Speech API).
// Voices are installed with the operating system; no text leaves the device
// unless the browser itself uses an online voice.
const supported = () =>
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  typeof SpeechSynthesisUtterance !== "undefined";
const english = (voice: SpeechSynthesisVoice) => /^en\b|^en_/i.test(voice.lang);
const american = (voice: SpeechSynthesisVoice) =>
  /^en[-_]us$/i.test(voice.lang);
// espeak-ng lists every voice again for each of its effects ("English+whisper").
const plain = (voice: SpeechSynthesisVoice) => !voice.name.includes("+");
let found: SpeechSynthesisVoice | undefined;
function englishVoice() {
  // Kept until the list changes: Linux can report thousands of voices.
  return (found ??= pickVoice());
}
function pickVoice() {
  const voices = window.speechSynthesis.getVoices().filter(english);
  const local = voices.filter((voice) => voice.localService);
  return (
    local.find((voice) => american(voice) && plain(voice)) ??
    local.find(plain) ??
    local[0] ??
    voices[0]
  );
}
// The API exists even where the computer has no voice and every request fails,
// so only a real English voice counts.
// The Android app's web view has no voices; the app around it speaks instead.
export const speechAvailable = () =>
  inMobileApp() || (supported() && !!englishVoice());
// Browsers load the voice list late and report it with an event.
function subscribe(onChange: () => void) {
  if (!supported()) return () => {};
  const { speechSynthesis } = window;
  const refresh = () => {
    found = undefined;
    onChange();
  };
  speechSynthesis.addEventListener("voiceschanged", refresh);
  return () => speechSynthesis.removeEventListener("voiceschanged", refresh);
}
export const useSpeechAvailable = () =>
  useSyncExternalStore(subscribe, speechAvailable, () => false);

export function speak(text: string, rate = 0.9) {
  const value = text.trim();
  if (!value || !speechAvailable()) return;
  if (inMobileApp()) {
    tellMobileApp({ type: "speak", text: value, rate });
    return;
  }
  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = "en-US";
  utterance.rate = rate;
  const voice = englishVoice();
  if (voice) utterance.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
