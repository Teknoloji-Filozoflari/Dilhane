import { splitArticle } from "../src/german.ts";
import { isVerbType, wordTypeKey } from "../src/word-types.ts";
import { failureMessage, isOffline } from "./dictionary-fetch.mjs";
import { germanEntries } from "./wiktionary-de.mjs";

const NAME = "Almanca Vikisözlük";
const DAY = 86400000;
const clean = (value, max = 4000) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const validWord = (value) =>
  value.length <= 100 && /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u.test(value);
const capital = (word) => word[0].toUpperCase() + word.slice(1);
const small = (word) => word[0].toLowerCase() + word.slice(1);

// The spellings to look for, best first. Capitals carry meaning in German
// ("Essen" is food, "essen" is to eat), but not for the first word of a
// sentence or in a hurried search.
export function spellings(word, type, example) {
  const first = example.replace(/^[^\p{L}]+/u, "").startsWith(word);
  const order =
    type === "noun"
      ? [capital(word), word]
      : first
        ? [small(word), word]
        : [word, word === small(word) ? capital(word) : small(word)];
  return [...new Set(order)];
}

// The model likes to repeat a lone word ("Soğuk Soğuk Soğuk") and to end it
// like a sentence.
export const tidyWord = (text) =>
  clean(text)
    .replace(/[.;,!\s]+$/, "")
    .toLocaleLowerCase("tr")
    .replace(/^(.+?)(?: \1)+$/u, "$1");

// Looks a German word up in the German Wiktionary. Only the word itself is
// sent. The helpers come from the dictionary service and keep answers on disk.
export function createGermanLookup({ cached, json, allowNetwork, translate }) {
  async function pages(titles, warnings) {
    const url = new URL("https://de.wiktionary.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      redirects: "1",
      format: "json",
      formatversion: "2",
      titles: titles.join("|"),
    }).toString();
    return cached(
      `wiktionary-de-v1:${titles.join("|")}`,
      async () => {
        const reply = await json(url.href);
        return (reply?.query?.pages ?? []).flatMap((page) =>
          germanEntries(page.title, page.revisions?.[0]?.slots?.main?.content),
        );
      },
      30 * DAY,
      (error) =>
        warnings.push(
          `${failureMessage(error, NAME)} Eski önbellek kullanıldı.`,
        ),
      DAY,
    );
  }
  async function find(titles, type, warnings) {
    const entries = await pages(titles, warnings);
    const ordered = titles.flatMap((title) =>
      entries.filter((entry) => entry.title === title),
    );
    // The page of "Haus" also lists it as a form of "Hau": whole words first.
    const fits = (entry) => !entry.base && (!type || entry.type === type);
    for (const title of titles) {
      const own = ordered.filter((entry) => entry.title === title);
      const found = own.find(fits) ?? own.find((entry) => entry.base && !type);
      if (found) return found;
    }
    return (
      ordered.find((entry) => entry.base) ?? ordered[0] ?? entries[0] ?? null
    );
  }
  return async (input) => {
    const requested = clean(input.type, 100);
    const key = wordTypeKey(requested);
    const type = ["pending", "other"].includes(key)
      ? ""
      : isVerbType(requested)
        ? "verb"
        : key;
    const { article, word } = splitArticle(clean(input.word, 101), true);
    if (!validWord(word))
      throw new Error(
        "En fazla 100 karakterlik Almanca kelime veya ifade gir.",
      );
    const warnings = [];
    let entry = null;
    let title = word;
    let base = "";
    try {
      const kind = article ? "noun" : type;
      const given = clean(input.example, 2000);
      entry = await find(spellings(word, kind, given), kind, warnings);
      if (entry) title = entry.title;
      if (entry?.base) {
        base = entry.base;
        entry = await find([base], "", warnings);
        if (entry?.base) entry = null;
      }
    } catch (error) {
      if (!isOffline(error)) warnings.push(failureMessage(error, NAME));
    }
    if (!entry)
      warnings.push(
        allowNetwork()
          ? `${NAME}’te bulunamadı; kartı elle tamamlayabilirsin.`
          : "Çevrimdışı mod açık: internet sözlükleri sorgulanmadı.",
      );
    const example = clean(input.example, 2000) || (entry?.example ?? "");
    let meaning = (entry?.turkish ?? []).slice(0, 2).join(", ");
    let meaningSource = "";
    let translation = "";
    // Translated with its article, a noun is not taken for a verb.
    const name = [entry?.noun?.article || article, base || title]
      .filter(Boolean)
      .join(" ");
    const texts = [meaning ? "" : name, example];
    if (texts.some(Boolean))
      try {
        const translated = await cached(
          `argos-de-tr-v1:${JSON.stringify(texts)}`,
          () => translate(texts, "de"),
          365 * DAY,
          () =>
            warnings.push(
              "Yerel çeviri çalışmadı; önbellekteki çeviri kullanıldı.",
            ),
        );
        translation = clean(translated[1]);
        // An untranslated word comes back as it was.
        const automatic = tidyWord(translated[0]);
        if (
          !meaning &&
          automatic &&
          !automatic.toLowerCase().includes((base || title).toLowerCase())
        ) {
          meaning = automatic;
          meaningSource =
            "Türkçe: Argos Translate (otomatik çeviri; kontrol et)";
        }
      } catch (error) {
        if (!isOffline(error))
          warnings.push(`Türkçe çeviri bekliyor: ${error.message}`);
      }
    if (!meaning)
      warnings.push("Türkçe karşılık bulunamadı; anlamı kendin yazabilirsin.");
    return {
      word: title,
      ...(base ? { base } : {}),
      meaning,
      definition: entry?.definition ?? "",
      type: requested || (entry?.type ?? (article ? "noun" : "")),
      example,
      translation,
      synonyms: "",
      antonyms: "",
      level: "",
      levelSource: "",
      ...(entry?.noun
        ? {
            noun: {
              article: entry.noun.article || article,
              plural: entry.noun.plural,
            },
          }
        : {}),
      ...(entry?.verbForms ? { verbForms: entry.verbForms } : {}),
      ...(entry?.forms?.length ? { forms: entry.forms.slice(0, 80) } : {}),
      sources: [
        entry
          ? `${NAME} (CC BY-SA 4.0): https://de.wiktionary.org/wiki/${encodeURIComponent(entry.title)}`
          : "",
        meaningSource,
        translation
          ? "Örnek cümle: Argos Translate (otomatik çeviri; kontrol et)"
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
      warnings,
    };
  };
}
