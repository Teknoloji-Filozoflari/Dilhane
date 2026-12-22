// Voices stop in the middle of long texts, so a story is spoken in parts. They
// end at a sentence where possible, otherwise at a space.
export function speechParts(text: string, longest: number): string[] {
  const parts: string[] = [];
  let part = "";
  const sentences = text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?…]["'”’»)]*) /);
  for (const sentence of sentences) {
    let rest = sentence;
    if (part && part.length + 1 + rest.length > longest) {
      parts.push(part);
      part = "";
    }
    while (rest.length > longest) {
      const space = rest.lastIndexOf(" ", longest);
      const end = space > 0 ? space : longest;
      parts.push(rest.slice(0, end));
      rest = rest.slice(end).trimStart();
    }
    part = part ? `${part} ${rest}` : rest;
  }
  if (part) parts.push(part);
  return parts;
}
