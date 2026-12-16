import { useCallback, useRef, useState } from "react";
import {
  updateStudyPreferences,
  type StudyPreferences,
} from "../../daily-study";
import type { Notebook } from "../../model";
import { errorMessage, type Persist } from "../types";

export type PreferencePatch = {
  [K in keyof StudyPreferences]?: StudyPreferences[K] | null;
};

// Saves a change to the study preferences (null drops a setting) and keeps
// the message or the problem to show next to it.
export function useStudyPreferences(
  data: Notebook,
  persist: Persist,
  disabled: boolean,
) {
  const saving = useRef(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const save = useCallback(
    async (patch: PreferencePatch, done: string) => {
      if (saving.current || disabled) return false;
      setError("");
      setMessage("");
      try {
        // Reject a bad value here, before anything is written.
        updateStudyPreferences(data.studyPreferences, patch);
      } catch (problem) {
        setError(errorMessage(problem));
        return false;
      }
      saving.current = true;
      try {
        const saved = await persist((current) => ({
          ...current,
          studyPreferences: updateStudyPreferences(
            current.studyPreferences,
            patch,
          ),
        }));
        if (saved) setMessage(done);
        return saved;
      } finally {
        saving.current = false;
      }
    },
    [data.studyPreferences, disabled, persist],
  );
  return { save, message, error, setMessage, setError };
}
