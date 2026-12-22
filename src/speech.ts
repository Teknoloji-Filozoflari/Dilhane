import * as Speech from "expo-speech";

// Pronunciation with the device's own voice; nothing is sent online.
export const useSpeechAvailable = (_locale = "en-US") => true;
export function speak(text: string, rate = 0.9, locale = "en-US") {
  const value = text.trim();
  if (!value) return;
  Speech.stop();
  Speech.speak(value, { language: locale, rate });
}
