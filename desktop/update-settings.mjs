// What the user chose about update checks. Kept in a small JSON file in the
// app-data folder. These helpers import nothing from Electron, so they are
// covered by unit tests (tests/desktop-update.test.mjs).

const VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

export const DEFAULT_UPDATE_SETTINGS = Object.freeze({ check: true, skip: "" });

// A damaged or hand-edited file must never stop the app: anything unreadable
// falls back to the defaults, and only known fields are kept.
export function parseUpdateSettings(text) {
  try {
    const value = JSON.parse(text);
    return {
      check: value?.check !== false,
      skip:
        typeof value?.skip === "string" && VERSION.test(value.skip)
          ? value.skip
          : "",
    };
  } catch {
    return { ...DEFAULT_UPDATE_SETTINGS };
  }
}

export function serializeUpdateSettings(settings) {
  return (
    JSON.stringify(
      {
        check: settings.check !== false,
        skip: VERSION.test(settings.skip ?? "") ? settings.skip : "",
      },
      null,
      2,
    ) + "\n"
  );
}

// Update checks contact GitHub, so they stay off for development runs, when
// the user turned them off in the menu, or when the environment forbids them.
export function updatesAllowed({ settings, env = {}, packaged }) {
  if (!packaged) return false;
  if (["1", "true", "yes"].includes(String(env.ENGLISH_DESK_DISABLE_UPDATES)))
    return false;
  return settings.check !== false;
}

// A version the user chose to skip stays quiet in the background check; a
// manual "Check for updates" still offers it.
export function shouldOffer({ version, settings, manual }) {
  return manual || version !== settings.skip;
}
