import AsyncStorage from "@react-native-async-storage/async-storage";
import { isLanguage, type LanguageCode } from "./languages";

// The language that was open last is remembered on this device only: a phone
// can stay on one language while the computer shows another.
const KEY = "dilhane-language";
export async function loadActiveLanguage(): Promise<LanguageCode | null> {
  const value = await AsyncStorage.getItem(KEY).catch(() => null);
  return isLanguage(value) ? value : null;
}
export function saveActiveLanguage(code: LanguageCode): void {
  void AsyncStorage.setItem(KEY, code).catch(() => {});
}
