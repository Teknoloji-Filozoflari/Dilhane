import { useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { gradeDictation, type DictationToken } from "../../dictation";
import type { Word } from "../../model";
import { speak } from "../../speech";
import { theme } from "../../theme";
import { useLanguage } from "../language";
import { usePhone } from "../mobile/phone";
import { clozeExamples } from "../../word-practice";
import {
  shortcutsAvailable,
  useKeyboardShortcuts,
} from "../hooks/useKeyboardShortcuts";
import type { PracticeOutcome } from "../services/practice";
import { Button } from "./ui";
import { WordCardBack } from "./WordCardBack";

const MARK: Record<DictationToken["status"], string> = {
  correct: "✓",
  close: "≈",
  wrong: "✗",
  missing: "–",
};
const SAYS: Record<DictationToken["status"], string> = {
  correct: "doğru",
  close: "yazımı yakın",
  wrong: "yanlış",
  missing: "yazılmadı",
};

// One sentence that contains the word is read aloud; the learner types it.
export function DictationCard({
  word,
  disabled,
  onAnswer,
}: {
  word: Word;
  disabled: boolean;
  onAnswer: (outcome: PracticeOutcome) => Promise<boolean>;
}) {
  const language = useLanguage();
  const { phone } = usePhone();
  const sentences = clozeExamples(word);
  const [index, setIndex] = useState(0);
  const sentence = sentences[index] ?? null;
  const [typed, setTyped] = useState("");
  const [graded, setGraded] = useState<ReturnType<
    typeof gradeDictation
  > | null>(null);
  const [listened, setListened] = useState(0);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const ready = !disabled && !saving;
  async function commit(outcome: PracticeOutcome) {
    if (disabled || lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      await onAnswer(outcome);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  useKeyboardShortcuts(
    !graded
      ? {}
      : graded.evaluation === "incorrect"
        ? { "1": () => void commit("again") }
        : {
            "1": () => void commit("again"),
            "2": () => void commit("hard"),
            "3": () => void commit("good"),
          },
    ready,
  );
  if (!sentence) return null;
  const listen = (rate: number) => {
    speak(sentence.original, rate, language.locale);
    setListened((count) => count + 1);
  };
  const check = () => {
    if (typed.trim() && !disabled)
      setGraded(gradeDictation(word, sentence.original, typed, language.code));
  };
  return (
    <View style={s.panel}>
      <Text style={s.hint}>
        Cümleyi dinle ve duyduğunu yaz. Büyük/küçük harf ve noktalama
        değerlendirilmez
        {language.code === "en"
          ? "; “3” ile “three” aynı sayılır."
          : language.code === "de"
            ? "; “ä” yerine “ae”, “ß” yerine “ss” yazabilirsin."
            : "."}
      </Text>
      {!graded && sentences.length > 1 && (
        <View style={s.row}>
          {sentences.map((item, position) => (
            <Button
              key={position}
              small
              secondary={position !== index}
              onPress={() => {
                setIndex(position);
                setTyped("");
                setListened(0);
              }}
            >{`Cümle ${position + 1}${item.source ? ` · ${item.source}` : ""}`}</Button>
          ))}
        </View>
      )}
      <View style={s.row}>
        <Button onPress={() => listen(0.9)}>▶ Cümleyi dinle</Button>
        <Button secondary onPress={() => listen(0.6)}>
          Yavaş dinle
        </Button>
      </View>
      {!graded ? (
        <>
          <TextInput
            accessibilityLabel="Duyduğun cümle"
            placeholder="Duyduğun cümleyi yaz…"
            value={typed}
            onChangeText={setTyped}
            editable={!disabled}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            maxLength={500}
            style={s.input}
            onSubmitEditing={check}
          />
          <Button disabled={disabled || !typed.trim()} onPress={check}>
            Cevabı kontrol et
          </Button>
        </>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite" style={s.feedback}>
            {graded.evaluation === "correct"
              ? "Doğru: kelimeyi ve cümlenin büyük kısmını doğru duydun."
              : graded.target === "close"
                ? "Kelimeyi neredeyse doğru yazdın; yazımını kontrol et ve kendin değerlendir."
                : graded.evaluation === "uncertain"
                  ? "Kelimeyi doğru yazdın ama cümlenin geri kalanında eksikler var. Kendin değerlendir."
                  : "Bu kelimeyi duyamadın. Doğru cümleyi aşağıda görebilirsin."}
          </Text>
          <Text style={s.hint}>
            {`Doğruluk: %${Math.round(graded.result.accuracy * 100)} · ${listened} kez dinledin`}
          </Text>
          <View accessibilityLabel="Cümle karşılaştırması" style={s.words}>
            {graded.result.tokens.map((token, position) => (
              <Text
                key={position}
                accessibilityLabel={`${token.expected}: ${SAYS[token.status]}${
                  token.typed && token.status !== "correct"
                    ? `, yazdığın: ${token.typed}`
                    : ""
                }`}
                style={[s.token, s[token.status]]}
              >
                {`${MARK[token.status]} ${token.expected}${
                  token.typed && token.status !== "correct"
                    ? ` (${token.typed})`
                    : ""
                }`}
              </Text>
            ))}
          </View>
          {graded.result.extra.length > 0 && (
            <Text style={s.hint}>
              {`Fazladan yazdıkların: ${graded.result.extra.join(", ")}`}
            </Text>
          )}
          {sentence.original !== word.example && (
            <>
              <Text selectable style={s.sentence}>
                {sentence.original}
              </Text>
              {!!sentence.translation && (
                <Text selectable style={s.hint}>
                  {sentence.translation}
                </Text>
              )}
            </>
          )}
          {!!sentence.meaning && (
            <Text style={s.hint}>Bu cümledeki anlam: {sentence.meaning}</Text>
          )}
          <WordCardBack word={word} />
          <Text style={s.hint}>
            {word.memorization
              ? "Duyamadığın kelime beklemeye devam eder. Duyduysan bu ezber adımı bir kez kaydedilir."
              : "Cevabını kaydettiğinde mevcut Tekrar et aralığı uygulanır."}
          </Text>
          {shortcutsAvailable && !phone && (
            <Text style={s.hint}>
              {graded.evaluation === "incorrect"
                ? "Kısayol: 1 sonraki karta geçer."
                : "Kısayollar: 1 Hatırlamadım · 2 Zorlandım · 3 Hatırladım"}
            </Text>
          )}
          {graded.evaluation === "incorrect" ? (
            <Button
              disabled={disabled || saving}
              onPress={() => {
                void commit("again");
              }}
            >
              Yanlışı öğrendim · Sonraki kart
            </Button>
          ) : (
            <View style={s.row}>
              <Button
                secondary
                disabled={disabled || saving}
                onPress={() => {
                  void commit("again");
                }}
              >
                Hatırlamadım · Sonraki kart
              </Button>
              <Button
                secondary
                disabled={disabled || saving}
                onPress={() => {
                  void commit("hard");
                }}
              >
                Zorlandım · Kaydet
              </Button>
              <Button
                disabled={disabled || saving}
                onPress={() => {
                  void commit("good");
                }}
              >
                Hatırladım · Kaydet
              </Button>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    padding: 22,
    gap: 16,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 18,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  words: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  token: {
    fontSize: 17,
    lineHeight: 24,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    overflow: "hidden",
  },
  correct: { color: theme.accent, backgroundColor: theme.accentSoft },
  close: { color: theme.warningInk, backgroundColor: theme.background },
  wrong: { color: theme.danger, backgroundColor: theme.background },
  missing: { color: theme.danger, backgroundColor: theme.background },
  hint: { fontSize: 14, lineHeight: 22, color: theme.muted },
  sentence: { fontSize: 20, lineHeight: 30, color: theme.ink },
  feedback: {
    fontSize: 17,
    lineHeight: 25,
    color: theme.accent,
    fontWeight: "600",
  },
  input: {
    minHeight: 52,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 10,
    backgroundColor: theme.background,
    fontSize: 18,
    color: theme.ink,
  },
});
