import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spreadBacklog, type CatchUp } from "../../catch-up";
import { updateStudyPreferences } from "../../daily-study";
import type { Notebook } from "../../model";
import { theme } from "../../theme";
import { errorMessage, type Persist } from "../types";
import { Button, Choices } from "./ui";

// From this many words a day or more late the card is offered.
const BEHIND = 10;
const PER_DAY = [10, 20, 30, 50].map((value) => ({
  value,
  label: `Günde ${value}`,
}));

export function CatchUpPanel({
  data,
  now,
  overdue,
  oldestDays,
  disabled,
  persist,
}: {
  data: Notebook;
  now: number;
  overdue: number;
  oldestDays: number;
  disabled: boolean;
  persist: Persist;
}) {
  const [perDay, setPerDay] = useState(
    data.studyPreferences?.dailyReviewLimit ?? 20,
  );
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // What spreading would do now, so the person sees it before agreeing.
  const preview = useMemo(() => {
    try {
      const { moved, days, today } = spreadBacklog(data.words, now, perDay);
      return { moved, days, today, problem: "" };
    } catch (problem) {
      return { moved: 0, days: 0, today: 0, problem: errorMessage(problem) };
    }
  }, [data.words, now, perDay]);

  async function spread() {
    if (working || disabled) return;
    setWorking(true);
    setError("");
    setMessage("");
    const outcome: { value?: CatchUp } = {};
    try {
      const saved = await persist((current) => {
        outcome.value = spreadBacklog(current.words, Date.now(), perDay);
        return {
          ...current,
          words: outcome.value.words,
          studyPreferences: updateStudyPreferences(current.studyPreferences, {
            dailyReviewLimit: perDay,
          }),
        };
      });
      if (saved && outcome.value)
        setMessage(
          `${outcome.value.moved} kelimenin tekrar günü ileri alındı; ` +
            `bugün ${outcome.value.today} kelime seni bekliyor. ` +
            `Günlük tekrar sınırın ${perDay} oldu.`,
        );
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setWorking(false);
      setConfirming(false);
    }
  }

  // Once spread there may be little left behind, but what happened stays
  // visible until the person leaves the screen.
  if (overdue < BEHIND && !message && !error) return null;
  return (
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.title}>
        Geride mi kaldın?
      </Text>
      <Text style={s.hint}>
        {`${overdue} kelimenin tekrar tarihi bir günden fazla geçmiş; en eskisi ${oldestDays} gün önce gelmişti. `}
        Hepsini bir günde çözmeye çalışmak yerine günlere yayabilirsin: en çok
        unutulanlar önce gelir. Kelimelerin hafıza bilgisi değişmez, yalnız
        tekrar günleri ileri alınır.
      </Text>
      <Choices
        label="Günde kaç kelime çalışmak istersin?"
        value={perDay}
        options={PER_DAY}
        disabled={disabled || working}
        onChange={(value) => {
          setPerDay(value);
          setConfirming(false);
          setMessage("");
          setError("");
        }}
      />
      {preview.problem ? (
        <Text accessibilityRole="alert" style={s.error}>
          {preview.problem}
        </Text>
      ) : preview.moved ? (
        <Text style={s.hint}>
          {`Bugün ${preview.today} kelime çalışırsın; kalan ${preview.moved} kelime sonraki ${preview.days} güne dağıtılır.`}
        </Text>
      ) : (
        <Text style={s.hint}>
          Bu hızla bugünkü kelimelerin hepsini bitirebilirsin; yaymaya gerek
          yok.
        </Text>
      )}
      {confirming ? (
        <View style={s.confirm}>
          <Text style={s.hint}>
            {`${preview.moved} kelimenin tekrar günü ileri alınacak ve günlük tekrar sınırın ${perDay} olacak (Tekrar ayarlarından değiştirebilirsin). Gerekirse yedekten ya da Otomatik kopyalar bölümünden önceki duruma dönebilirsin.`}
          </Text>
          <View style={s.row}>
            <Button
              disabled={disabled || working}
              onPress={() => {
                void spread();
              }}
            >
              Evet, yay
            </Button>
            <Button
              secondary
              disabled={working}
              onPress={() => setConfirming(false)}
            >
              Vazgeç
            </Button>
          </View>
        </View>
      ) : (
        <View style={s.row}>
          <Button
            disabled={disabled || working || !preview.moved}
            onPress={() => {
              setMessage("");
              setError("");
              setConfirming(true);
            }}
          >
            Yığılmayı günlere yay
          </Button>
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
  confirm: {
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
  hint: { color: theme.muted, fontSize: 14, lineHeight: 22 },
  accent: { color: theme.accent, fontSize: 14 },
  error: { color: theme.danger, fontSize: 14 },
});
