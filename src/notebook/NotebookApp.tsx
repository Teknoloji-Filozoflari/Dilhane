import { removeGuideTopic, restoreGuideTopic } from "../grammar-guide";
import { DEFAULT_EXAM_TOPICS, type Topic } from "../topics";
import { examTopicId as resolveExamTopicId, removeExamTopic } from "../exams";
import { BackupModal } from "./components/BackupModal";
import { SnapshotModal } from "./components/SnapshotModal";
import { useSnapshots } from "./hooks/useSnapshots";
import { TranslationSetupModal } from "./components/TranslationSetupModal";
import { useTranslationSetup } from "./hooks/useTranslationSetup";
import { SystemModal } from "./components/SystemModal";
import { useSystem } from "./hooks/useSystem";
import { systemSupported } from "../system-client";
import { snapshotsSupported } from "../storage";
import { useShell } from "../shell";
import { scheme } from "../theme";
import { useBackup } from "./hooks/useBackup";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { initialBrowserState, type BrowserState } from "../CollectionBrowser";
import { ExamDesk } from "../ExamDesk";
import { emptyExams } from "../exams";
import type { ModalityTopic } from "../modality";
import type { Word } from "../model";
import { reflowPdfText } from "../reading-text";
import type { TenseName } from "../tenses";
import { EditorModal } from "./components/EditorModal";
import { LanguagePicker } from "./components/LanguagePicker";
import { Navigation } from "./components/Navigation";
import { FocusStyles } from "./components/FocusStyles";
import { WordDetailsModal } from "./components/WordDetailsModal";
import { Button } from "./components/ui";
import type { LibraryController } from "./hooks/useLibrary";
import { useNotebook } from "./hooks/useNotebook";
import { useNotebookActions } from "./hooks/useNotebookActions";
import { useNotebookEditor } from "./hooks/useNotebookEditor";
import { useStoryImport } from "./hooks/useStoryImport";
import { useReaderSelection } from "./hooks/useReaderSelection";
import { useStudyView } from "./hooks/useStudyView";
import { useWordEnrichment } from "./hooks/useWordEnrichment";
import { GrammarScreen } from "./screens/GrammarScreen";
import { ReaderScreen } from "./screens/ReaderScreen";
import { StoriesScreen } from "./screens/StoriesScreen";
import { WordsScreen } from "./screens/WordsScreen";
import { DailyStudyScreen } from "./screens/DailyStudyScreen";
import { useLanguage } from "./language";
import { colors, styles } from "./styles";
import { type GrammarSection, type Page } from "./types";
import { withArticle } from "../german";
export function NotebookApp({ library }: { library: LibraryController }) {
  const language = useLanguage();
  const { storageError, busy, notice, setNotice, commit } = library;
  const { wordReview, readerSettings, noteFilters } = useStudyView();
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const [formError, setFormError] = useState("");
  const [choosingLanguage, setChoosingLanguage] = useState(false);
  const { data, dataRef, persist } = useNotebook(
    library,
    language.code,
    setFormError,
  );
  const {
    wordStatus,
    wordMessages,
    setWordMessages,
    wordController,
    enrichCards,
    refreshTurkishMeaning,
  } = useWordEnrichment(
    dataRef,
    persist,
    language.code,
    storageError,
    setNotice,
  );
  const [page, setPage] = useState<Page>("today");
  const [examTab, setExamTab] = useState<"tests" | "wrong">("tests");
  const [storyId, setStoryId] = useState<string | null>(null);
  const [storyBrowser, setStoryBrowser] =
    useState<BrowserState>(initialBrowserState);
  const [grammarSection, setGrammarSection] = useState<GrammarSection>("notes");
  const [grammarTopicId, setGrammarTopicId] = useState("");
  const [examTopicId, setExamTopicId] = useState("osym");
  const [examsExpanded, setExamsExpanded] = useState(false);
  const [grammarExpanded, setGrammarExpanded] = useState(false);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const selectedWord = data.words.find((word) => word.id === selectedWordId);
  const {
    editor,
    setEditor,
    extraSenses,
    setExtraSenses,
    openEditor,
    quickSaveWord,
    submitEditor,
  } = useNotebookEditor(
    dataRef,
    persist,
    language,
    enrichCards,
    setNotice,
    setFormError,
  );
  const {
    importStatus,
    importError,
    setImportError,
    importController,
    importStory,
  } = useStoryImport(dataRef, openEditor);
  const backupController = useBackup(
    library.libraryRef,
    commit,
    setNotice,
    () => go("stories"),
  );
  const snapshotController = useSnapshots(commit, setNotice);
  const translationSetup = useTranslationSetup(language, setNotice);
  const systemController = useSystem(setNotice);
  const { confirmation, setConfirmation, deleteItem } = useNotebookActions(
    dataRef,
    persist,
    setNotice,
    () => setStoryId(null),
  );
  const scrollRef = useRef<ScrollView>(null);
  const currentScrollY = useRef(0);
  const storyListScrollY = useRef(0);
  const openedFromStoryList = useRef(false);
  const restoreStoryScrollY = useRef<number | null>(null);
  function openStory(id: string) {
    openedFromStoryList.current = false;
    setPage("stories");
    setStoryId(id);
    setPhraseMode(false);
    setPhraseStart(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  function go(next: Page) {
    const returningToStoryList =
      next === "stories" &&
      page === "stories" &&
      !!storyId &&
      openedFromStoryList.current;
    restoreStoryScrollY.current = returningToStoryList
      ? storyListScrollY.current
      : null;
    openedFromStoryList.current = false;
    setPage(next);
    if (next === "grammar") {
      setGrammarSection("notes");
      setGrammarTopicId("");
      setGrammarExpanded(true);
    }
    if (next === "exams") {
      setExamsExpanded(true);
      setExamTab("tests");
    }
    setStoryId(null);
    setPhraseMode(false);
    setPhraseStart(null);
    setSentenceMode(false);
    if (!returningToStoryList)
      scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  // The phone's back button: out of a story first, then to the first page.
  useShell(() => {
    if (storyId) go("stories");
    else if (page !== "today") go("today");
    else return false;
    return true;
  });
  function goToGrammarTopic(id: string) {
    go("grammar");
    setGrammarTopicId(id);
  }
  function goToExamTopic(id: string) {
    go("exams");
    setExamTopicId(id);
  }
  async function saveGrammarTopics(topics: Topic[], deleted?: string) {
    return persist((current) => ({
      ...current,
      grammarTopics: topics,
      grammar: current.grammar.map((g) => {
        if (g.topicId !== deleted || !deleted) return g;
        const { topicId, ...note } = g;
        return note;
      }),
    }));
  }
  async function saveExamTopics(topics: Topic[], deleted?: string) {
    return persist((current) => ({
      ...current,
      exams: {
        ...(deleted
          ? removeExamTopic(current.exams ?? emptyExams, deleted)
          : (current.exams ?? emptyExams)),
        topics,
      },
    }));
  }
  useEffect(() => {
    if (
      grammarTopicId &&
      !data.grammarTopics?.some((t) => t.id === grammarTopicId)
    )
      setGrammarTopicId("");
    if (
      examTopicId &&
      !(data.exams?.topics ?? DEFAULT_EXAM_TOPICS).some(
        (t) => t.id === examTopicId,
      )
    )
      setExamTopicId("");
  }, [data.grammarTopics, data.exams?.topics, grammarTopicId, examTopicId]);
  function deleteGuideTopic(
    section: "tenses" | "modality",
    topic: TenseName | ModalityTopic,
  ) {
    setConfirmation({
      title: "Konu başlığı silinsin mi?",
      message: `${topic} başlığı kaldırılacak. İçindeki kişisel notlar silinmeden Genel konular bölümüne taşınacak.`,
      label: "Başlığı sil",
      run: () =>
        persist((current) => removeGuideTopic(current, section, topic)),
    });
  }
  function restoreGuideTitle(
    section: "tenses" | "modality",
    topic: TenseName | ModalityTopic,
  ) {
    return persist((current) => restoreGuideTopic(current, section, topic));
  }
  function goToTenses() {
    setPage("grammar");
    setGrammarSection("tenses");
    setGrammarExpanded(true);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  function goToModality() {
    setPage("grammar");
    setGrammarSection("modality");
    setGrammarExpanded(true);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  function goToLessons() {
    setPage("grammar");
    setGrammarSection("lessons");
    setGrammarExpanded(true);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  function addTenseNote(tense: TenseName) {
    openEditor("grammar", undefined, { tense });
  }
  function addModalityNote(modality: ModalityTopic) {
    openEditor("grammar", undefined, { modality });
  }
  const story = data.stories.find((s) => s.id === storyId);
  const readingText = story
    ? /\.pdf$/i.test(story.sourceName ?? "")
      ? reflowPdfText(story.text)
      : story.text
    : "";
  const {
    phraseMode,
    setPhraseMode,
    quickSave,
    setQuickSave,
    setPhraseToWord,
    phraseStart,
    setPhraseStart,
    sentenceMode,
    setSentenceMode,
    pickToken,
    openChapter,
  } = useReaderSelection({
    story,
    readingText,
    words: data.words,
    language: language.code,
    openEditor,
    quickSaveWord,
    setNotice,
    setStoryId,
    scrollToTop: () => scrollRef.current?.scrollTo({ y: 0, animated: false }),
  });
  function wordCard(word: Word) {
    return (
      <Pressable
        key={word.id}
        accessibilityRole="button"
        accessibilityLabel={withArticle(word)}
        accessibilityHint="Kelime kartının ayrıntılarını aç"
        onPress={() => {
          setSelectedWordId(word.id);
        }}
        style={({ pressed }) => [styles.wordTile, pressed && styles.activeNav]}
      >
        <Text style={styles.wordTileTitle}>{withArticle(word)}</Text>
      </Pressable>
    );
  }
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        barStyle={scheme === "dark" ? "light-content" : "dark-content"}
      />
      <FocusStyles />
      <View style={[styles.shell, !desktop && { flexDirection: "column" }]}>
        <Navigation
          desktop={desktop}
          page={page}
          grammarSection={grammarSection}
          grammarTopicId={grammarTopicId}
          grammarTopics={data.grammarTopics ?? []}
          examTopics={data.exams?.topics ?? DEFAULT_EXAM_TOPICS}
          examTopicId={examTopicId}
          examsExpanded={examsExpanded}
          setExamsExpanded={setExamsExpanded}
          goToGrammarTopic={goToGrammarTopic}
          goToExamTopic={goToExamTopic}
          grammarExpanded={grammarExpanded}
          setGrammarExpanded={setGrammarExpanded}
          go={go}
          goToTenses={goToTenses}
          goToModality={goToModality}
          goToLessons={goToLessons}
          openLanguages={() => setChoosingLanguage(true)}
          storageError={storageError}
          busy={busy}
          backup={backupController.backup}
          restore={backupController.restore}
          snapshots={snapshotsSupported ? snapshotController.show : undefined}
          system={systemSupported ? systemController.show : undefined}
          translationSetup={
            translationSetup.needed ? translationSetup.show : undefined
          }
          translationInstalling={!!translationSetup.status?.installing}
        />
        <ScrollView
          ref={scrollRef}
          style={styles.main}
          contentContainerStyle={[
            styles.mainContent,
            !desktop && { padding: 20 },
          ]}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={(event) => {
            currentScrollY.current = event.nativeEvent.contentOffset.y;
          }}
          onContentSizeChange={() => {
            if (
              restoreStoryScrollY.current !== null &&
              page === "stories" &&
              !story
            ) {
              const y = restoreStoryScrollY.current;
              restoreStoryScrollY.current = null;
              requestAnimationFrame(() =>
                scrollRef.current?.scrollTo({ y, animated: false }),
              );
            }
          }}
        >
          <View style={styles.topbar}>
            <Text style={styles.topbarText}>
              DEFTERİM /{" "}
              {page === "today"
                ? "BUGÜN"
                : page === "stories"
                  ? "OKUMA"
                  : page === "words"
                    ? "KELİMELER"
                    : page === "exams"
                      ? "SINAVLAR"
                      : "GRAMER"}
            </Text>
            <Text style={styles.topbarStatus}>● Kişisel kütüphane</Text>
          </View>
          {Platform.OS !== "web" && page === "today" && (
            <View style={[styles.tip, { marginBottom: 16 }]}>
              <Text style={styles.tipText}>
                Defterin bu telefonda. PDF, ZIP yedeği, hikâye sesi ve otomatik
                sözlük için menüdeki “Sunucu bağlantısı” ile kendi sunucuna
                bağlanabilirsin; zorunlu değil.
              </Text>
            </View>
          )}
          {!!storageError && (
            <View accessibilityRole="alert" style={styles.errorBox}>
              <Text style={styles.errorText}>{storageError}</Text>
              {snapshotsSupported && (
                <View style={styles.actions}>
                  <Button
                    secondary
                    onPress={() => {
                      void snapshotController.show();
                    }}
                  >
                    Otomatik kopyalardan geri dön
                  </Button>
                </View>
              )}
            </View>
          )}
          {!!importError && (
            <View accessibilityRole="alert" style={styles.errorBox}>
              <Text style={styles.errorText}>{importError}</Text>
              <View style={styles.actions}>
                <Button
                  secondary
                  onPress={() => {
                    void importStory();
                  }}
                >
                  Başka dosya seç
                </Button>
                <Button secondary onPress={() => setImportError("")}>
                  Kapat
                </Button>
              </View>
            </View>
          )}
          {page === "today" && (
            <DailyStudyScreen
              onWord={(word) => setSelectedWordId(word.id)}
              data={data}
              desktop={desktop}
              disabled={busy || !!storageError}
              storageError={storageError}
              persist={persist}
              onWords={() => {
                go("words");
                wordReview.setWordSection("cards");
              }}
              onNewWords={() => {
                go("words");
                wordReview.setMemorizationFilter("learning");
                wordReview.setWordSection("memorization");
              }}
              onMemory={() => {
                go("words");
                wordReview.setMemorizationFilter("due");
                wordReview.setWordSection("memorization");
              }}
              onReview={() => {
                go("words");
                wordReview.setScheduledOnly(true);
                wordReview.setWordSection("review");
              }}
              onGrammar={(note) => {
                if (note?.tense) goToTenses();
                else if (note?.modality) goToModality();
                else goToGrammarTopic(note?.topicId ?? "");
              }}
              onWrong={(attempt) => {
                const id = resolveExamTopicId(attempt.test);
                goToExamTopic(
                  (data.exams?.topics ?? DEFAULT_EXAM_TOPICS).some(
                    (topic) => topic.id === id,
                  )
                    ? id
                    : "",
                );
                setExamTab("wrong");
              }}
              onStories={() => go("stories")}
              onStory={(row) => {
                go("stories");
                openChapter(row);
              }}
              onImport={() => {
                go("stories");
                void importStory();
              }}
            />
          )}
          {page === "stories" && !story && (
            <StoriesScreen
              noteFilters={noteFilters}
              data={data}
              desktop={desktop}
              storyBrowser={storyBrowser}
              setStoryBrowser={setStoryBrowser}
              busy={busy}
              storageError={storageError}
              importStatus={importStatus}
              importStory={importStory}
              openEditor={openEditor}
              onRead={(row) => {
                storyListScrollY.current = currentScrollY.current;
                openedFromStoryList.current = true;
                openChapter(row);
              }}
              onOpenNote={(id) => {
                setStoryId(id);
                scrollRef.current?.scrollTo({ y: 0, animated: false });
              }}
            />
          )}
          {page === "stories" && story && (
            <ReaderScreen
              onSelectWordPhrase={() => {
                setPhraseToWord(true);
                setPhraseMode(true);
                setPhraseStart(null);
                setSentenceMode(false);
              }}
              setPhraseToWord={setPhraseToWord}
              readerSettings={readerSettings}
              data={data}
              story={story}
              desktop={desktop}
              busy={busy}
              editor={editor}
              selectedWord={selectedWord}
              readingText={readingText}
              phraseMode={phraseMode}
              setPhraseMode={setPhraseMode}
              phraseStart={phraseStart}
              setPhraseStart={setPhraseStart}
              sentenceMode={sentenceMode}
              setSentenceMode={setSentenceMode}
              persist={persist}
              onBack={() => go("stories")}
              openEditor={openEditor}
              deleteItem={deleteItem}
              setNotice={setNotice}
              openChapter={openChapter}
              pickToken={pickToken}
              quickSave={quickSave}
              setQuickSave={setQuickSave}
              wordCard={wordCard}
            />
          )}
          {page === "words" && (
            <WordsScreen
              wordReview={wordReview}
              data={data}
              desktop={desktop}
              busy={busy}
              storageError={storageError}
              wordStatus={wordStatus}
              wordMessages={wordMessages}
              setWordMessages={setWordMessages}
              persist={persist}
              enrichCards={enrichCards}
              openEditor={openEditor}
              onOpenWord={setSelectedWordId}
              onOpenStory={openStory}
            />
          )}
          {page === "grammar" && (
            <GrammarScreen
              data={data}
              persist={persist}
              desktop={desktop}
              grammarSection={grammarSection}
              topicId={grammarTopicId}
              onSelectTopic={goToGrammarTopic}
              onSaveTopics={saveGrammarTopics}
              disabled={busy || !!storageError}
              goToTenses={goToTenses}
              goToModality={goToModality}
              goToLessons={goToLessons}
              deleteGuideTopic={deleteGuideTopic}
              restoreGuideTopic={restoreGuideTitle}
              addTenseNote={addTenseNote}
              addModalityNote={addModalityNote}
              openEditor={openEditor}
              deleteItem={deleteItem}
            />
          )}
          {page === "exams" && (
            <ExamDesk
              notebook={data}
              persist={persist}
              initialTab={examTab}
              data={data.exams}
              topicId={examTopicId}
              onSelectTopic={setExamTopicId}
              onSaveTopics={saveExamTopics}
              disabled={busy || !!storageError}
              onSave={(update) =>
                persist((current) => ({
                  ...current,
                  exams: update(current.exams ?? emptyExams),
                }))
              }
            />
          )}
        </ScrollView>
      </View>
      <WordDetailsModal
        selectedWord={selectedWord}
        data={data}
        busy={busy}
        storageError={storageError}
        wordStatus={wordStatus}
        setSelectedWordId={setSelectedWordId}
        persist={persist}
        enrichCards={enrichCards}
        refreshTurkishMeaning={refreshTurkishMeaning}
        openEditor={openEditor}
        deleteItem={deleteItem}
        onOpenStory={openStory}
      />
      <Modal
        visible={wordStatus !== null}
        transparent
        animationType="fade"
        onRequestClose={() => wordController.current?.abort()}
      >
        <View style={styles.overlay}>
          <View style={[styles.modal, styles.confirmModal]}>
            <ActivityIndicator color={colors.ink} />
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.h2, { marginVertical: 20 }]}
            >
              {wordStatus}
            </Text>
            <Text style={styles.hint}>
              İlk çeviri biraz sürebilir. Sözlük için yalnızca kelime internete
              gönderilir; Türkçe çeviri bu bilgisayarda yapılır. Tamamlanan
              kartlar dosyaya kaydedilir.
            </Text>
            <View style={styles.actions}>
              <Button secondary onPress={() => wordController.current?.abort()}>
                Durdur
              </Button>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={importStatus !== null}
        transparent
        animationType="fade"
        onRequestClose={() => importController.current?.abort()}
      >
        <View style={styles.overlay}>
          <View style={[styles.modal, styles.confirmModal]}>
            <ActivityIndicator color={colors.ink} size="large" />
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.h2, { marginTop: 20 }]}
            >
              {importStatus}
            </Text>
            <Text style={[styles.hint, { marginVertical: 16 }]}>
              Dosya bu cihazda işleniyor. İşlem bitince metni kontrol
              edebilirsin.
            </Text>
            <Button secondary onPress={() => importController.current?.abort()}>
              İptal
            </Button>
          </View>
        </View>
      </Modal>
      {!!notice && (
        <View accessibilityLiveRegion="polite" style={styles.toast}>
          <Text style={styles.toastText}>{notice}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bildirimi kapat"
            onPress={() => setNotice("")}
          >
            <Text style={styles.toastClose}>×</Text>
          </Pressable>
        </View>
      )}
      {choosingLanguage && (
        <LanguagePicker
          controller={library}
          onClose={() => setChoosingLanguage(false)}
          onBackup={backupController.backup}
        />
      )}
      <BackupModal
        controller={backupController}
        library={library.library}
        disabled={busy}
      />
      <SnapshotModal controller={snapshotController} />
      <TranslationSetupModal controller={translationSetup} />
      <SystemModal controller={systemController} />
      <EditorModal
        editor={editor}
        grammarTopics={data.grammarTopics ?? []}
        setEditor={setEditor}
        extraSenses={extraSenses}
        setExtraSenses={setExtraSenses}
        busy={busy}
        storageError={storageError}
        formError={formError}
        setFormError={setFormError}
        submitEditor={submitEditor}
      />
      <Modal
        visible={!!confirmation}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy) setConfirmation(null);
        }}
      >
        <View style={styles.overlay}>
          <View style={[styles.modal, styles.confirmModal]}>
            <Text style={styles.h2}>{confirmation?.title}</Text>
            <Text style={[styles.muted, { marginVertical: 20 }]}>
              {confirmation?.message}
            </Text>
            <View style={styles.actions}>
              <Button
                secondary
                disabled={busy}
                onPress={() => setConfirmation(null)}
              >
                Vazgeç
              </Button>
              <Button
                danger
                disabled={busy}
                onPress={() => {
                  void confirmation?.run().then((ok) => {
                    if (ok) setConfirmation(null);
                  });
                }}
              >
                {busy ? "İşleniyor…" : (confirmation?.label ?? "Onayla")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
