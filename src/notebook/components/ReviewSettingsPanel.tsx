import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { MAX_DAILY_REVIEW_LIMIT } from "../../daily-study";
import { DEFAULT_RETENTION, intervalScale } from "../../fsrs";
import {
  fitWeights,
  historySize,
  reviewSequences,
  type FitResult,
} from "../../fsrs-optimizer";
import { calendarDay } from "../../memorization";
import type { Notebook } from "../../model";
import { theme } from "../../theme";
import { useStudyPreferences } from "../hooks/useStudyPreferences";
import { errorMessage, type Persist } from "../types";
import { Button, Choices, Field } from "./ui";

type Finished = Exclude<FitResult, { status: "cancelled" }>;
type Phase =
  | { kind: "idle" }
  | { kind: "running"; progress: number }
  | { kind: "result"; result: Finished };

const RETENTION = [
  { value: 0.8, label: "%80" },
  { value: 0.85, label: "%85" },
  { value: DEFAULT_RETENTION, label: "%90 · önerilen" },
  { value: 0.93, label: "%93" },
  { value: 0.95, label: "%95" },
];
const percent = (value: number) => `%${Math.round(value * 100)}`;
const loss = (value: number) =>
  value.toLocaleString("tr-TR", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function scaleText(retention: number) {
  const scale = intervalScale(retention);
  if (Math.abs(scale - 1) < 0.02)
    return "Önerilen değer: tekrar aralıkları değişmez.";
  const times = (scale > 1 ? scale : 1 / scale).toLocaleString("tr-TR", {
    maximumFractionDigits: 1,
  });
  return `Tekrar aralıkları %90'a göre yaklaşık ${times} kat ${scale > 1 ? "uzar" : "kısalır"}.`;
}

export function ReviewSettingsPanel({
  data,
  now,
  disabled,
  persist,
}: {
  data: Notebook;
  now: number;
  disabled: boolean;
  persist: Persist;
}) {
  const prefs = data.studyPreferences;
  const retention = prefs?.desiredRetention ?? DEFAULT_RETENTION;
  const stored = prefs?.dailyReviewLimit;
  const { save, message, error, setMessage, setError } = useStudyPreferences(
    data,
    persist,
    disabled,
  );
  const [limit, setLimit] = useState(
    stored === undefined ? "" : String(stored),
  );
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const running = useRef<AbortController | null>(null);
  useEffect(() => {
    setLimit(stored === undefined ? "" : String(stored));
  }, [stored]);
  // A fit still running when the screen closes is stopped.
  useEffect(() => () => running.current?.abort(), []);
  const history = useMemo(
    () => historySize(reviewSequences(data.words)),
    [data.words],
  );
  const options = RETENTION.some((item) => item.value === retention)
    ? RETENTION
    : [...RETENTION, { value: retention, label: percent(retention) }].sort(
        (a, b) => a.value - b.value,
      );

  async function saveLimit() {
    const text = limit.trim();
    if (text && !/^\d{1,4}$/.test(text)) {
      setMessage("");
      setError(`1–${MAX_DAILY_REVIEW_LIMIT} arasında bir tam sayı yaz.`);
      return;
    }
    const value = text ? Number(text) : null;
    await save(
      { dailyReviewLimit: value },
      value === null
        ? "Günlük tekrar sınırı kaldırıldı."
        : `Günlük tekrar sınırı ${value} olarak kaydedildi.`,
    );
  }
  async function optimise() {
    const controller = new AbortController();
    running.current = controller;
    setMessage("");
    setError("");
    setPhase({ kind: "running", progress: 0 });
    try {
      const result = await fitWeights(reviewSequences(data.words), {
        signal: controller.signal,
        onProgress: (progress) =>
          setPhase((current) =>
            current.kind === "running"
              ? { kind: "running", progress }
              : current,
          ),
      });
      if (controller.signal.aborted || result.status === "cancelled") return;
      setPhase({ kind: "result", result });
    } catch (problem) {
      if (controller.signal.aborted) return;
      setError(errorMessage(problem));
      setPhase({ kind: "idle" });
    } finally {
      if (running.current === controller) running.current = null;
    }
  }
  function cancel() {
    running.current?.abort();
    running.current = null;
    setPhase({ kind: "idle" });
  }
  async function apply(
    result: Extract<Finished, { status: "done" }>,
  ): Promise<void> {
    const saved = await save(
      {
        fsrsWeights: result.weights,
        fsrsFit: {
          day: calendarDay(new Date(now)),
          reviews: result.reviews,
          cards: result.cards,
          before: result.before.loss,
          after: result.after.loss,
        },
      },
      "Kişisel parametreler uygulandı. Bundan sonraki cevaplardan hesaplanan tekrar günleri bunları kullanır.",
    );
    if (saved) setPhase({ kind: "idle" });
  }

  const fit = prefs?.fsrsFit;
  return (
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.title}>
        Tekrar ayarların
      </Text>
      <Text style={s.hint}>
        Bu ayarlar yalnızca bundan sonra verdiğin cevaplarla hesaplanan tekrar
        günlerini etkiler; mevcut tarihler yerinde kalır.
      </Text>

      <Text style={s.subtitle}>Hedef hatırlama oranı</Text>
      <Choices
        label="Hedef hatırlama oranı"
        value={retention}
        options={options}
        disabled={disabled}
        onChange={(value) => {
          void save(
            { desiredRetention: value === DEFAULT_RETENTION ? null : value },
            `Hedef hatırlama oranı ${percent(value)} olarak kaydedildi.`,
          );
        }}
      />
      <Text style={s.hint}>
        Bir kelimeyi tekrar ettiğinde onu hatırlama ihtimalin yaklaşık bu kadar
        olacak şekilde gün verilir. {scaleText(retention)}
      </Text>

      <Text style={s.subtitle}>Günlük tekrar sınırı</Text>
      <Text style={s.hint}>
        Zamanı gelen kelime sayısı bu sınırı aşarsa en çok unutulanlar önce
        gelir, kalanlar sonraki günleri bekler. Yeni kelime hedefinden ayrıdır.
      </Text>
      <Field
        label="Günlük tekrar sınırı"
        value={limit}
        onChange={(value) => {
          setLimit(value);
          setMessage("");
          setError("");
        }}
        placeholder={`Boş bırak: sınırsız (1–${MAX_DAILY_REVIEW_LIMIT})`}
        plain
      />
      <View style={s.row}>
        <Button
          disabled={disabled}
          onPress={() => {
            void saveLimit();
          }}
        >
          Sınırı kaydet
        </Button>
        {stored !== undefined && (
          <Button
            secondary
            disabled={disabled}
            onPress={() => {
              setLimit("");
              void save(
                { dailyReviewLimit: null },
                "Günlük tekrar sınırı kaldırıldı.",
              );
            }}
          >
            Sınırsız yap
          </Button>
        )}
      </View>

      <Text style={s.subtitle}>Parametreleri cevaplarına göre uyarla</Text>
      <Text style={s.hint}>
        Zamanlayıcı, bir kelimeyi ne kadar süre hatırlayacağını bir modelle
        tahmin eder. Yeterince cevap biriktiğinde bu modelin sayılarını kendi
        cevaplarına göre ayarlayabilirsin. Hesap bu cihazda yapılır; hiçbir veri
        dışarı gönderilmez. Kelimelerin beşte biri hesaptan ayrı tutulur ve yeni
        sayılar yalnızca bu kelimelerde de belirgin biçimde daha iyi tahmin
        ediyorsa önerilir.
      </Text>
      <Text style={s.hint}>
        {`Kullanılabilir geçmiş: ${history.reviews} tekrar, ${history.cards} kelime.`}
      </Text>
      {prefs?.fsrsWeights && (
        <View style={s.box}>
          <Text accessibilityLiveRegion="polite" style={s.hint}>
            {fit
              ? `Kişisel parametreler kullanılıyor. ${dayLabel(fit.day)} tarihinde ${fit.reviews} tekrar ve ${fit.cards} kelime üzerinden ayarlandı; ayrı tutulan kelimelerde tahmin hatası ${loss(fit.before)} → ${loss(fit.after)}.`
              : "Kişisel parametreler kullanılıyor."}
          </Text>
          <View style={s.row}>
            <Button
              secondary
              disabled={disabled}
              onPress={() => {
                void save(
                  { fsrsWeights: null, fsrsFit: null },
                  "Varsayılan parametrelere dönüldü.",
                );
              }}
            >
              Varsayılana dön
            </Button>
          </View>
        </View>
      )}
      {phase.kind === "idle" && (
        <View style={s.row}>
          <Button
            secondary
            disabled={disabled}
            onPress={() => {
              void optimise();
            }}
          >
            Parametreleri eniyile
          </Button>
        </View>
      )}
      {phase.kind === "running" && (
        <View style={s.box}>
          <Text style={s.hint}>
            {`Hesaplanıyor… %${Math.round(phase.progress * 100)}`}
          </Text>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Parametre hesabı ilerlemesi"
            accessibilityValue={{
              min: 0,
              max: 100,
              now: Math.round(phase.progress * 100),
            }}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(phase.progress * 100)}
            style={s.track}
          >
            <View
              style={[
                s.fill,
                { width: `${Math.round(phase.progress * 100)}%` },
              ]}
            />
          </View>
          <View style={s.row}>
            <Button secondary onPress={cancel}>
              Hesabı iptal et
            </Button>
          </View>
        </View>
      )}
      {phase.kind === "result" && (
        <View style={s.box}>
          {phase.result.status === "too-few" ? (
            <>
              <Text accessibilityLiveRegion="polite" style={s.hint}>
                {`Henüz yeterli geçmiş yok: ${phase.result.reviews} tekrar ve ${phase.result.cards} kelime kaydı var; en az ${phase.result.neededReviews} tekrar ve ${phase.result.neededCards} kelime gerekiyor. Tekrar et alanında çalıştıkça birikir.`}
              </Text>
              <View style={s.row}>
                <Button secondary onPress={() => setPhase({ kind: "idle" })}>
                  Tamam
                </Button>
              </View>
            </>
          ) : phase.result.improved ? (
            <>
              <Text accessibilityLiveRegion="polite" style={s.hint}>
                {`Ayarlanan parametreler, hesapta kullanılmayan ayrı kelimelerde tahmin hatasını ${loss(phase.result.before.loss)} → ${loss(phase.result.after.loss)} düşürdü (%${(((phase.result.before.loss - phase.result.after.loss) / phase.result.before.loss) * 100).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} daha iyi). Hata ne kadar düşükse, “hatırlarsın / unutursun” tahmini cevaplarınla o kadar uyumludur.`}
                {phase.result.truncated
                  ? " Hesap zaman sınırına ulaştığı için tam yakınsamamış olabilir."
                  : ""}
              </Text>
              <View style={s.row}>
                <Button
                  disabled={disabled}
                  onPress={() => {
                    if (phase.result.status === "done")
                      void apply(phase.result);
                  }}
                >
                  Parametreleri uygula
                </Button>
                <Button secondary onPress={() => setPhase({ kind: "idle" })}>
                  Vazgeç
                </Button>
              </View>
            </>
          ) : (
            <>
              <Text accessibilityLiveRegion="polite" style={s.hint}>
                {`Varsayılan parametreler cevaplarına zaten iyi uyuyor: ayarlanan sayılar, hesapta kullanılmayan ayrı kelimelerde belirgin bir fayda sağlamadı; bu yüzden bir şey değiştirmedim (tahmin hatası: varsayılan ${loss(phase.result.before.loss)}, ayarlanan ${loss(phase.result.after.loss)}).`}
                {phase.result.truncated
                  ? " Hesap zaman sınırına ulaştı; daha sonra yeniden deneyebilirsin."
                  : ""}
              </Text>
              <View style={s.row}>
                <Button secondary onPress={() => setPhase({ kind: "idle" })}>
                  Tamam
                </Button>
              </View>
            </>
          )}
        </View>
      )}

      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={s.accent}>
          {message}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    padding: 22,
    borderRadius: 18,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    gap: 14,
  },
  box: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  title: { color: theme.ink, fontSize: 21, lineHeight: 28, fontWeight: "600" },
  subtitle: {
    color: theme.ink,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600",
    marginTop: 6,
  },
  hint: { color: theme.muted, fontSize: 14, lineHeight: 22 },
  accent: { color: theme.accent, fontSize: 14 },
  error: { color: theme.danger, fontSize: 14 },
  track: {
    height: 10,
    backgroundColor: theme.accentSoft,
    borderRadius: 5,
    overflow: "hidden",
  },
  fill: { height: 10, backgroundColor: theme.accent, borderRadius: 5 },
});
