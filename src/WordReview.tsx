import { SpeakButton } from "./notebook/components/SpeakButton";
import React, { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Word } from "./model";
import { reviewQueue } from "./review-queue";
import { theme } from "./theme";
import { useStudyClock } from "./notebook/hooks/useStudyClock";
import { WordCardBack } from "./notebook/components/WordCardBack";
import {
  shortcutsAvailable,
  useKeyboardShortcuts,
} from "./notebook/hooks/useKeyboardShortcuts";
import { withArticle } from "./german";
import { usePhone } from "./notebook/mobile/phone";
import { serif } from "./notebook/styles";

export function WordReview({
  words,
  limit = null,
  disabled,
  onReview,
}: {
  words: Word[];
  // Most scheduled words to show today; null for no limit.
  limit?: number | null;
  disabled: boolean;
  onReview: (
    id: string,
    result: "again" | "hard" | "good",
    expected: Word["review"],
  ) => Promise<boolean>;
}) {
  const { phone } = usePhone();
  const [revealed, setRevealed] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [extra, setExtra] = useState(0);
  const now = useStudyClock();
  const queue = reviewQueue(words, now, limit === null ? null : limit + extra);
  const due = queue.cards;
  const current = due[0];
  const key = current
    ? JSON.stringify([current.id, current.review ?? null])
    : "";
  async function answer(result: "again" | "hard" | "good") {
    if (!current || disabled || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      if (await onReview(current.id, result, current.review)) setRevealed(null);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  const shown = !!current && revealed === key;
  useKeyboardShortcuts(
    !current
      ? {}
      : shown
        ? {
            "1": () => void answer("again"),
            "2": () => void answer("hard"),
            "3": () => void answer("good"),
          }
        : {
            Space: () => setRevealed(key),
            Enter: () => setRevealed(key),
          },
    !disabled && !saving,
  );
  return (
    <View style={phone ? { gap: 12 } : styles.panel}>
      {!phone && <Text style={styles.title}>Kelime tekrarı</Text>}
      <Text style={styles.hint}>
        {due.length} kelime tekrar bekliyor. Anlamı kayıtlı kelimeler burada
        sırayla görünür.
        {queue.waiting > 0 &&
          ` Günlük sınır nedeniyle ${queue.waiting} kelime sonraya kaldı; en çok unutulanlar önce gelir.`}
      </Text>
      {current ? (
        <View style={styles.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text
              style={[
                styles.word,
                phone && { fontFamily: serif, flexShrink: 1 },
              ]}
            >
              {withArticle(current)}
            </Text>
            <SpeakButton text={withArticle(current)} />
          </View>
          {revealed !== key ? (
            <Pressable
              style={styles.button}
              accessibilityRole="button"
              onPress={() => setRevealed(key)}
            >
              <Text style={styles.buttonText}>Anlamı göster</Text>
            </Pressable>
          ) : (
            <>
              <WordCardBack word={current} showWord={false} />
              {shortcutsAvailable && !phone && (
                <Text style={styles.hint}>
                  Kısayollar: 1 Tekrar · 2 Zorlandım · 3 Bildim
                </Text>
              )}
              <View style={styles.actions}>
                {(
                  [
                    ["again", "Tekrar"],
                    ["hard", "Zorlandım"],
                    ["good", "Bildim"],
                  ] as const
                ).map(([result, label]) => (
                  <Pressable
                    key={result}
                    disabled={disabled || saving}
                    accessibilityRole="button"
                    style={styles.button}
                    onPress={() => {
                      void answer(result);
                    }}
                  >
                    <Text style={styles.buttonText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </View>
      ) : queue.waiting > 0 ? (
        <>
          <Text style={styles.hint}>
            Bugünkü tekrar sınırına ulaştın. {queue.waiting} kelime sıranı
            bekliyor; en çok unutulanlar yarın ilk gelir.
          </Text>
          <Pressable
            style={styles.button}
            accessibilityRole="button"
            onPress={() => setExtra((value) => value + 10)}
          >
            <Text style={styles.buttonText}>10 tekrar daha çalış</Text>
          </Pressable>
        </>
      ) : (
        <Text style={styles.hint}>
          Şimdilik tekrar edilecek kelime yok. Yeni kelimeler eklediğinde veya
          tekrar zamanı geldiğinde burada görünür.
        </Text>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    padding: 22,
    backgroundColor: theme.surface,
    borderColor: theme.line,
    borderWidth: 1,
    borderRadius: 14,
    gap: 12,
  },
  title: { fontSize: 23, fontWeight: "700", color: theme.ink },
  hint: { fontSize: 15, lineHeight: 23, color: theme.muted },
  card: {
    padding: 24,
    borderRadius: 12,
    backgroundColor: theme.accentSoft,
    gap: 16,
  },
  word: { fontSize: 30, color: theme.ink, fontWeight: "600" },
  meaning: { fontSize: 21, color: theme.accent },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  button: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: theme.accent,
  },
  buttonText: { color: theme.onAccent, fontWeight: "600" },
});
