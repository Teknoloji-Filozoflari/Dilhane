import { useState, type RefObject } from "react";
import { Platform } from "react-native";
import type { Language } from "../../languages";
import {
  wordLevel,
  type Grammar,
  type Notebook,
  type Story,
  type StoryNote,
  type Word,
  type WordSense,
} from "../../model";
import { formatFocus } from "../../note-focus";
import { mergeLookup, type WordLookup } from "../../word-enrichment";
import { applyEditor } from "../services/editor";
import {
  errorMessage,
  makeId as id,
  type Editor,
  type Persist,
} from "../types";

export function useNotebookEditor(
  dataRef: RefObject<Notebook>,
  persist: Persist,
  language: Language,
  enrichCards: (ids: string[]) => Promise<void>,
  setNotice: (message: string) => void,
  setFormError: (message: string) => void,
) {
  // The dictionary runs on the computer or server behind the web app.
  const automatic = Platform.OS === "web" && language.dictionary;
  const [editor, setEditor] = useState<Editor | null>(null);
  const [extraSenses, setExtraSenses] = useState<WordSense[]>([]);
  function buildEditor(
    kind: Editor["kind"],
    row?: Story | Word | Grammar | StoryNote,
    preset: Record<string, string> = {},
    importNotes: string[] = [],
  ): Editor {
    const values: Record<string, string> =
      kind === "stories"
        ? { title: "", text: "", level: "" }
        : kind === "words"
          ? {
              word: "",
              meaning: "",
              type: "",
              synonyms: "",
              antonyms: "",
              rootWord: "",
              example: "",
              translation: "",
              storyId: "",
              level: "",
            }
          : kind === "storyNotes"
            ? {
                storyId: "",
                selection: "",
                category: "grammar",
                title: "",
                body: "",
              }
            : { title: "", body: "" };
    const strings = row
      ? Object.fromEntries(
          Object.entries(row).filter(([, v]) => typeof v === "string"),
        )
      : {};
    const forms =
      kind === "words" ? (row as Word | undefined)?.verbForms : undefined;
    const noun = kind === "words" ? (row as Word | undefined)?.noun : undefined;
    return {
      kind,
      id: row?.id,
      values: {
        ...values,
        ...strings,
        ...(kind === "words" && row
          ? { level: wordLevel(row as Word, dataRef.current.stories) }
          : {}),
        ...(forms
          ? {
              verbBase: forms.base,
              verbPast: forms.past,
              verbParticiple: forms.participle,
              verbRegularity: forms.regularity,
              verbPresent: forms.present ?? "",
              verbAuxiliary: forms.auxiliary ?? "",
            }
          : {}),
        ...(noun ? { nounArticle: noun.article, nounPlural: noun.plural } : {}),
        ...((kind === "storyNotes" || kind === "words") && row
          ? { tags: ((row as StoryNote | Word).tags ?? []).join(", ") }
          : {}),
        ...(kind === "storyNotes" && row
          ? { focus: formatFocus((row as StoryNote).focus) }
          : {}),
        ...preset,
      } as Record<string, string>,
      importNotes,
    };
  }
  function openEditor(
    kind: Editor["kind"],
    row?: Story | Word | Grammar | StoryNote,
    preset: Record<string, string> = {},
    importNotes: string[] = [],
  ) {
    setFormError("");
    setExtraSenses(
      kind === "words"
        ? ((row as Word | undefined)?.senses ?? []).map((sense) => ({
            ...sense,
          }))
        : [],
    );
    setEditor(buildEditor(kind, row, preset, importNotes));
  }
  // Save a new word card straight from a story, without opening the form.
  // On the desktop app the dictionary then fills in its meaning, unless it was
  // looked up before (`found`).
  async function quickSaveWord(
    preset: Record<string, string>,
    found: WordLookup | null = null,
  ) {
    let result: ReturnType<typeof applyEditor>;
    try {
      result = applyEditor(
        dataRef.current,
        buildEditor("words", undefined, preset),
        [],
        id,
        language.code,
      );
    } catch (error) {
      setNotice(errorMessage(error));
      return false;
    }
    const { data, recordId } = result;
    const ok = await persist(() =>
      found
        ? {
            ...data,
            words: data.words.map((word) =>
              word.id === recordId
                ? mergeLookup(
                    word,
                    found,
                    language.code,
                    data.words.filter((other) => other.id !== recordId),
                  )
                : word,
            ),
          }
        : data,
    );
    if (!ok) return false;
    setNotice(
      automatic && !found
        ? `“${preset.word}” kartlarına eklendi. Anlamı sözlükten dolduruluyor.`
        : `“${preset.word}” kartlarına eklendi.`,
    );
    if (automatic && !found) void enrichCards([recordId]);
    return true;
  }
  async function submitEditor() {
    if (!editor) return;
    let result: ReturnType<typeof applyEditor>;
    try {
      result = applyEditor(
        dataRef.current,
        editor,
        extraSenses,
        id,
        language.code,
      );
    } catch (error) {
      setFormError(errorMessage(error));
      return;
    }
    const ok = await persist(() => result.data);
    if (ok) {
      setEditor(null);
      setNotice("Kaydedildi.");
      if (editor.kind === "words" && automatic)
        void enrichCards([result.recordId]);
    }
  }
  return {
    editor,
    setEditor,
    extraSenses,
    setExtraSenses,
    openEditor,
    quickSaveWord,
    submitEditor,
  };
}
