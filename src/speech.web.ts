// Pronunciation with the browser's built-in English voice (Web Speech API).
// Voices are installed with the operating system; no text leaves the device
// unless the browser itself uses an online voice.
export const speechAvailable = () =>
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  typeof SpeechSynthesisUtterance !== "undefined";
function englishVoice() {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang === "en-US" && voice.localService) ??
    voices.find(
      (voice) => voice.lang?.startsWith("en") && voice.localService,
    ) ??
    voices.find((voice) => voice.lang?.startsWith("en"))
  );
}
export function speak(text: string, rate = 0.9) {
  const value = text.trim();
  if (!value || !speechAvailable()) return;
  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = "en-US";
  utterance.rate = rate;
  const voice = englishVoice();
  if (voice) utterance.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
