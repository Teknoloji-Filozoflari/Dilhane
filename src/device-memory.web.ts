// Small things that belong to this device rather than to the notebook, such as
// the language or the story that was open last.
export async function recall(key: string): Promise<string | null> {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
