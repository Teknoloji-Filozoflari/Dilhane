import * as Speech from "expo-speech";

// Pronunciation with the device's own English voice; nothing is sent online.
export const useSpeechAvailable = () => true;
export function speak(text: string, rate = 0.9) {
  const value = text.trim();
  if (!value) return;
  Speech.stop();
  Speech.speak(value, { language: "en-US", rate });
}
