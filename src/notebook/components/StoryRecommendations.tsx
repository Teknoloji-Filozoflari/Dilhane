import { useMemo } from "react";
import { Text, View } from "react-native";
import type { Notebook, Story } from "../../model";
import { calendarDay } from "../../memorization";
import {
  recommendStories,
  type Band,
  type Recommendation,
} from "../../story-recommendations";
import { Button } from "./ui";
import { styles } from "../styles";

const BAND_TEXT: Record<Band, string> = {
  easy: "Çok rahat okunur; az yeni kelime.",
  comfortable: "Tam uygun; yeni kelimeleri bağlamdan çıkarabilirsin.",
  stretch: "Biraz zorlayıcı; sözlükle okumak gerekebilir.",
  hard: "Şimdilik zor; önce daha çok kelime öğren.",
};
// Rounded down so the number never reads above the band it is judged by.
const percent = (row: Recommendation) => Math.floor(row.coverage.ratio * 100);

// Unread stories ranked by how much of their text the reader already knows.
export function StoryRecommendations({
  data,
  onRead,
}: {
  data: Pick<Notebook, "stories" | "words">;
  onRead: (story: Story) => void;
}) {
  const { stories, words } = data;
  const advice = useMemo(
    () => recommendStories({ stories, words }, calendarDay()),
    [stories, words],
  );
  return (
    <View style={{ gap: 10, marginBottom: 22 }}>
      <Text accessibilityRole="header" style={styles.h2}>
        Sana uygun sıradaki hikâyeler
      </Text>
      <Text style={styles.hint}>
        Okunmamış hikâyeler, metindeki sözcüklerin ne kadarını bildiğine göre
        sıralanır. Bilinen sayılanlar: öğrenme kaydı olan tek kelimelik
        kartların kendisi ve çekimli biçimleri ile the, is, and gibi temel
        sözcükler. Özel adlar sayılmaz. %95 ve üstünde bir metni rahat izlersin;
        %98 üstü çok kolaydır. Bu bir tahmindir, anlama testi değil.
      </Text>
      {!advice.knownWords && (
        <Text style={styles.hint}>
          Öneri için önce Bugün ekranından birkaç kelimeyi öğren; öğrenme kaydı
          olan kartların yok.
        </Text>
      )}
      {!!advice.knownWords && !advice.list.length && (
        <Text style={styles.hint}>
          Değerlendirilecek okunmamış ve yeterince uzun (en az 20 sözcük) hikâye
          yok.
        </Text>
      )}
      {advice.list.map((row) => (
        <View key={row.story.id} style={[styles.card, { padding: 16, gap: 6 }]}>
          <Text style={styles.label}>
            {row.story.title}
            {row.story.level ? ` · ${row.story.level}` : ""}
          </Text>
          <Text
            accessibilityLabel={`Tanıdık sözcük oranı: ${row.story.title}`}
            style={styles.h2}
          >
            %{percent(row)}
          </Text>
          <Text style={styles.hint}>
            {BAND_TEXT[row.band]} {row.coverage.unknown.length} farklı yeni
            sözcük
            {row.coverage.unknown.length
              ? `: ${row.coverage.unknown.slice(0, 8).join(", ")}${
                  row.coverage.unknown.length > 8 ? "…" : ""
                }.`
              : "."}
          </Text>
          <View style={styles.actions}>
            <Button
              small
              secondary
              onPress={() => onRead(row.story)}
            >{`Öneriyi oku: ${row.story.title}`}</Button>
          </View>
        </View>
      ))}
    </View>
  );
}
