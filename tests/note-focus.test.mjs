import test from "node:test";
import assert from "node:assert/strict";
import {
  focusPieces,
  formatFocus,
  isFocus,
  parseFocus,
  toggleFocus,
} from "../src/note-focus.ts";
import { validateNotebook } from "../src/model.ts";
import { applyEditor } from "../src/notebook/services/editor.ts";

const TEXT = "Tomiko looked at London, looked again.";
const at = (word, from = 0) => TEXT.indexOf(word, from);
const words = (ranges) =>
  ranges.map(({ start, end }) => TEXT.slice(start, end));

test("words are toggled by place and neighbours become one part", () => {
  let focus = toggleFocus(TEXT, [], at("looked"));
  assert.deepEqual(words(focus), ["looked"]);
  assert.equal(focus[0].start, 7);
  focus = toggleFocus(TEXT, focus, at("at"));
  assert.deepEqual(words(focus), ["looked at"]);
  focus = toggleFocus(TEXT, focus, at("again"));
  assert.deepEqual(words(focus), ["looked at", "again"]);
  focus = toggleFocus(TEXT, focus, at("looked"));
  assert.deepEqual(words(focus), ["at", "again"]);
  assert.deepEqual(focusPieces("a likes b", [{ start: 2, end: 7 }]), [
    { text: "a ", focus: false },
    { text: "likes", focus: true },
    { text: " b", focus: false },
  ]);
  assert.deepEqual(focusPieces("plain"), [{ text: "plain", focus: false }]);
});

test("the form text round-trips and broken values are dropped", () => {
  const focus = [
    { start: 7, end: 16 },
    { start: 32, end: 37 },
  ];
  assert.equal(formatFocus(focus), "7-16,32-37");
  assert.deepEqual(parseFocus("7-16,32-37", TEXT), focus);
  for (const value of ["", "x", "9-7", "3-3", "0-999", "7-16,10-20", "1.5-3"])
    assert.deepEqual(parseFocus(value, TEXT), [], value);
  assert.equal(isFocus(null, TEXT), false);
  assert.equal(isFocus([null], TEXT), false);
});

const notebook = (focus) => ({
  version: 1,
  stories: [{ id: "s", title: "T", text: TEXT, level: "A1", read: false }],
  words: [],
  grammar: [],
  storyNotes: [
    {
      id: "n",
      storyId: "s",
      selection: TEXT,
      category: "grammar",
      title: "Past",
      body: "-ed",
      ...(focus ? { focus } : {}),
    },
  ],
});

test("the focus is stored, validated and optional", () => {
  const focus = [{ start: 7, end: 13 }];
  assert.deepEqual(
    validateNotebook(notebook(focus)).storyNotes[0].focus,
    focus,
  );
  assert.equal("focus" in validateNotebook(notebook()).storyNotes[0], false);
  assert.throws(
    () => validateNotebook(notebook([{ start: 7, end: 999 }])),
    /işaretli kısmı/,
  );
});

test("saving a note writes, changes and clears its focus", () => {
  const save = (data, focus) =>
    applyEditor(
      data,
      {
        kind: "storyNotes",
        id: "n",
        importNotes: [],
        values: {
          storyId: "s",
          selection: TEXT,
          category: "grammar",
          title: "Past",
          body: "-ed",
          tags: "",
          focus,
        },
      },
      [],
      () => "new",
    ).data;
  const marked = save(notebook(), "7-13");
  assert.deepEqual(marked.storyNotes[0].focus, [{ start: 7, end: 13 }]);
  assert.equal("focus" in save(marked, "").storyNotes[0], false);
});
