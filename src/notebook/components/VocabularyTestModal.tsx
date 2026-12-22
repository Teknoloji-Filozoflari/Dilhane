import { useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { calendarDay } from "../../memorization";
import { BAND_SIZES } from "../../vocabulary-test-data";
import {
  BANDS,
  LIST_SIZE,
  MAX_FALSE_ALARMS,
  buildTest,
  scoreTest,
  type VocabularyResult,
} from "../../vocabulary-test";
import { Button } from "./ui";
import { styles } from "../styles";

export const formatCount = (value: number) => value.toLocaleString("tr-TR");

type Props = {
  // Saves one result; resolves false when the notebook could not be written.
  save: (result: VocabularyResult) => Promise<boolean>;
  onClose: () => void;
};

// A yes/no test: a word at a time, "Biliyorum" or "Bilmiyorum". Nothing is
// stored until the reader chooses to save the result.
export function VocabularyTestModal({ save, onClose }: Props) {
  const [items, setItems] = useState(() => buildTest());
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const finished = started && answers.length === items.length;
  const outcome = useMemo(
    () => (finished ? scoreTest(items, answers, calendarDay()) : null),
    [finished, items, answers],
  );
  function restart() {
    setItems(buildTest());
    setAnswers([]);
    setStarted(true);
    setSaved(false);
    setError("");
  }
  async function keep(result: VocabularyResult) {
    if (lock.current || saved) return;
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      if (await save(result)) setSaved(true);
      else
        setError(
          "Sonuç kaydedilemedi. Defterin değişmedi; yeniden deneyebilirsin.",
        );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  const close = () => {
    if (!lock.current) onClose();
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text accessibilityRole="header" style={styles.h2}>
              Kelime dağarcığı testi
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kelime testini kapat"
              disabled={saving}
              onPress={close}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.modalBody,
              { gap: 14, paddingTop: 16 },
            ]}
          >
            {!started && (
              <>
                <Text style={styles.hint}>
                  {`${items.length} İngilizce kelime göreceksin. Anlamını bildiğin kelimeye “Biliyorum”, bilmediğine “Bilmiyorum” de; sözlüğe bakma. Yaklaşık 3 dakika sürer.`}
                </Text>
                <Text style={styles.hint}>
                  Kelimelerin bir kısmı uydurmadır. Emin olmadığın kelimeye
                  “Biliyorum” dersen tahmin düşer; bu yüzden şüphedeyken
                  “Bilmiyorum” de.
                </Text>
                <Text style={styles.hint}>
                  {`Sonuç, uygulamanın CEFR kelime listelerindeki ${formatCount(LIST_SIZE)} tek kelimenin kaçını bildiğini tahmin eder. Her seviyeden yalnızca birkaç kelimeye dayandığı için kaba bir tahmindir; resmî bir sınav puanı değildir.`}
                </Text>
                <View style={styles.actions}>
                  <Button onPress={() => setStarted(true)}>Testi başlat</Button>
                  <Button secondary onPress={close}>
                    Vazgeç
                  </Button>
                </View>
              </>
            )}
            {started && !finished && (
              <>
                <Text
                  accessibilityLiveRegion="polite"
                  style={styles.label}
                >{`Kelime ${answers.length + 1} / ${items.length}`}</Text>
                <View style={[styles.quote, { alignItems: "center" }]}>
                  <Text
                    nativeID="vocabulary-test-word"
                    style={[styles.h2, { fontSize: 34, paddingVertical: 14 }]}
                  >
                    {items[answers.length].word}
                  </Text>
                </View>
                <View style={styles.actions}>
                  <Button onPress={() => setAnswers([...answers, true])}>
                    Biliyorum
                  </Button>
                  <Button
                    secondary
                    onPress={() => setAnswers([...answers, false])}
                  >
                    Bilmiyorum
                  </Button>
                </View>
                <View style={styles.actions}>
                  <Button
                    small
                    secondary
                    disabled={!answers.length}
                    onPress={() => setAnswers(answers.slice(0, -1))}
                  >
                    Önceki cevabı geri al
                  </Button>
                </View>
              </>
            )}
            {outcome && !outcome.reliable && (
              <>
                <Text accessibilityRole="alert" style={styles.label}>
                  Sonuç hesaplanamadı.
                </Text>
                <Text style={styles.hint}>
                  {`Uydurma ${outcome.asked} kelimenin ${outcome.falseAlarms} tanesine “Biliyorum” dedin. Bu oran %${Math.round(MAX_FALSE_ALARMS * 100)} sınırını aşınca cevaplar bilgini değil tahminlerini ölçer. Testi yeniden yapıp emin olmadığın kelimelere “Bilmiyorum” de.`}
                </Text>
                <View style={styles.actions}>
                  <Button onPress={restart}>Testi yeniden başlat</Button>
                  <Button secondary onPress={close}>
                    Kapat
                  </Button>
                </View>
              </>
            )}
            {outcome?.reliable && (
              <>
                <Text style={styles.label}>Tahmini kelime dağarcığın</Text>
                <Text
                  accessibilityLabel="Tahmini kelime sayısı"
                  style={styles.h2}
                >
                  {`≈ ${formatCount(outcome.result.estimate)}`}
                </Text>
                <Text style={styles.hint}>
                  {`Yaklaşık %80 aralık: ${formatCount(outcome.result.low)} – ${formatCount(outcome.result.high)} kelime. Bu, uygulamanın CEFR listelerindeki ${formatCount(LIST_SIZE)} tek kelimeden tahmini payındır; bildiğin her İngilizce kelimeyi saymaz.`}
                </Text>
                <View style={{ gap: 4 }}>
                  {BANDS.map((band) => (
                    <Text
                      key={band}
                      accessibilityLabel={`${band} sonucu`}
                      style={styles.hint}
                    >
                      {`${band}: ${outcome.result.bands[band][0]} / ${outcome.result.bands[band][1]} bildim · listede ${formatCount(BAND_SIZES[band])} kelime`}
                    </Text>
                  ))}
                  <Text
                    accessibilityLabel="Uydurma kelime sonucu"
                    style={styles.hint}
                  >
                    {`Uydurma kelimelerden ${outcome.result.pseudo[0]} / ${outcome.result.pseudo[1]} tanesine “Biliyorum” dedin; tahmin buna göre düzeltildi.`}
                  </Text>
                </View>
                <Text style={styles.hint}>
                  Sekiz kelimelik örneklem küçüktür; sonuç ±%25 civarında
                  oynayabilir. Testi aylar arayla tekrarlayıp eğilime bakmak tek
                  bir sayıdan daha güvenilirdir. Küçük farklar gürültü olabilir.
                </Text>
                {saved && (
                  <Text accessibilityLiveRegion="polite" style={styles.label}>
                    Sonuç kaydedildi.
                  </Text>
                )}
                {!!error && (
                  <Text accessibilityRole="alert" style={styles.errorText}>
                    {error}
                  </Text>
                )}
                <View style={styles.actions}>
                  {!saved && (
                    <Button
                      disabled={saving}
                      onPress={() => {
                        void keep(outcome.result);
                      }}
                    >
                      Sonucu kaydet
                    </Button>
                  )}
                  <Button secondary disabled={saving} onPress={close}>
                    {saved ? "Kapat" : "Kaydetmeden kapat"}
                  </Button>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
