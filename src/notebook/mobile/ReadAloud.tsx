import { useEffect, useRef, useState } from "react";
import { speak, stopSpeaking, useSpeechAvailable } from "../../speech";
import { useLanguage } from "../language";
import { IconButton } from "./TopRow";

// Reads the open story aloud. Leaving the story stops it.
export function ReadAloud({ text }: { text: string }) {
  const { locale } = useLanguage();
  const available = useSpeechAvailable(locale);
  const [speaking, setSpeaking] = useState(false);
  const active = useRef(false);
  function change(next: boolean) {
    active.current = next;
    setSpeaking(next);
  }
  useEffect(
    () => () => {
      if (active.current) stopSpeaking();
    },
    [],
  );
  if (!available || !text.trim()) return null;
  return (
    <IconButton
      icon={speaking ? "stop" : "sound"}
      label={speaking ? "Okumayı durdur" : "Hikâyeyi sesli oku"}
      onPress={() => {
        if (speaking) stopSpeaking();
        else speak(text, undefined, locale, () => change(false));
        change(!speaking);
      }}
    />
  );
}
