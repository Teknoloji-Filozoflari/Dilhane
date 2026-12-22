// The part of a story note's selection the note is really about, such as
// "likes" in "Tomiko likes London". Kept as offsets into the selection, so the
// same word elsewhere in the sentence stays apart.
import { tokenize } from "./model.ts";

export type TextRange = { start: number; end: number };
const MAX_RANGES = 50;

export function isFocus(value: unknown, selection: string): boolean {
  if (!Array.isArray(value) || value.length > MAX_RANGES) return false;
  let last = 0;
  return value.every((range: unknown) => {
    const { start, end } = (range ?? {}) as Partial<TextRange>;
    const valid =
      Number.isInteger(start) &&
      Number.isInteger(end) &&
      start! >= last &&
      end! > start! &&
      end! <= selection.length;
    last = valid ? end! : Infinity;
    return valid;
  });
}
// The note form keeps every field as text: "7-12,20-26".
export const formatFocus = (ranges: TextRange[] = []) =>
  ranges.map(({ start, end }) => `${start}-${end}`).join(",");
export function parseFocus(value = "", selection: string): TextRange[] {
  const ranges = value
    .split(",")
    .filter(Boolean)
    .map((part) => {
      const [start, end] = part.split("-").map(Number);
      return { start, end };
    });
  return isFocus(ranges, selection) ? ranges : [];
}
export const inFocus = (ranges: TextRange[] = [], start: number, end: number) =>
  ranges.some((range) => range.start < end && range.end > start);

// Adds or removes the word at `start`. Neighbouring words become one part, so
// "looked at" is coloured without a hole in the middle.
export function toggleFocus(
  selection: string,
  ranges: TextRange[],
  start: number,
): TextRange[] {
  const next: TextRange[] = [];
  let joined = false;
  for (const word of tokenize(selection).filter((token) => token.isWord)) {
    const on = inFocus(ranges, word.start, word.end) !== (word.start === start);
    if (on && joined) next[next.length - 1].end = word.end;
    else if (on) next.push({ start: word.start, end: word.end });
    joined = on;
  }
  return next.slice(0, MAX_RANGES);
}
// Cuts the selection into its focus and the rest around it.
export function focusPieces(selection: string, ranges: TextRange[] = []) {
  const pieces: { text: string; focus: boolean }[] = [];
  let at = 0;
  for (const { start, end } of ranges) {
    if (start > at)
      pieces.push({ text: selection.slice(at, start), focus: false });
    pieces.push({ text: selection.slice(start, end), focus: true });
    at = end;
  }
  if (at < selection.length)
    pieces.push({ text: selection.slice(at), focus: false });
  return pieces;
}
