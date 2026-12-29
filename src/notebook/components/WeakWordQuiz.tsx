import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Word } from "../../model";
import { theme, rounded } from "../../theme";
import { buildWeakQuiz, type QuizQuestion } from "../../weak-quiz";
import { styles } from "../styles";
import { Button } from "./ui";
import { withArticle } from "../../german";

export function WeakWordQuiz({ weak, all }: { weak: Word[]; all: Word[] }) {
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const available = buildWeakQuiz(weak, all, { random: () => 0.5 }).length;
  function start() {
    setQuestions(buildWeakQuiz(weak, all));
    setIndex(0);
    setPicked(null);
    setScore(0);
  }
  if (!questions)
    return (
      <View style={{ gap: 8 }}>
        <Button
          secondary
          disabled={!available}
          onPress={start}
        >{`Zayıf kelimelerle mini sınav (${available} soru)`}</Button>
        <Text style={styles.hint}>
          {available
            ? "Çoktan seçmeli kısa bir tur. Tekrar tarihlerini değiştirmez."
            : "Mini sınav için sık unutulan bir kelime ve anlamı kayıtlı en az dört kart gerekli."}
        </Text>
      </View>
    );
  const question = questions[index];
  if (!question)
    return (
      <View style={[styles.quote, { gap: 10 }]}>
        <Text accessibilityRole="header" style={styles.label}>
          Mini sınav bitti: {score}/{questions.length} doğru
        </Text>
        <View style={styles.actions}>
          <Button secondary onPress={start}>
            Yeniden çöz
          </Button>
          <Button secondary onPress={() => setQuestions(null)}>
            Kapat
          </Button>
        </View>
      </View>
    );
  return (
    <View style={[styles.quote, { gap: 10 }]}>
      <Text style={styles.meta}>
        Soru {index + 1}/{questions.length} · Doğru: {score}
      </Text>
      <Text accessibilityLabel="Mini sınav sorusu" style={styles.h2}>
        {withArticle(question.word)}
      </Text>
      {question.options.map((option) => {
        const chosen = picked === option,
          correct = option === question.answer;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ disabled: picked !== null }}
            disabled={picked !== null}
            onPress={() => {
              setPicked(option);
              if (correct) setScore((value) => value + 1);
            }}
            style={[
              s.option,
              picked !== null && correct && s.correct,
              chosen && !correct && s.wrong,
            ]}
          >
            <Text style={styles.detailText}>{option}</Text>
          </Pressable>
        );
      })}
      {picked !== null && (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.hint}>
            {picked === question.answer
              ? "Doğru."
              : `Doğru cevap: ${question.answer}`}
          </Text>
          <Button
            onPress={() => {
              setIndex(index + 1);
              setPicked(null);
            }}
          >
            {index + 1 < questions.length ? "Sonraki soru" : "Sonucu gör"}
          </Button>
        </>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  option: {
    padding: 12,
    borderRadius: rounded(10),
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  correct: { borderColor: theme.success, backgroundColor: theme.successSoft },
  wrong: { borderColor: theme.danger, backgroundColor: theme.dangerSoft },
});
