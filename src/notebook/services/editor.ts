import { isGermanArticle, splitArticle } from "../../german.ts";
import { LANGUAGES, type LanguageCode } from "../../languages.ts";
import { isModalityTopic } from "../../modality.ts";
import type {
  Grammar,
  Notebook,
  Story,
  StoryNote,
  StoryNoteCategory,
  Word,
  WordSense,
} from "../../model.ts";
import { isLevel, STORY_NOTE_CATEGORIES } from "../../model.ts";
import { isTenseName } from "../../tenses.ts";
import { addRelatedCards, normalizeWord } from "../../word-enrichment.ts";
import { withRoot } from "../../word-family.ts";
import { isVerbType, wordTypeKey } from "../../word-types.ts";
import { parseFocus } from "../../note-focus.ts";
import type { Editor } from "../types.ts";
import {
  attachStoryContext,
  validateWordTags,
  wordContexts,
} from "../../word-context.ts";

export function applyEditor(
  current: Notebook,
  editor: Editor,
  extraSenses: WordSense[],
  makeId: () => string,
  language: LanguageCode = "en",
): { data: Notebook; recordId: string } {
  const values = Object.fromEntries(
    Object.entries(editor.values).map(([key, value]) => [key, value.trim()]),
  );
  const { inflection } = LANGUAGES[language];
  if (editor.kind === "words" && inflection === "de") {
    // "der Bahnhof" is the word "Bahnhof" with its article.
    const { article, word } = splitArticle(
      values.word ?? "",
      wordTypeKey(values.type) === "noun",
    );
    if (article) {
      values.word = word;
      values.nounArticle ||= article;
      values.type ||= "noun";
    }
  }
  const required =
    editor.kind === "stories"
      ? ["title", "text"]
      : editor.kind === "words"
        ? ["word"]
        : ["title", "body"];
  if (required.some((key) => !values[key])) {
    throw new Error("Yıldızlı alanları doldur.");
  }
  if (editor.kind === "stories" && !isLevel(values.level)) {
    throw new Error("A1, A2, B1, B2, C1 veya C2 seviyesini seç.");
  }
  if (
    editor.kind === "storyNotes" &&
    (!values.selection ||
      !current.stories.some((story) => story.id === values.storyId))
  ) {
    throw new Error("Hikâye seçimi bulunamadı. Yeniden seç.");
  }
  if (
    editor.kind === "storyNotes" &&
    (values.selection.length > 5000 ||
      values.title.length > 200 ||
      values.body.length > 20000)
  ) {
    throw new Error("Not çok uzun. Seçimi, başlığı veya açıklamayı kısalt.");
  }
  if (
    editor.kind === "words" &&
    (extraSenses.length > 30 ||
      extraSenses.some(
        (sense) =>
          !sense.meaning.trim() ||
          Object.values(sense).some((value) => value.length > 10000),
      ))
  ) {
    throw new Error(
      "Ek anlamların her birine Türkçe anlam yaz ve uzun alanları kısalt.",
    );
  }
  const tags =
    editor.kind === "storyNotes" || editor.kind === "words"
      ? [
          ...new Set(
            (values.tags ?? "")
              .split(",")
              .map((tag) => tag.trim().toLocaleLowerCase("tr"))
              .filter(Boolean),
          ),
        ]
      : [];
  if (
    editor.kind === "words" &&
    inflection === "en" &&
    isVerbType(values.type) &&
    (values.verbRegularity === "regular" ||
      values.verbRegularity === "irregular") &&
    (!values.verbPast || !values.verbParticiple)
  ) {
    throw new Error("Düzenli/düzensiz seçtiğinde V2 ve V3 biçimlerini doldur.");
  }
  if (tags.length > 20 || tags.some((tag) => tag.length > 40)) {
    throw new Error(
      "En fazla 20 etiket kullan; her etiket 40 karakteri geçmesin.",
    );
  }
  const recordId = editor.id ?? makeId();
  if (
    editor.kind === "words" &&
    current.words.some(
      (w) =>
        w.id !== editor.id &&
        normalizeWord(w.word) === normalizeWord(values.word) &&
        wordTypeKey(w.type) === wordTypeKey(values.type),
    )
  ) {
    throw new Error(
      "Bu kelimenin kartı zaten var. Kelimelerim bölümünden mevcut kartı düzenle.",
    );
  }
  const next = { ...current };
  if (editor.kind === "stories") {
    const old = current.stories.find((s) => s.id === editor.id);
    const record: Story = {
      id: recordId,
      title: values.title,
      text: values.text,
      level: values.level,
      read: old?.read ?? false,
      sample: old?.sample ?? false,
      ...(values.sourceName ? { sourceName: values.sourceName } : {}),
      ...(old?.audioId ? { audioId: old.audioId } : {}),
    };
    next.stories = editor.id
      ? current.stories.map((s) => (s.id === editor.id ? record : s))
      : [...current.stories, record];
  } else if (editor.kind === "words") {
    const old = current.words.find((w) => w.id === editor.id);
    let record: Word = {
      ...old,
      ...(old && wordContexts(old, current.stories).length
        ? { contexts: wordContexts(old, current.stories) }
        : {}),
      id: recordId,
      definition: values.definition ?? "",
      levelSource: values.levelSource ?? "",
      word: values.word,
      meaning: values.meaning,
      type: values.type,
      synonyms: values.synonyms,
      antonyms: values.antonyms,
      example: values.example,
      translation: values.translation,
      storyId: values.storyId,
      level: values.level,
      senses: extraSenses.map((sense) => ({
        meaning: sense.meaning.trim(),
        definition: sense.definition.trim(),
        example: sense.example.trim(),
        translation: sense.translation.trim(),
      })),
      ...(values.tags !== undefined ? { tags: validateWordTags(tags) } : {}),
      verbForms:
        inflection !== "none" && isVerbType(values.type)
          ? {
              base: values.verbBase || values.word,
              past: values.verbPast || "",
              participle: values.verbParticiple || "",
              regularity:
                values.verbRegularity === "regular" ||
                values.verbRegularity === "irregular"
                  ? values.verbRegularity
                  : "",
              ...(inflection === "de"
                ? {
                    present: values.verbPresent || "",
                    auxiliary: values.verbAuxiliary || "",
                  }
                : {}),
            }
          : undefined,
    };
    if (inflection === "de") {
      // The dictionary's forms belong to the old spelling.
      if (old && old.word !== record.word) delete record.forms;
      delete record.noun;
      if (
        wordTypeKey(values.type) === "noun" &&
        (values.nounArticle || values.nounPlural)
      )
        record.noun = {
          article: isGermanArticle(values.nounArticle)
            ? values.nounArticle
            : "",
          plural: (values.nounPlural || "").replace(/^die\s+/i, ""),
        };
    }
    if (values.sourceStoryId) {
      const source = current.stories.find(
        (story) => story.id === values.sourceStoryId,
      );
      if (!source || !values.sourceSentence || !values.sourceSelection)
        throw Error("Kaynak hikâye veya cümle bulunamadı.");
      if (!old) record.contexts = [];
      record = attachStoryContext(
        record,
        source,
        values.sourceSentence,
        values.sourceSelection,
        values.sourceMeaning || values.meaning,
        makeId,
        current.stories,
      );
    }
    next.words = editor.id
      ? current.words.map((w) => (w.id === editor.id ? record : w))
      : [...current.words, record];
    if (values.rootWord !== undefined)
      record = withRoot(record, values.rootWord);
    // Words made from this one follow a corrected spelling.
    const renamed =
      old && normalizeWord(old.word) !== normalizeWord(record.word)
        ? normalizeWord(old.word)
        : "";
    next.words = next.words.map((w) =>
      w.id === recordId
        ? record
        : renamed &&
            normalizeWord(w.rootWord ?? "") === renamed &&
            !next.words.some((other) => normalizeWord(other.word) === renamed)
          ? { ...w, rootWord: record.word }
          : w,
    );
    next.words = addRelatedCards(next, record, makeId, language).words;
  } else if (editor.kind === "storyNotes") {
    const focus = parseFocus(values.focus, values.selection);
    const record: StoryNote = {
      id: recordId,
      storyId: values.storyId,
      selection: values.selection,
      category: STORY_NOTE_CATEGORIES.includes(
        values.category as StoryNoteCategory,
      )
        ? (values.category as StoryNoteCategory)
        : "other",
      title: values.title,
      body: values.body,
      tags,
      ...(focus.length ? { focus } : {}),
    };
    next.storyNotes = editor.id
      ? (current.storyNotes ?? []).map((note) =>
          note.id === editor.id ? record : note,
        )
      : [...(current.storyNotes ?? []), record];
  } else {
    const record: Grammar = {
      ...(current.grammar.find((g) => g.id === editor.id)?.exercises !==
      undefined
        ? {
            exercises: current.grammar.find((g) => g.id === editor.id)!
              .exercises,
          }
        : {}),
      id: recordId,
      title: values.title,
      body: values.body,
      ...(values.topicId ? { topicId: values.topicId } : {}),
      ...(isTenseName(values.tense) ? { tense: values.tense } : {}),
      ...(isModalityTopic(values.modality)
        ? { modality: values.modality }
        : {}),
    };
    next.grammar = editor.id
      ? current.grammar.map((g) => (g.id === editor.id ? record : g))
      : [...current.grammar, record];
  }
  return { data: next, recordId };
}
