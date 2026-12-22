import { useState } from "react";
import { Text, View } from "react-native";
import type { Notebook } from "../../model";
import { cardVocabulary } from "../../known-words";
import {
  BANDS,
  addVocabularyResult,
  type VocabularyResult,
} from "../../vocabulary-test";
import { updateStudyPreferences } from "../../daily-study";
import type { Persist } from "../types";
import { Button } from "./ui";
import { metric } from "./metric";
import { VocabularyTestModal, formatCount } from "./VocabularyTestModal";
import { styles } from "../styles";

const signed = (value: number) =>
  value > 0
    ? `+${formatCount(value)}`
    : value < 0
      ? `−${formatCount(-value)}`
      : "±0";

// The cards give a floor; the yes/no test gives an estimate with a range.
export function VocabularyEstimateCard({
  data,
  today,
  disabled,
  persist,
}: {
  data: Notebook;
  today: string;
  disabled: boolean;
  persist: Persist;
}) {
  const [testing, setTesting] = useState(false);
  const floor = cardVocabulary(data.words, today);
  const tests = data.studyPreferences?.vocabularyTests ?? [];
  const last = tests.at(-1);
  const before = tests.at(-2);
  const levels = [
    ...BANDS.filter((band) => floor.byLevel[band]).map(
      (band) => `${band} ${floor.byLevel[band]}`,
    ),
    ...(floor.byLevel[""] ? [`Seviyesiz ${floor.byLevel[""]}`] : []),
  ].join(" · ");
  const save = (result: VocabularyResult) =>
    persist((current) => ({
      ...current,
      studyPreferences: updateStudyPreferences(current.studyPreferences, {
        vocabularyTests: addVocabularyResult(
          current.studyPreferences?.vocabularyTests,
          result,
        ),
      }),
    }));
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.hint}>
        Kartların kesin bir alt sınır verir: öğrenme kaydı olan tek kelimelik
        kartlar. Gerçekte bildiğin kelime sayısı genelde bundan fazladır. Kısa
        bir evet/hayır testi bunu tahmin eder; uydurma kelimelerle şansa verilen
        “Biliyorum” cevapları düzeltilir. Sonuç kabadır, sınav puanı değildir.
      </Text>
      <View style={[styles.actions, { alignItems: "stretch" }]}>
        {metric(
          "Kartlarında öğrenilmiş tek kelime",
          formatCount(floor.total),
          floor.total
            ? `${levels}. Çok kelimeli ifadeler ve aynı kelimenin kopyaları sayılmaz.`
            : "Öğrenme kaydı olan tek kelimelik kart yok.",
        )}
        {metric(
          "Son kelime testi tahmini",
          last ? `≈ ${formatCount(last.estimate)}` : "Henüz test yok",
          last
            ? `${last.day} · yaklaşık %80 aralık ${formatCount(last.low)} – ${formatCount(last.high)} · ${tests.length} kayıtlı test.`
            : "Testi bir kez yaptığında sonucu burada saklanır.",
        )}
        {before &&
          last &&
          metric(
            "Önceki teste göre değişim",
            signed(last.estimate - before.estimate),
            `Önceki test: ${before.day} · ≈ ${formatCount(before.estimate)}. Aralıklar geniş olduğundan küçük farklar kesin değildir.`,
          )}
      </View>
      <View style={styles.actions}>
        <Button secondary disabled={disabled} onPress={() => setTesting(true)}>
          Kelime testini başlat
        </Button>
      </View>
      {testing && (
        <VocabularyTestModal save={save} onClose={() => setTesting(false)} />
      )}
    </View>
  );
}
