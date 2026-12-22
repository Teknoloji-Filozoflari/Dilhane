import AsyncStorage from "@react-native-async-storage/async-storage";

// Small things that belong to this device rather than to the notebook, such as
// the language or the story that was open last.
export const recall = (key: string): Promise<string | null> =>
  AsyncStorage.getItem(key).catch(() => null);
export function remember(key: string, value: string): void {
  void AsyncStorage.setItem(key, value).catch(() => {});
}
