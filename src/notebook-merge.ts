import type { Notebook } from "./model.ts";

// Two devices can have the same notebook open. When one of them saves a copy
// the other has changed meanwhile, the change made here is moved onto the newer
// copy: whatever was added, edited or removed here since `base` is applied to
// `theirs`. Records (a word, a story, an answer…) are never mixed field by
// field, because their review dates and history belong together; a record both
// sides changed differently is a conflict the person has to see.
export class MergeConflict extends Error {
  constructor() {
    super(
      "Aynı kayıt başka bir cihazda ya da pencerede de değişti. Güncel hâli yüklendi; değişikliğini tekrar yap.",
    );
  }
}

type Plain = Record<string, unknown>;
type WithId = Plain & { id: string };
const isPlain = (value: unknown): value is Plain =>
  !!value && typeof value === "object" && !Array.isArray(value);
const isRecordList = (value: unknown): value is WithId[] =>
  Array.isArray(value) &&
  value.every((item) => isPlain(item) && typeof item.id === "string") &&
  new Set(value.map((item) => item.id)).size === value.length;

function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((item, i) => same(item, b[i]));
  if (!isPlain(a) || !isPlain(b)) return false;
  // A field that is missing and one that is undefined are saved alike.
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) =>
    same(a[key], b[key]),
  );
}

// One value changed on at most one side, or alike on both.
function pick(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (same(mine, base) || same(mine, theirs)) return theirs;
  if (same(theirs, base)) return mine;
  throw new MergeConflict();
}

function mergeLists(base: WithId[], mine: WithId[], theirs: WithId[]) {
  const before = new Map(base.map((item) => [item.id, item]));
  const here = new Map(mine.map((item) => [item.id, item]));
  const there = new Set(theirs.map((item) => item.id));
  const merged: WithId[] = [];
  for (const item of theirs) {
    const result = pick(before.get(item.id), here.get(item.id), item);
    if (result !== undefined) merged.push(result as WithId);
  }
  // New records keep the end of the list they were added to.
  const first: WithId[] = [];
  const last: WithId[] = [];
  let passedOld = false;
  for (const item of mine) {
    if (there.has(item.id)) {
      passedOld = true;
      continue;
    }
    if (before.has(item.id)) {
      passedOld = true;
      // Removed on the other side: fine unless it was edited here.
      pick(before.get(item.id), item, undefined);
      continue;
    }
    (passedOld || !base.length ? last : first).push(item);
  }
  return [...first, ...merged, ...last];
}

function mergeValue(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (same(mine, base) || same(mine, theirs)) return theirs;
  if (same(theirs, base)) return mine;
  if (isPlain(mine) && isPlain(theirs) && (base === undefined || isPlain(base)))
    return mergeFields(base ?? {}, mine, theirs);
  if (
    isRecordList(mine) &&
    isRecordList(theirs) &&
    (base === undefined || isRecordList(base))
  )
    return mergeLists(base ?? [], mine, theirs);
  throw new MergeConflict();
}

function mergeFields(base: Plain, mine: Plain, theirs: Plain): Plain {
  const result: Plain = {};
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const value = mergeValue(base[key], mine[key], theirs[key]);
    if (value !== undefined) result[key] = value;
  }
  return result;
}

export function mergeNotebooks(
  base: Notebook,
  mine: Notebook,
  theirs: Notebook,
): Notebook {
  return mergeFields(base, mine, theirs) as Notebook;
}
