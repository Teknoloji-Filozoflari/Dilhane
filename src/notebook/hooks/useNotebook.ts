import { useMemo } from "react";
import { LANGUAGES, type LanguageCode } from "../../languages";
import { emptyDesk, withDesk } from "../../library";
import type { Notebook } from "../../model";
import { saveLibrary } from "../../storage";
import type { LibraryController } from "./useLibrary";

const empty = emptyDesk();
// One language's desk of the library. A slow operation that ends after another
// language was opened still saves to the desk it started on.
export function useNotebook(
  controller: LibraryController,
  language: LanguageCode,
  onSaveError: (message: string) => void,
) {
  const { library, libraryRef, commit } = controller;
  const data = library.desks[language] ?? empty;
  const dataRef = useMemo(
    () => ({
      get current(): Notebook {
        return libraryRef.current.desks[language] ?? empty;
      },
    }),
    [libraryRef, language],
  );
  function persist(update: (current: Notebook) => Notebook, recovery = false) {
    return commit(
      async (current) => {
        const desk = current.desks[language];
        if (!desk)
          throw Error(
            `${LANGUAGES[language].name} başka bir yerde kaldırıldı.`,
          );
        const next = update(desk);
        if (next === desk) return current;
        return saveLibrary(withDesk(current, language, next), current);
      },
      { recovery, onError: onSaveError },
    );
  }
  return { data, dataRef, persist };
}
