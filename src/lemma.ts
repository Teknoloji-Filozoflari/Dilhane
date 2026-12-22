// Base forms an English running word may come from ("stopped" -> "stop"). It
// lives here, free of any file access, so the server's level analysis and the
// app's story recommendations match words the same way.
const irregular = new Map<string, string>(
  Object.entries({
    am: "be",
    is: "be",
    are: "be",
    was: "be",
    were: "be",
    been: "be",
    has: "have",
    had: "have",
    did: "do",
    done: "do",
    does: "do",
    went: "go",
    gone: "go",
    made: "make",
    said: "say",
    saw: "see",
    seen: "see",
    took: "take",
    taken: "take",
    came: "come",
    got: "get",
    gave: "give",
    given: "give",
    knew: "know",
    known: "know",
    thought: "think",
    told: "tell",
    found: "find",
    felt: "feel",
    left: "leave",
    kept: "keep",
    brought: "bring",
    bought: "buy",
    began: "begin",
    begun: "begin",
    ran: "run",
    sat: "sit",
    stood: "stand",
    wrote: "write",
    written: "write",
    spoke: "speak",
    spoken: "speak",
    ate: "eat",
    eaten: "eat",
    drank: "drink",
    children: "child",
    men: "man",
    women: "woman",
    people: "person",
    feet: "foot",
    teeth: "tooth",
    mice: "mouse",
    better: "good",
    best: "good",
    worse: "bad",
    worst: "bad",
  }),
);

// Most likely first.
export function lemmaCandidates(word: string): string[] {
  const w = word.replace(/['’]s$/, "").replace(/['’]$/, "");
  const out: string[] = [w];
  const add = (value: string) => value.length > 1 && out.push(value);
  const base = irregular.get(w);
  if (base) add(base);
  const doubled = (stem: string) =>
    /([bdgklmnprt])\1$/.test(stem) ? stem.slice(0, -1) : stem;
  if (w.endsWith("ies")) add(w.slice(0, -3) + "y");
  if (w.endsWith("es")) add(w.slice(0, -2));
  if (w.endsWith("s") && !w.endsWith("ss")) add(w.slice(0, -1));
  if (w.endsWith("ied")) add(w.slice(0, -3) + "y");
  if (w.endsWith("ed")) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
    add(doubled(w.slice(0, -2)));
  }
  if (w.endsWith("ing")) {
    add(w.slice(0, -3));
    add(w.slice(0, -3) + "e");
    add(doubled(w.slice(0, -3)));
  }
  if (w.endsWith("ier")) add(w.slice(0, -3) + "y");
  if (w.endsWith("iest")) add(w.slice(0, -4) + "y");
  if (w.endsWith("er")) add(doubled(w.slice(0, -2)));
  if (w.endsWith("est")) add(doubled(w.slice(0, -3)));
  if (w.endsWith("ily")) add(w.slice(0, -3) + "y");
  if (w.endsWith("ly")) add(w.slice(0, -2));
  return [...new Set(out)];
}
