import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";

const sleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));
// Raised instead of a network call while offline mode is on. It is expected,
// so lookups carry on with local data and do not warn about it.
const offlineError = () =>
  Object.assign(new Error("Çevrimdışı mod açık."), { code: "OFFLINE" });
export const isOffline = (error) => error?.code === "OFFLINE";
export function failureMessage(error, name) {
  if (error?.status === 429)
    return `${name} istek sınırına ulaştı; daha sonra yeniden dene.`;
  if (error?.status >= 500) return `${name} şu an yanıt veremiyor.`;
  if (error?.name === "TimeoutError" || error?.name === "AbortError")
    return `${name} zaman aşımına uğradı.`;
  if (error instanceof SyntaxError) return `${name} geçersiz veri gönderdi.`;
  return `${name} bağlantısı kurulamadı.`;
}

// Requests to the online dictionaries with an answer cache on disk. Nothing is
// asked twice within the lifetime, and never while `allowNetwork` says no.
export function createDictionaryFetch({ fetcher, directory, allowNetwork }) {
  const cooldowns = new Map();
  async function cached(
    key,
    loader,
    lifetime = 30 * 86400000,
    onStale = () => {},
    missingLifetime = lifetime,
  ) {
    const file = join(
      directory,
      createHash("sha256").update(key).digest("hex") + ".json",
    );
    let saved;
    try {
      saved = JSON.parse(await readFile(file, "utf8"));
      if (
        Date.now() <
        (saved.expires ??
          saved.time +
            (Array.isArray(saved.value) && !saved.value.length
              ? missingLifetime
              : lifetime))
      )
        return saved.value;
    } catch {
      /* Cache is disposable. */
    }
    if (!allowNetwork()) {
      // An old answer beats none while offline.
      if (saved && "value" in saved) return saved.value;
      throw offlineError();
    }
    let value;
    try {
      value = await loader();
    } catch (error) {
      if (saved && "value" in saved) {
        onStale(error);
        return saved.value;
      }
      throw error;
    }
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await mkdir(directory, { recursive: true });
      await writeFile(
        temporary,
        JSON.stringify({
          time: Date.now(),
          expires:
            Date.now() +
            (Array.isArray(value) && !value.length
              ? missingLifetime
              : lifetime),
          value,
        }),
      );
      await rename(temporary, file);
    } catch {
      await unlink(temporary).catch(
        () => {},
      ); /* A cache write must not discard a good lookup. */
    }
    return value;
  }
  async function json(url, allowMissing = false, allowRetry = true) {
    if (!allowNetwork()) throw offlineError();
    const host = new URL(url).host;
    if ((cooldowns.get(host) ?? 0) > Date.now()) {
      const error = new Error("Servis geçici olarak beklemede.");
      error.status = 429;
      throw error;
    }
    for (let attempt = 0; attempt < (allowRetry ? 2 : 1); attempt++) {
      try {
        const response = await fetcher(url, {
          signal: AbortSignal.timeout(6000),
          headers: {
            Accept: "application/json",
            "User-Agent": "EnglishDesk/0.1 (personal language study)",
          },
        });
        if (allowMissing && response.status === 404) return [];
        if (!response.ok) {
          const error = new Error(`HTTP ${response.status}`);
          error.status = response.status;
          if (response.status === 429) {
            const seconds = Number(response.headers?.get?.("retry-after"));
            cooldowns.set(
              host,
              Date.now() +
                (Number.isFinite(seconds) && seconds > 0
                  ? Math.min(seconds * 1000, 300000)
                  : 60000),
            );
          }
          throw error;
        }
        const text = await response.text();
        if (text.length > 2_000_000)
          throw new Error("Sözlük yanıtı çok büyük.");
        return JSON.parse(text);
      } catch (error) {
        if (attempt || !allowRetry) {
          if (
            error?.name === "TimeoutError" ||
            error?.name === "AbortError" ||
            !error?.status
          )
            cooldowns.set(host, Date.now() + 60000);
        }
        if (
          !allowRetry ||
          attempt ||
          error?.status === 429 ||
          (error?.status && error.status < 500) ||
          error instanceof SyntaxError
        )
          throw error;
        await sleep(350);
      }
    }
  }
  return { cached, json };
}
