import React, { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { theme as t } from "../theme";
import { correct, score, type ExamAttempt } from "../exams";
import { Action, Input, clock, s } from "./shared";

export function ExamSession({
  attempt: a,
  disabled,
  onUpdate,
  onExit,
  onRepeat,
}: {
  attempt: ExamAttempt;
  disabled: boolean;
  onUpdate: (patch: Partial<ExamAttempt>) => Promise<boolean>;
  onExit: () => void;
  onRepeat: () => void;
}) {
  const [position, setPosition] = useState(a.position);
  const [elapsed, setElapsed] = useState(a.elapsed);
  const [textAnswer, setTextAnswer] = useState(
    a.answers[a.test.questions[a.position].id] ?? "",
  );
  const [finishConfirm, setFinishConfirm] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const started = useRef(Date.now());
  const initialElapsed = useRef(a.elapsed);
  const nowElapsed = () =>
    initialElapsed.current + Math.floor((Date.now() - started.current) / 1000);
  const lastCheckpoint = useRef(a.elapsed);
  useEffect(() => {
    if (a.finished) return;
    const timer = setInterval(() => setElapsed(nowElapsed()), 1000);
    return () => clearInterval(timer);
  }, [a.finished]);
  useEffect(() => {
    if (a.finished || disabled) return;
    if (a.mode === "exam" && a.test.minutes && elapsed >= a.test.minutes * 60) {
      void onUpdate({ elapsed, finished: true });
      return;
    }
    if (elapsed - lastCheckpoint.current >= 15) {
      lastCheckpoint.current = elapsed;
      void onUpdate({ elapsed });
    }
    // Runs once per elapsed second on purpose; the attempt and the callback
    // are read fresh each time but must not restart the checkpoint cadence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, disabled, a.finished]);
  const q = a.test.questions[position],
    answer = a.answers[q.id] ?? "",
    result = score(a);
  function navigate(next: number) {
    setPosition(next);
    setTextAnswer(a.answers[a.test.questions[next].id] ?? "");
    if (!a.finished) void onUpdate({ position: next, elapsed: nowElapsed() });
  }
  async function answerQuestion(value: string) {
    if (
      await onUpdate({
        answers: { ...a.answers, [q.id]: value },
        position,
        elapsed: nowElapsed(),
      })
    )
      setRevealed((current) => ({ ...current, [q.id]: true }));
  }
  const showAnswer = a.finished || (a.mode === "study" && revealed[q.id]);
  return (
    <View style={s.container}>
      <View style={s.between}>
        <Action
          label="← Testlere dön"
          disabled={disabled}
          onPress={() => {
            if (a.finished) onExit();
            else
              void onUpdate({ elapsed: nowElapsed(), position }).then((ok) => {
                if (ok) onExit();
              });
          }}
        />
        <Text style={s.tag}>
          {a.finished
            ? "SONUÇ"
            : a.mode === "study"
              ? "ÇALIŞMA MODU"
              : "DENEME MODU"}
        </Text>
      </View>
      <Text style={s.heading}>{a.test.title}</Text>
      {a.finished ? (
        <View style={s.result}>
          <Text style={s.title}>
            {result.right} doğru · {result.wrong} yanlış · {result.blank} boş
          </Text>
          <Text style={s.muted}>
            Başarı: %{Math.round((result.right / result.total) * 100)} · Süre:{" "}
            {clock(a.elapsed)}
          </Text>
          <Text style={s.muted}>
            Bu çalışma sonucu resmî sınav puanı veya IELTS bandı değildir.
          </Text>
          {result.wrong + result.blank > 0 && (
            <Action
              label="Yanlışları tekrar et"
              disabled={disabled}
              onPress={onRepeat}
            />
          )}
        </View>
      ) : (
        <View style={s.between}>
          <Text style={s.muted}>
            {Object.values(a.answers).filter(Boolean).length} /{" "}
            {a.test.questions.length} cevaplandı · Cevaplar dosyaya kaydedilir.
          </Text>
          <Text style={s.title}>
            {a.mode === "exam" && a.test.minutes
              ? `Kalan ${clock(Math.max(0, a.test.minutes * 60 - elapsed))}`
              : clock(elapsed)}
          </Text>
        </View>
      )}
      <View style={s.row}>
        {a.test.questions.map((question, index) => (
          <Pressable
            key={question.id}
            accessibilityRole="button"
            accessibilityLabel={`Soru ${index + 1}`}
            disabled={disabled}
            onPress={() => navigate(index)}
            style={[
              s.number,
              !!a.answers[question.id] && { backgroundColor: t.successSoft },
              a.flags.includes(question.id) && { borderColor: t.amberInk },
              position === index && { borderColor: t.accent, borderWidth: 2 },
            ]}
          >
            <Text style={s.buttonText}>
              {index + 1}
              {a.flags.includes(question.id) ? " ⚑" : ""}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={s.card}>
        <View style={s.between}>
          <Text style={s.tag}>
            SORU {position + 1} / {a.test.questions.length}
          </Text>
          {!a.finished && (
            <Action
              label={
                a.flags.includes(q.id) ? "⚑ İşareti kaldır" : "Sonra bakacağım"
              }
              disabled={disabled}
              onPress={() => {
                void onUpdate({
                  flags: a.flags.includes(q.id)
                    ? a.flags.filter((id) => id !== q.id)
                    : [...a.flags, q.id],
                  elapsed: nowElapsed(),
                });
              }}
            />
          )}
        </View>
        {!!q.passage && (
          <View style={s.passage}>
            <Text selectable style={s.reading}>
              {q.passage}
            </Text>
          </View>
        )}
        <Text selectable style={s.reading}>
          {q.prompt}
        </Text>
        {q.kind === "choice" ? (
          q.options.map((option, index) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: answer === option }}
              aria-checked={answer === option}
              disabled={
                disabled || a.finished || (a.mode === "study" && showAnswer)
              }
              key={index}
              onPress={() => {
                void answerQuestion(option);
              }}
              style={[
                s.option,
                answer === option && {
                  borderColor: t.accent,
                  backgroundColor: t.accentSoft,
                },
                showAnswer &&
                  q.answer === option && {
                    borderColor: t.success,
                    backgroundColor: t.successSoft,
                  },
              ]}
            >
              <Text style={s.reading}>
                {String.fromCharCode(65 + index)}. {option}
              </Text>
            </Pressable>
          ))
        ) : (
          <>
            <Input
              label="Cevabın"
              value={a.finished ? answer : textAnswer}
              onChange={setTextAnswer}
            />
            {!a.finished && (
              <Action
                label="Cevabı kaydet"
                disabled={disabled}
                primary
                onPress={() => {
                  void answerQuestion(textAnswer);
                }}
              />
            )}
          </>
        )}
        {showAnswer && (
          <View style={s.result}>
            <Text style={s.title}>
              {correct(q, answer)
                ? "✓ Doğru"
                : answer
                  ? "Yanlış cevap"
                  : "Boş bırakıldı"}
            </Text>
            <Text selectable style={s.reading}>
              Doğru cevap: {q.answer}
            </Text>
            {!!q.explanation && (
              <Text selectable style={s.muted}>
                {q.explanation}
              </Text>
            )}
          </View>
        )}
        <View style={s.between}>
          <Action
            label="← Önceki"
            disabled={disabled || position === 0}
            onPress={() => navigate(position - 1)}
          />
          {position < a.test.questions.length - 1 ? (
            <Action
              label="Sonraki →"
              disabled={disabled}
              primary
              onPress={() => navigate(position + 1)}
            />
          ) : (
            !a.finished && (
              <Action
                label="Testi bitir"
                disabled={disabled}
                primary
                onPress={() => setFinishConfirm(true)}
              />
            )
          )}
        </View>
      </View>
      {!a.finished && position < a.test.questions.length - 1 && (
        <Action
          label="Testi bitir"
          disabled={disabled}
          onPress={() => setFinishConfirm(true)}
        />
      )}
      <Modal
        visible={finishConfirm}
        transparent
        onRequestClose={() => setFinishConfirm(false)}
      >
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.title}>Testi bitir?</Text>
            <Text style={s.muted}>
              {result.blank} boş sorunuz var. Kaydedilmemiş kısa cevabınız varsa
              önce cevabı kaydedin.
            </Text>
            <View style={s.row}>
              <Action
                label="Devam et"
                onPress={() => setFinishConfirm(false)}
              />
              <Action
                label="Bitir ve sonucu göster"
                disabled={disabled}
                primary
                onPress={() => {
                  void onUpdate({
                    finished: true,
                    elapsed: nowElapsed(),
                    position,
                  }).then((ok) => {
                    if (ok) setFinishConfirm(false);
                  });
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
