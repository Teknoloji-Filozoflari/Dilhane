import { Platform, Pressable, Text, View } from "react-native";
import { CollectionBrowser } from "../../CollectionBrowser";
import { StudyHeader } from "../../StudyHeader";
import { dailyStudy } from "../../daily-study";
import { nextStudy } from "../../next-study";
import { PageTitle, SectionTabs } from "../mobile/parts";
import { AddButton, usePhone } from "../mobile/phone";
import { WordReview } from "../../WordReview";
import type { Notebook, Word } from "../../model";
import { wordLevel } from "../../model";
import { Button } from "../components/ui";
import type { StudyView } from "../hooks/useStudyView";
import { styles } from "../styles";
import { type Editor, type Persist } from "../types";
import { MemorizationScreen } from "./MemorizationScreen";
import { enrollMemorization, recordWordReview } from "../services/repetition";
import { WordGraphScreen } from "./WordGraphScreen";
import { WordPracticeScreen } from "./WordPracticeScreen";
import { useState } from "react";
import { WordPackModal } from "../components/WordPackModal";
import { WordTransferModal } from "../components/WordTransferModal";
import { useLanguage } from "../language";
import { withArticle } from "../../german";
import { articleOf, formsTag } from "../../word-drills";
type Props = {
  wordReview: StudyView["wordReview"];
  data: Notebook;
  desktop: boolean;
  busy: boolean;
  storageError: string;
  wordStatus: string | null;
  wordMessages: string[];
  setWordMessages: (messages: string[]) => void;
  persist: Persist;
  enrichCards: (ids: string[]) => Promise<void>;
  openEditor: (
    kind: Editor["kind"],
    row?: Word,
    preset?: Record<string, string>,
  ) => void;
  onOpenWord: (id: string) => void;
  onOpenStory: (id: string) => void;
};
export function WordsScreen({
  wordReview,
  data,
  desktop,
  busy,
  storageError,
  wordStatus,
  wordMessages,
  setWordMessages,
  persist,
  enrichCards,
  openEditor,
  onOpenWord,
  onOpenStory,
}: Props) {
  const language = useLanguage();
  const { wordSection, setWordSection } = wordReview;
  const [transfer, setTransfer] = useState(false);
  const [packs, setPacks] = useState(false);
  const { phone } = usePhone();
  const blocked = busy || !!storageError;
  const add = () => openEditor("words", undefined, { level: "" });
  const incomplete = data.words.filter(
    (w) => !w.meaning || !w.definition || (language.levels && !w.level),
  );
  const complete = () => {
    void enrichCards(incomplete.map((w) => w.id));
  };
  const canComplete = Platform.OS === "web" && language.dictionary;
  function open(section: typeof wordSection) {
    if (section === "review") wordReview.setScheduledOnly(false);
    if (section === "memorization") wordReview.setMemorizationFilter("due");
    setWordSection(section);
  }
  const plan = phone ? dailyStudy(data) : null;
  return (
    <>
      {packs && (
        <WordPackModal
          data={data}
          persist={persist}
          disabled={busy || !!storageError}
          onClose={() => setPacks(false)}
        />
      )}
      {transfer && (
        <WordTransferModal
          data={data}
          persist={persist}
          disabled={busy || !!storageError}
          onClose={() => setTransfer(false)}
        />
      )}
      {phone && plan ? (
        <>
          <PageTitle>Kelimeler</PageTitle>
          <SectionTabs
            label="Kelime bölümleri"
            value={wordSection}
            tabs={[
              { key: "cards", title: "Kelimelerim" },
              { key: "review", title: "Tekrar", count: plan.reviewDue },
              { key: "memorization", title: "Ezber", count: plan.memoryDue },
              { key: "practice", title: "Testler" },
              { key: "graph", title: "Grafik" },
            ]}
            onChange={open}
          />
        </>
      ) : (
        <>
          <StudyHeader
            eyebrow="KELİME ATÖLYESİ"
            title="Kelimelerle büyü."
            description="Bir kelime, yeni bir düşünce. Kendi sözlüğünü adım adım oluştur."
            count={data.words.length}
            unit="kelime kartı"
            wide={desktop}
          />
          <View style={[styles.levels, { marginBottom: 24 }]}>
            <Pressable
              accessibilityRole="tab"
              aria-selected={wordSection === "practice"}
              accessibilityState={{ selected: wordSection === "practice" }}
              onPress={() => setWordSection("practice")}
              style={[
                styles.level,
                wordSection === "practice" && styles.activeNav,
              ]}
            >
              <Text
                style={
                  wordSection === "practice" ? styles.activeText : styles.meta
                }
              >
                Kelime testleri
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: wordSection === "cards" }}
              onPress={() => setWordSection("cards")}
              style={[
                styles.level,
                wordSection === "cards" && styles.activeNav,
              ]}
            >
              <Text
                style={
                  wordSection === "cards" ? styles.activeText : styles.meta
                }
              >
                Kelimelerim
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: wordSection === "review" }}
              onPress={() => {
                wordReview.setScheduledOnly(false);
                setWordSection("review");
              }}
              style={[
                styles.level,
                wordSection === "review" && styles.activeNav,
              ]}
            >
              <Text
                style={
                  wordSection === "review" ? styles.activeText : styles.meta
                }
              >
                Tekrar et
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: wordSection === "memorization" }}
              onPress={() => {
                wordReview.setMemorizationFilter("due");
                setWordSection("memorization");
              }}
              style={[
                styles.level,
                wordSection === "memorization" && styles.activeNav,
              ]}
            >
              <Text
                style={
                  wordSection === "memorization"
                    ? styles.activeText
                    : styles.meta
                }
              >
                Ezber
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              aria-selected={wordSection === "graph"}
              accessibilityState={{ selected: wordSection === "graph" }}
              onPress={() => setWordSection("graph")}
              style={[
                styles.level,
                wordSection === "graph" && styles.activeNav,
              ]}
            >
              <Text
                style={
                  wordSection === "graph" ? styles.activeText : styles.meta
                }
              >
                Bağlantı grafiği
              </Text>
            </Pressable>
          </View>
        </>
      )}
      {wordSection === "graph" ? (
        <WordGraphScreen
          data={data}
          wide={desktop}
          busy={busy || !!storageError}
          persist={persist}
          enrichCards={enrichCards}
          onOpenWord={onOpenWord}
          onOpenStory={onOpenStory}
        />
      ) : wordSection === "practice" ? (
        <WordPracticeScreen
          data={data}
          persist={persist}
          disabled={busy || !!storageError}
        />
      ) : wordSection === "memorization" ? (
        <MemorizationScreen
          key={wordReview.memorizationFilter}
          initialFilter={wordReview.memorizationFilter}
          words={data.words}
          disabled={busy || !!storageError}
          persist={persist}
          onChooseWords={() => setWordSection("cards")}
          onOpenWord={onOpenWord}
        />
      ) : wordSection === "review" ? (
        <WordReview
          words={
            wordReview.scheduledOnly
              ? data.words.filter((word) => !!word.review)
              : data.words
          }
          limit={data.studyPreferences?.dailyReviewLimit ?? null}
          disabled={busy || !!storageError}
          onReview={(wordId, result, expected) =>
            persist((current) =>
              recordWordReview(current, wordId, expected, result),
            )
          }
        />
      ) : (
        <>
          {wordMessages.length > 0 && (
            <View style={styles.errorBox}>
              <Text style={styles.h2}>Sözlük notları</Text>
              {wordMessages.slice(0, 8).map((message, i) => (
                <Text key={i} style={styles.hint}>
                  {message}
                </Text>
              ))}
              {wordMessages.length > 8 && (
                <Text style={styles.hint}>
                  {wordMessages.length - 8} ek uyarı var. Eksik alanlar
                  kartlarda görünür.
                </Text>
              )}
              <Button small secondary onPress={() => setWordMessages([])}>
                Bildirimi kapat
              </Button>
            </View>
          )}
          {phone ? (
            <AddButton
              label="Kelime ekle"
              options={[
                {
                  label: "Elle yaz",
                  hint: canComplete
                    ? "Kelimeyi yaz; eksikler sözlükten dolar."
                    : "Kelimeyi ve anlamını kendin yaz.",
                  onPress: add,
                },
                ...(language.packs
                  ? [
                      {
                        label: "Hazır paket",
                        hint: "Seviyene uygun hazır kelimeler.",
                        disabled: blocked,
                        onPress: () => setPacks(true),
                      },
                    ]
                  : []),
                {
                  label: "CSV / Anki",
                  hint: "Dosyadan al veya kelimelerini dışa aktar.",
                  disabled: blocked,
                  onPress: () => setTransfer(true),
                },
                ...(canComplete && incomplete.length
                  ? [
                      {
                        label: "Eksik bilgileri tamamla",
                        hint: `${incomplete.length} kart sözlükten tamamlanabilir.`,
                        disabled: blocked || !!wordStatus,
                        onPress: complete,
                      },
                    ]
                  : []),
              ]}
            />
          ) : (
            <View style={styles.headingRow}>
              <View style={styles.headingCopy}>
                <Text style={styles.h1}>Kelime koleksiyonum</Text>
                <Text style={styles.muted}>
                  Bir kart seç, anlamını ve kullanımını keşfet.
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  gap: 8,
                  flexWrap: "wrap",
                  maxWidth: "100%",
                }}
              >
                {language.packs && (
                  <Button
                    small
                    secondary
                    disabled={busy || !!storageError}
                    onPress={() => setPacks(true)}
                  >
                    Hazır kelime paketleri
                  </Button>
                )}
                <Button
                  small
                  secondary
                  disabled={busy || !!storageError}
                  onPress={() => setTransfer(true)}
                >
                  CSV / TSV aktarımı
                </Button>
                {canComplete && (
                  <Button
                    small
                    secondary
                    disabled={
                      busy ||
                      !!storageError ||
                      !!wordStatus ||
                      !data.words.length
                    }
                    onPress={() => {
                      complete();
                    }}
                  >
                    Eksik bilgileri tamamla
                  </Button>
                )}
                <Button onPress={add}>+ Kelime ekle</Button>
              </View>
            </View>
          )}
          <CollectionBrowser
            kind="words"
            renderAction={(id) => {
              const enrolled = !!data.words.find((word) => word.id === id)
                ?.memorization;
              return (
                <Button
                  small
                  secondary
                  disabled={enrolled || busy || !!storageError}
                  onPress={() => {
                    void persist((current) => enrollMemorization(current, id));
                  }}
                >
                  {enrolled ? "✓ Ezber listesinde" : "Ezbere ekle"}
                </Button>
              );
            }}
            wide={desktop}
            items={data.words.map((word) => ({
              id: word.id,
              ...(phone ? { detail: word.meaning, due: nextStudy(word) } : {}),
              title: withArticle(word),
              article: articleOf(word),
              forms: formsTag(word, language.code),
              name: word.word,
              search: [
                withArticle(word),
                word.noun?.plural,
                word.meaning,
                word.example,
                ...(word.examples ?? []).map((example) => example.example),
                ...(word.senses ?? []).map((sense) => sense.meaning),
                ...(word.tags ?? []),
                ...(word.contexts ?? []).flatMap((context) => [
                  context.sentence,
                  context.meaning,
                  context.storyTitle,
                ]),
              ].join(" "),
              level: wordLevel(word, data.stories),
              wordType: word.type,
              verbRegularity: word.verbForms?.regularity,
            }))}
            onOpen={onOpenWord}
          />
        </>
      )}
    </>
  );
}
