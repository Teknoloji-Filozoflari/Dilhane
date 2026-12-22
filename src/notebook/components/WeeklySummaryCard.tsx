import { Text, View } from "react-native";
import type { WeeklySummary } from "../../study-insights";
import { metric } from "./metric";
import { styles } from "../styles";

const signed = (value: number) =>
  value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "±0";
// "Geçen hafta aynı günlerde: 40 (+8)" for plain counts.
const versus = (now: number, before: number) =>
  `Geçen hafta aynı günlerde: ${before} (${signed(now - before)}).`;

// This week so far against the same weekdays of the week before, so a
// Wednesday is never set against a full week.
export function WeeklySummaryCard({ summary }: { summary: WeeklySummary }) {
  const { current, previous, previousFull, elapsed } = summary;
  const points =
    current.percent !== null && previous.percent !== null
      ? current.percent - previous.percent
      : null;
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.hint}>
        {summary.week} haftası · Pazartesi’den bugüne {elapsed} gün.
        Karşılaştırma geçen haftanın aynı günlerine göredir. Geçen haftanın
        tamamı: {previousFull.activeDays} gün, {previousFull.learned} ilk
        öğrenme, {previousFull.reviews} tekrar.
      </Text>
      <View style={[styles.actions, { alignItems: "stretch" }]}>
        {metric(
          "Haftalık özet: çalışılan gün",
          `${current.activeDays} / ${elapsed}`,
          `Kayıtlı çalışması olan gün. ${versus(current.activeDays, previous.activeDays)}`,
        )}
        {metric(
          "Haftalık özet: ilk öğrenilen",
          String(current.learned),
          `İlk öğrenmesi kaydedilen kelime ve ifade. ${versus(current.learned, previous.learned)}`,
        )}
        {metric(
          "Haftalık özet: tekrar",
          String(current.reviews),
          `${current.reviewsRight} başarılı tekrar. ${versus(current.reviews, previous.reviews)}`,
        )}
        {metric(
          "Haftalık özet: cevap başarısı",
          current.percent === null
            ? "Henüz veri yok"
            : `%${current.percent} · ${current.right}/${current.answers}`,
          previous.percent === null
            ? "Geçen hafta aynı günlerde karşılaştırılacak kayıt yok."
            : `Geçen hafta aynı günlerde: %${previous.percent}${
                points === null
                  ? "."
                  : ` (${points > 0 ? "+" : points < 0 ? "−" : "±"}${Math.abs(points)} puan).`
              }`,
        )}
      </View>
    </View>
  );
}
