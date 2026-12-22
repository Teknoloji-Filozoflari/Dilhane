// What the web app inside the Android app may ask of it (sent by
// shell.web.ts). The page comes from the person's server, so everything is
// checked before it is used.
export type PageMessage =
  | { type: "ready" }
  | { type: "connection" }
  | { type: "back"; handled: boolean }
  | { type: "speak"; text: string; rate: number; language: string }
  | { type: "stop" }
  | { type: "file"; name: string; mime: string; base64: string };

// A whole story; no story text can be longer.
const MAX_SPOKEN = 500_000;

export function parsePageMessage(text: string): PageMessage | null {
  let value: Record<string, unknown>;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  switch (value?.type) {
    case "ready":
    case "connection":
    case "stop":
      return { type: value.type };
    case "back":
      return { type: "back", handled: value.handled === true };
    case "speak":
      if (typeof value.text !== "string" || !value.text.trim()) return null;
      return {
        type: "speak",
        text: value.text.slice(0, MAX_SPOKEN),
        rate:
          typeof value.rate === "number" && value.rate >= 0.1 && value.rate <= 2
            ? value.rate
            : 0.9,
        // Servers from before other languages say nothing: English.
        language:
          typeof value.language === "string" &&
          /^[a-z]{2}-[A-Z]{2}$/.test(value.language)
            ? value.language
            : "en-US",
      };
    case "file": {
      if (typeof value.name !== "string" || typeof value.base64 !== "string")
        return null;
      // A plain file name: no folders, no hidden files.
      const name = value.name
        .replace(/[^\p{L}\p{N}._ -]/gu, "_")
        .replace(/^\.+/, "")
        .slice(-100);
      if (!name || !/^[A-Za-z0-9+/]*={0,2}$/.test(value.base64)) return null;
      return {
        type: "file",
        name,
        mime:
          typeof value.mime === "string" &&
          /^[\w.+-]+\/[\w.+-]+$/.test(value.mime)
            ? value.mime
            : "application/octet-stream",
        base64: value.base64,
      };
    }
    default:
      return null;
  }
}
