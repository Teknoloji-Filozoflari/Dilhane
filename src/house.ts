// The house on the phone's first page: every window is a piece of today's work.
export const MAX_WINDOWS = 10;

export function houseWindows(total: number, done: number) {
  // Nothing planned is a finished day: the whole house is lit.
  if (total <= 0)
    return { windows: MAX_WINDOWS, lit: MAX_WINDOWS, complete: true };
  const complete = done >= total;
  const windows = Math.min(MAX_WINDOWS, total);
  return {
    windows,
    // Rounded down, so the last window stays dark until everything is done.
    lit: complete ? windows : Math.floor((windows * Math.max(0, done)) / total),
    complete,
  };
}
