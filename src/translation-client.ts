import { Platform } from "react-native";
import type { LanguageCode } from "./languages";

export type TranslationStatus = {
  supported: boolean;
  ready: boolean;
  installing: boolean;
  step: number;
  steps: string[];
  error: string;
};

async function call(
  method: "GET" | "POST",
  path: string,
  language: LanguageCode,
) {
  let response: Response;
  try {
    response = await fetch(`/api/translation/${path}?language=${language}`, {
      method,
      cache: "no-store",
    });
  } catch {
    throw new Error("Yerel uygulama sunucusuna ulaşılamadı.");
  }
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new Error("Çeviri kurulumu yalnız masaüstü uygulamasında çalışır.");
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error ?? "Çeviri kurulumu başlamadı.");
  return result as TranslationStatus;
}

export const translationSetupAvailable = Platform.OS === "web";
export const translationStatus = (language: LanguageCode) =>
  call("GET", "status", language);
export const startTranslationInstall = (language: LanguageCode) =>
  call("POST", "install", language);
