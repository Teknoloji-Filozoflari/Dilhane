// Reads the German section of a page of the German Wiktionary: what kind of
// word it is, its inflection table, the first meaning, an example and Turkish
// translations. Text and tables are CC BY-SA.
const TYPES = [
  [/^(?:Substantiv|Toponym|Nachname|Vorname|Eigenname)$/, "noun"],
  [/^(?:Verb|Hilfsverb)$/, "verb"],
  [/adverb$/i, "adverb"],
  [/^(?:\p{L}*partikel|Partikel)$/iu, "adverb"],
  [/^Adjektiv$/, "adjective"],
  [/pronomen$/i, "pronoun"],
  [/^(?:Präposition|Postposition|Kontraktion)$/, "preposition"],
  [/^(?:Konjunktion|Subjunktion)$/, "conjunction"],
  [/^(?:Interjektion|Grußformel)$/, "interjection"],
  [/^(?:Artikel|Numerale)$/, "determiner"],
  [/^(?:Wortverbindung|Redewendung|Sprichwort|Geflügeltes Wort)$/, "phrase"],
];
const ARTICLES = { m: "der", f: "die", n: "das" };
const unique = (values) => [...new Set(values.filter(Boolean))];

// Wiki markup to plain text.
export function plainText(markup) {
  let text = markup
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\[\[(?:[^\][|]*\|)?([^\][|]*)\]\]/g, "$1");
  // Templates mark usage ("ugs.") or cite sources; nested ones go first.
  for (let before = ""; before !== text;) {
    before = text;
    text = text.replace(/\{\{[^{}]*\}\}/g, "");
  }
  return text
    .replace(/'{2,}/g, "")
    .replace(/\s+/g, " ")
    .replace(/ ([.,;!?])/g, "$1")
    .trim();
}

// The lines of a section such as {{Bedeutungen}}, each "[1] …" on its own.
function lines(entry, name) {
  const start = entry.indexOf(`{{${name}}}`);
  if (start < 0) return [];
  const rest = entry.slice(start + name.length + 4);
  const end = rest.search(/\n(?:\{\{(?!K\|)[^\n]*\}\}\s*(?:\n|$)|=)/);
  return (end < 0 ? rest : rest.slice(0, end))
    .split("\n")
    .map((line) => line.replace(/^[:*]+\s*(?:\[[^\]]*\])?\s*/, ""))
    .filter((line) => line.trim());
}

function table(entry) {
  const values = {};
  const text =
    entry.match(/\{\{Deutsch [^\n]*Übersicht[\s\S]*?\n\}\}/)?.[0] ?? "";
  for (const line of text.split("\n")) {
    const cell = line.match(/^\|\s*([^=|]+?)\s*=\s*(.*)$/);
    const value = cell && plainText(cell[2]);
    if (value && !/^[-–—]+$/.test(value)) values[cell[1]] = value;
  }
  return values;
}

function inflection(type, cells) {
  const pick = (name) => cells[name] ?? cells[`${name} 1`] ?? "";
  const all = (pattern) =>
    Object.entries(cells)
      .filter(([name]) => pattern.test(name))
      .map(([, value]) => value);
  if (type === "noun")
    return {
      noun: {
        article: ARTICLES[pick("Genus")] ?? "",
        plural: pick("Nominativ Plural"),
      },
      forms: unique(all(/^(?:Nominativ|Genitiv|Dativ|Akkusativ) /)),
    };
  if (type === "adjective")
    return { forms: unique(all(/^(?:Positiv|Komparativ|Superlativ)/)) };
  if (type !== "verb") return { forms: [] };
  // "ginge" stands for "gingest", "gingen" and "ginget" too.
  const subjunctive = all(/^Konjunktiv II/).flatMap((form) => [
    form,
    ...["st", "n", "t"].map((ending) =>
      form.replace(/^(\S*e)(?= |$)/, `$1${ending}`),
    ),
  ]);
  return {
    verbForms: {
      base: "",
      present: pick("Präsens_er, sie, es"),
      past: pick("Präteritum_ich"),
      participle: pick("Partizip II"),
      auxiliary: pick("Hilfsverb"),
    },
    forms: unique([
      ...all(/^(?:Präsens|Präteritum|Partizip|Imperativ)/),
      ...subjunctive,
    ]),
  };
}

// A short sentence reads better on a card than a quotation from a book.
function example(entry) {
  const found = lines(entry, "Beispiele").map((line) => ({
    quoted: /<ref|^„/.test(line),
    text: plainText(line),
  }));
  const usable = found.filter(
    ({ text }) => text.length >= 10 && text.length <= 200 && /\s/.test(text),
  );
  return (usable.find((item) => !item.quoted) ?? usable[0])?.text ?? "";
}

function turkish(entry) {
  const found = [];
  for (const match of entry.matchAll(
    /\{\{Ü(?:t|\?|t\?)?\|tr\|([^|{}]+)(?:\|([^|{}]*))?[^{}]*\}\}/g,
  ))
    found.push(plainText(match[2] || match[1]).slice(0, 100));
  return unique(found);
}

// Every German entry of a page. An entry for an inflected form only names its
// dictionary form in `base`.
export function germanEntries(title, wikitext) {
  if (typeof wikitext !== "string") return [];
  const german = `\n${wikitext}`
    .split(/\n== /)
    .find((section) => section.includes("{{Sprache|Deutsch}}"));
  if (!german) return [];
  return german
    .split(/\n=== /)
    .slice(1)
    .flatMap((entry) => {
      const heading = entry.slice(0, entry.indexOf("\n"));
      const names = [...heading.matchAll(/\{\{Wortart\|([^|{}]+)/g)].map(
        (match) => match[1].trim(),
      );
      const type =
        names
          .map((name) => TYPES.find(([pattern]) => pattern.test(name))?.[1])
          .find(Boolean) ?? "";
      const base = entry
        .match(/\{\{Grundformverweis[^|{}]*\|([^|{}]+)/)?.[1]
        .trim();
      if (!type) return base ? [{ title, type, base }] : [];
      const forms = inflection(type, table(entry));
      if (forms.verbForms) {
        forms.verbForms.base = title;
        forms.verbForms.regularity = heading.includes("{{unreg.}}")
          ? "irregular"
          : heading.includes("{{reg.}}")
            ? "regular"
            : "";
      }
      return [
        {
          title,
          type,
          definition:
            lines(entry, "Bedeutungen").map(plainText).find(Boolean) ?? "",
          example: example(entry),
          turkish: turkish(entry),
          ...forms,
        },
      ];
    });
}
