import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { GERMAN_ARTICLES, withArticle } from "../../german";
import type { Word } from "../../model";
import { cardFrame, rounded, theme } from "../../theme";
import {
  articleOf,
  drillRound,
  drillWords,
  formCorrect,
  formQuestions,
  type DrillKind,
} from "../../word-drills";
import {
  shortcutsAvailable,
  useKeyboardShortcuts,
} from "../hooks/useKeyboardShortcuts";
import { useLanguage } from "../language";
import { usePhone } from "../mobile/phone";
import { ArticleWord } from "./ArticleWord";
import { SpeakButton } from "./SpeakButton";
import { Blank, Button } from "./ui";

// A round of articles or verb forms. A missed word comes back at the end of
// the round until it is known. Nothing is saved.
export function FormDrill({ words, kind }: { words: Word[]; kind: DrillKind }) {
  const { code } = useLanguage();
  const usable = drillWords(words, kind, code);
  const [round, setRound] = useState(() => drillRound(usable));
  const [queue, setQueue] = useState(round);
  const [missed, setMissed] = useState<string[]>([]);
  // Counts the answers, so a word that comes back is a new question.
  const [turn, setTurn] = useState(0);
  const byId = (ids: string[]) =>
    ids.flatMap((id) => usable.find((word) => word.id === id) ?? []);
  const waiting = byId(queue);
  const current = waiting[0];
  const mistakes = byId(missed);
  function start(ids: string[]) {
    setRound(ids);
    setQueue(ids);
    setMissed([]);
    setTurn(turn + 1);
  }
  function next(word: Word, correct: boolean) {
    const rest = queue.filter((id) => id !== word.id);
    setQueue(correct ? rest : [...rest, word.id]);
    if (!correct) setMissed([...new Set([...missed, word.id])]);
    setTurn(turn + 1);
  }
  if (!usable.length)
    return (
      <View style={s.panel}>
        <Blank
          title={
            kind === "article"
              ? "Artikeli kayıtlı isim yok"
              : "Hâlleri kayıtlı fiil yok"
          }
          description={
            kind === "article"
              ? "İsimleri artikeliyle ekle (der Bahnhof) veya kartı düzenleyip artikelini seç."
              : "Kelime türü fiil olan kartların hâlleri burada sorulur. Eksikse kartı düzenleyip yazabilirsin."
          }
        />
      </View>
    );
  return (
    <>
      <Text style={s.hint}>
        {usable.length} uygun kelime ·{" "}
        {current
          ? `bu turda ${waiting.length} kelime kaldı`
          : `${byId(round).length} kelime çalışıldı`}
      </Text>
      {current ? (
        <DrillCard
          key={turn}
          word={current}
          kind={kind}
          onNext={(correct) => next(current, correct)}
        />
      ) : (
        <View style={s.panel}>
          <Text accessibilityRole="header" style={s.feedback}>
            Tur bitti: {byId(round).length - mistakes.length} /{" "}
            {byId(round).length} ilk denemede doğru
          </Text>
          {!!mistakes.length && (
            <Text style={s.hint}>
              Bir daha bak:{" "}
              {mistakes
                .map((word) =>
                  kind === "article"
                    ? withArticle(word)
                    : [
                        word.word,
                        ...formQuestions(word, code).map((item) => item.answer),
                      ].join(" · "),
                )
                .join(", ")}
            </Text>
          )}
          <View style={s.row}>
            <Button onPress={() => start(drillRound(usable))}>Yeni tur</Button>
            {!!mistakes.length && (
              <Button secondary onPress={() => start(drillRound(mistakes))}>
                Yanlışları tekrarla
              </Button>
            )}
          </View>
        </View>
      )}
    </>
  );
}

function DrillCard({
  word,
  kind,
  onNext,
}: {
  word: Word;
  kind: DrillKind;
  onNext: (correct: boolean) => void;
}) {
  const { code } = useLanguage();
  const { phone } = usePhone();
  const questions = kind === "forms" ? formQuestions(word, code) : [];
  const [answers, setAnswers] = useState(["", ""]);
  const [result, setResult] = useState<boolean | null>(null);
  const complete = questions.every((_, i) => answers[i].trim());
  const choose = (article: string) => setResult(article === articleOf(word));
  const check = () => {
    if (complete)
      setResult(
        questions.every((item, i) =>
          formCorrect(answers[i], item.answer, code),
        ),
      );
  };
  useKeyboardShortcuts(
    result !== null
      ? { Enter: () => onNext(result), Space: () => onNext(result) }
      : kind === "article"
        ? {
            "1": () => choose(GERMAN_ARTICLES[0]),
            "2": () => choose(GERMAN_ARTICLES[1]),
            "3": () => choose(GERMAN_ARTICLES[2]),
          }
        : {},
  );
  return (
    <View style={s.panel}>
      {result === null && (
        <Text style={s.hint}>
          {kind === "article" ? "Artikelini seç." : "Fiilin hâllerini yaz."}
        </Text>
      )}
      <View style={[s.row, { alignItems: "center" }]}>
        <Text accessibilityLabel="Test sorusu" style={s.prompt}>
          {result !== null && kind === "article" ? (
            <ArticleWord name={withArticle(word)} article={articleOf(word)} />
          ) : (
            word.word
          )}
        </Text>
        {result !== null && (
          <SpeakButton
            text={
              kind === "article"
                ? withArticle(word)
                : [word.word, ...questions.map((item) => item.answer)].join(
                    ", ",
                  )
            }
          />
        )}
      </View>
      {!!word.meaning && <Text style={s.hint}>{word.meaning}</Text>}
      {result === null ? (
        kind === "article" ? (
          <>
            <View style={s.row}>
              {GERMAN_ARTICLES.map((article) => (
                <Button key={article} secondary onPress={() => choose(article)}>
                  {article}
                </Button>
              ))}
            </View>
            {shortcutsAvailable && !phone && (
              <Text style={s.hint}>Kısayollar: 1 der · 2 die · 3 das</Text>
            )}
          </>
        ) : (
          <>
            {questions.map((item, i) => (
              <View key={item.label} style={{ gap: 6 }}>
                <Text style={s.hint}>
                  {item.label}
                  {item.example ? ` · örnek: ${item.example}` : ""}
                </Text>
                <TextInput
                  accessibilityLabel={item.label}
                  value={answers[i]}
                  onChangeText={(text) =>
                    setAnswers(
                      answers.map((old, at) => (at === i ? text : old)),
                    )
                  }
                  onSubmitEditing={check}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  maxLength={100}
                  style={s.input}
                />
              </View>
            ))}
            <Button disabled={!complete} onPress={check}>
              Cevabı kontrol et
            </Button>
          </>
        )
      ) : (
        <>
          <Text
            accessibilityLiveRegion="polite"
            style={[
              s.feedback,
              { color: result ? theme.success : theme.danger },
            ]}
          >
            {result
              ? "Doğru cevap."
              : kind === "article"
                ? `Yanlış. Doğrusu: ${withArticle(word)}.`
                : "Tam olmadı. Doğrusu aşağıda."}
          </Text>
          {kind === "article" && !!word.noun?.plural && (
            <Text style={s.hint}>Çoğul: die {word.noun.plural}</Text>
          )}
          {questions.map((item, i) => (
            <Text key={item.label} style={s.hint}>
              {item.label}: {item.answer}
              {formCorrect(answers[i], item.answer, code)
                ? " ✓"
                : ` · senin cevabın: ${answers[i]}`}
            </Text>
          ))}
          <Button onPress={() => onNext(result)}>Sonraki kelime</Button>
          {!result && (
            <Text style={s.hint}>Bu kelime turun sonunda yeniden sorulur.</Text>
          )}
        </>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  panel: { ...cardFrame, padding: 22, gap: 16, borderRadius: rounded(18) },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  hint: { fontSize: 14, lineHeight: 22, color: theme.muted },
  prompt: {
    fontSize: 28,
    lineHeight: 38,
    color: theme.ink,
    fontWeight: "600",
    flexShrink: 1,
  },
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
    borderRadius: rounded(10),
    backgroundColor: theme.background,
    fontSize: 18,
    color: theme.ink,
  },
});
