// The house on the phone's first page is the open book of the logo: every line
// in it is a piece of today's work.
export const MAX_LINES = 10;

export function houseLines(total: number, done: number) {
  // Nothing planned is a finished day: every line is lit.
  if (total <= 0) return { lines: MAX_LINES, lit: MAX_LINES };
  const lines = Math.min(MAX_LINES, total);
  return {
    lines,
    // Rounded down, so the last line stays dark until everything is done.
    lit:
      done >= total ? lines : Math.floor((lines * Math.max(0, done)) / total),
  };
}
