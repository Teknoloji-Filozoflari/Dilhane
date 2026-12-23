import { useEffect, useRef } from "react";

// The page can run inside the desktop app or the Android app. Both show the
// same web app, from this computer or from the person's own server, and add the
// few things a page cannot do: choosing the server, speaking on Android, saving
// a generated file there and answering the phone's back button.
type MobileMessage =
  | { type: "ready" }
  | { type: "connection" }
  | { type: "speak"; text: string; rate: number; language: string }
  | { type: "stop" }
  | { type: "file"; name: string; mime: string; base64: string };
declare global {
  interface Window {
    englishDeskDesktop?: { openConnection: () => void };
    ReactNativeWebView?: { postMessage: (message: string) => void };
    englishDeskBack?: () => boolean;
    // Called by the app when it has finished speaking.
    englishDeskSpoken?: () => void;
  }
}

export const inMobileApp = () =>
  typeof window !== "undefined" && !!window.ReactNativeWebView;
export const tellMobileApp = (message: MobileMessage) =>
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));

// Opens the choice between this device and a server; a plain browser tab has
// its address bar for that.
export function connection(): (() => void) | null {
  if (inMobileApp()) return () => tellMobileApp({ type: "connection" });
  const desktop = window.englishDeskDesktop;
  return desktop ? () => desktop.openConnection() : null;
}
export function storageText(): string {
  const { hostname } = window.location;
  return ["127.0.0.1", "localhost", "[::1]"].includes(hostname)
    ? "Kayıtlar bu bilgisayarda tutulur."
    : `Kayıtlar sunucuda tutulur: ${hostname}`;
}

// The policy is about the Android app; its own menu has the link.
export const privacyPolicy: (() => void) | null = null;

export async function saveFile(blob: Blob, name: string): Promise<void> {
  if (inMobileApp()) {
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(Error("Dosya hazırlanamadı."));
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.readAsDataURL(blob);
    });
    tellMobileApp({
      type: "file",
      name,
      mime: blob.type.split(";")[0] || "application/octet-stream",
      base64,
    });
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// `onBack` returns whether it had somewhere to go back to. An open dialog is
// closed first, the same way the Escape key closes it.
export function useShell(onBack: () => boolean): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    if (!inMobileApp()) return;
    window.englishDeskBack = () => {
      if (document.querySelector('[aria-modal="true"]')) {
        for (const type of ["keydown", "keyup"])
          document.dispatchEvent(
            new KeyboardEvent(type, { key: "Escape", bubbles: true }),
          );
        return true;
      }
      return latest.current();
    };
    tellMobileApp({ type: "ready" });
    return () => {
      delete window.englishDeskBack;
    };
  }, []);
}
