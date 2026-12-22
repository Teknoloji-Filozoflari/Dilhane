import { isLanguage, type LanguageCode } from "./languages";

// The language that was open last is remembered on this device only: a phone
// can stay on one language while the computer shows another.
const KEY = "dilhane-language";
export async function loadActiveLanguage(): Promise<LanguageCode | null> {
  try {
    const value = localStorage.getItem(KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}
export function saveActiveLanguage(code: LanguageCode): void {
  try {
    localStorage.setItem(KEY, code);
  } catch {}
}
