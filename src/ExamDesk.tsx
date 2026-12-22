import { TopicManager } from "./notebook/components/TopicManager";
import type { Notebook } from "./model";
import type { Persist } from "./notebook/types";
import {
  ExamLearningScreen,
  WeeklyPracticeScreen,
} from "./notebook/screens/ExamLearningScreen";
import { DEFAULT_EXAM_TOPICS, type Topic } from "./topics";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { theme as t } from "./theme";
import { learningWrongGroups } from "./learning";
import {
  ChipButton,
  Chips,
  PageTitle,
  SearchField,
  SectionTabs,
} from "./notebook/mobile/parts";
import { AddButton, usePhone } from "./notebook/mobile/phone";
import { PhoneTest } from "./exam-desk/PhoneTest";
import {
  emptyExams,
  examCollection,
  examTopicId,
  examPresentation,
  exampleTests,
  groupExamTests,
  score,
  validateExamTest,
  type ExamAttempt,
  type ExamCollection,
  type ExamData,
  type ExamKind,
  type ExamTest,
} from "./exams";
import { uid, newQuestion, Action, Input, clock, s } from "./exam-desk/shared";
import { QuestionEditor } from "./exam-desk/QuestionEditor";
import { ExamSession } from "./exam-desk/ExamSession";

export function ExamDesk({
  notebook,
  persist,
  data = emptyExams,
  disabled,
  onSave,
  topicId,
  onSelectTopic,
  onSaveTopics,
  initialTab = "tests",
}: {
  notebook: Notebook;
  persist: Persist;
  data?: ExamData;
  disabled: boolean;
  topicId: string;
  onSelectTopic: (id: string) => void;
  onSaveTopics: (topics: Topic[], deleted?: string) => Promise<boolean>;
  onSave: (update: (current: ExamData) => ExamData) => Promise<boolean>;
  initialTab?: "tests" | "wrong";
}) {
  const { phone } = usePhone();
  const topics = data.topics ?? DEFAULT_EXAM_TOPICS;
  const topic = topics.find((row) => row.id === topicId);
  const matchesTopic = (test: ExamTest) =>
    (topics.some((t) => t.id === examTopicId(test))
      ? examTopicId(test)
      : "") === topicId;
  const exam: ExamKind = topicId === "ielts" ? "IELTS" : "YDS";
  const collection: ExamCollection = topicId === "osym" ? "osym" : "other";
  const [tab, setTab] = useState<"tests" | "wrong" | "history" | "weekly">(
    initialTab,
  );
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => {
    setActiveId(null);
    setQuery("");
  }, [topicId, initialTab]);
  // Choosing a topic is a filter on a phone, so the open tab stays.
  const tabTopic = phone ? "" : topicId;
  useEffect(() => {
    setTab(initialTab);
  }, [tabTopic, initialTab]);
  const [draft, setDraft] = useState<ExamTest | null>(null);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [sources, setSources] = useState<Record<string, boolean>>({});
  const active = data.attempts.find((row) => row.id === activeId);
  const lock = disabled || working;
  async function save(update: (current: ExamData) => ExamData) {
    setWorking(true);
    try {
      return await onSave(update);
    } finally {
      setWorking(false);
    }
  }
  async function start(
    test: ExamTest,
    mode: "study" | "exam",
    questions = test.questions,
  ) {
    const attempt: ExamAttempt = {
      id: uid(),
      test: { ...test, questions },
      mode,
      answers: {},
      flags: [],
      position: 0,
      elapsed: 0,
      finished: false,
      created: Date.now(),
    };
    if (
      await save((current) => ({
        ...current,
        attempts: [...current.attempts, attempt],
      }))
    )
      setActiveId(attempt.id);
  }
  const tests = data.tests.filter(
    (row) =>
      matchesTopic(row) &&
      `${row.title} ${row.section} ${row.source}`
        .toLocaleLowerCase("tr")
        .includes(query.toLocaleLowerCase("tr")),
  );
  const history = data.attempts
    .filter((row) => matchesTopic(row.test) && row.finished)
    .slice()
    .reverse();
  const pending = data.attempts.filter(
    (row) => matchesTopic(row.test) && !row.finished,
  );
  function addTest() {
    setError("");
    setDraft({
      id: uid(),
      exam,
      collection,
      topicId,
      title: "",
      section: exam === "YDS" ? "Karma" : "Academic Reading",
      source: "",
      minutes: 0,
      questions: [newQuestion()],
    });
  }
  function editTest(test: ExamTest) {
    setError("");
    setDraft({
      ...JSON.parse(JSON.stringify(test)),
      collection: examCollection(test),
      topicId: topics.some((t) => t.id === examTopicId(test))
        ? examTopicId(test)
        : "",
    });
  }
  function lastResult(test: ExamTest) {
    const last = history.find((row) => row.test.id === test.id);
    if (!last) return "Henüz çözmedin.";
    return `En son ${score(last).right} doğru.`;
  }
  const wrongCount = learningWrongGroups(notebook)
    .filter((group) => matchesTopic(group.attempt.test))
    .reduce((sum, group) => sum + group.questions.length, 0);
  if (active)
    return (
      <ExamSession
        key={active.id}
        attempt={active}
        disabled={lock}
        onUpdate={(patch) =>
          save((current) => ({
            ...current,
            attempts: current.attempts.map((row) =>
              row.id === active.id
                ? {
                    ...row,
                    ...patch,
                    ...(patch.finished === true && !row.finished
                      ? { completedAt: Date.now() }
                      : {}),
                  }
                : row,
            ),
          }))
        }
        onExit={() => setActiveId(null)}
        onRepeat={() => {
          setActiveId(null);
          setTab("wrong");
        }}
      />
    );
  return (
    <View style={s.container}>
      {phone ? (
        <View>
          <PageTitle>Sınavlar</PageTitle>
          <SectionTabs
            label="Sınav bölümleri"
            value={tab}
            tabs={[
              { key: "tests", title: "Testler" },
              { key: "wrong", title: "Yanlışlarım", count: wrongCount },
              { key: "weekly", title: "Karma" },
              { key: "history", title: "Sonuçlar" },
            ]}
            onChange={setTab}
          />
          {tab !== "weekly" && (
            <Chips
              value={topic ? topicId : ""}
              options={[
                { value: "", label: "Genel" },
                ...topics.map(({ id, title }) => ({ value: id, label: title })),
              ]}
              name={(label) => `Test başlığı: ${label}`}
              onChange={onSelectTopic}
            >
              <TopicManager
                topics={topics}
                selected={topicId}
                onSelect={onSelectTopic}
                onSave={onSaveTopics}
                disabled={lock}
                generalLabel="Genel testler"
                reserved={["Genel testler"]}
                trigger={(open, locked) => (
                  <ChipButton
                    label="Başlıkları düzenle"
                    disabled={locked}
                    onPress={open}
                  />
                )}
              />
            </Chips>
          )}
        </View>
      ) : (
        <>
          <View style={s.hero}>
            <Text style={s.eyebrow}>SINAV ATÖLYESİ</Text>
            <Text style={s.heading}>Bilgini sınavda kullan.</Text>
            <Text style={s.muted}>
              Kısa testlerle çalış, denemeyle kendini ölç, yanlışlarından tekrar
              et.
            </Text>
          </View>
          <TopicManager
            topics={topics}
            selected={topicId}
            onSelect={(id) => {
              onSelectTopic(id);
              setActiveId(null);
              setQuery("");
            }}
            onSave={onSaveTopics}
            disabled={lock}
            generalLabel="Genel testler"
            reserved={["Genel testler"]}
          />
          <View style={s.row}>
            {(
              [
                ["tests", "Testler"],
                ["wrong", "Yanlışlarım"],
                ["weekly", "Haftalık karma"],
                ["history", "Geçmiş sonuçlar"],
              ] as const
            ).map(([key, label]) => (
              <Action
                key={key}
                label={label}
                primary={tab === key}
                onPress={() => setTab(key)}
              />
            ))}
          </View>
        </>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {tab === "tests" && (
        <>
          {pending.map((row) => (
            <View key={row.id} style={s.resume}>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{row.test.title}</Text>
                <Text style={s.muted}>
                  {Object.values(row.answers).filter(Boolean).length} /{" "}
                  {row.test.questions.length} cevap ·{" "}
                  {row.mode === "study" ? "Çalışma" : "Deneme"}
                </Text>
              </View>
              <Action
                label="Devam et"
                primary
                onPress={() => setActiveId(row.id)}
              />
            </View>
          ))}
          {phone ? (
            <>
              <AddButton
                label="Test ekle"
                options={[
                  { label: "Test ekle", disabled: lock, onPress: addTest },
                ]}
              />
              <SearchField
                label="Testlerde ara"
                placeholder="Test başlığı, bölüm veya kaynak ara…"
                value={query}
                onChange={setQuery}
              />
            </>
          ) : (
            <>
              <View style={s.between}>
                <Text accessibilityRole="header" style={s.title}>
                  {topic?.title ?? "Genel testler"}
                </Text>
                <Action
                  label="+ Test ekle"
                  primary
                  disabled={lock}
                  onPress={addTest}
                />
              </View>
              {collection === "osym" && (
                <Text style={s.muted}>
                  ÖSYM’nin yayımladığı YDS ve e-YDS soruları. Her testte PDF’de
                  bulunan soru sayısı gösterilir.
                </Text>
              )}
              <Input label="Testlerde ara" value={query} onChange={setQuery} />
            </>
          )}
          {!tests.length &&
            (query.trim() ? (
              <Text style={s.muted}>Aramana uygun test bulunamadı.</Text>
            ) : collection === "osym" ? (
              <Text style={s.muted}>ÖSYM arşivinde henüz test yok.</Text>
            ) : (
              <View style={s.card}>
                <Text style={s.title}>Diğer kaynakların burada.</Text>
                <Text style={s.muted}>
                  Eklediğin denemeler ve alıştırmalar ÖSYM arşivinden ayrı
                  tutulur.
                </Text>
                <Action
                  label="Örnek testleri ekle"
                  disabled={lock}
                  onPress={() => {
                    void save((current) => ({
                      ...current,
                      tests: [
                        ...current.tests,
                        ...exampleTests().filter(
                          (test) =>
                            !current.tests.some((row) => row.id === test.id),
                        ),
                      ],
                    }));
                  }}
                />
              </View>
            ))}
          {groupExamTests(tests).map((group) => (
            <View key={group.year} style={s.yearGroup}>
              <View style={s.yearHeader}>
                <Text accessibilityRole="header" style={s.yearTitle}>
                  {group.year}
                </Text>
                <View style={s.yearLine} />
                <Text style={s.muted}>{group.tests.length} test</Text>
              </View>
              <View style={phone ? undefined : s.testGrid}>
                {group.tests.map((test) =>
                  phone ? (
                    <PhoneTest
                      key={test.id}
                      test={test}
                      last={lastResult(test)}
                      disabled={lock}
                      onStart={(mode) => {
                        void start(test, mode);
                      }}
                      onEdit={() => editTest(test)}
                      onDelete={() => setConfirmDelete(test.id)}
                    />
                  ) : (
                    <View key={test.id} style={[s.card, s.testCard]}>
                      <Text style={s.testTitle}>
                        {examPresentation(test).title}
                      </Text>
                      <Text style={s.muted}>
                        {test.questions.length} soru
                        {test.minutes ? ` · ${test.minutes} dk` : ""}
                        {test.section !== "Karma" ? ` · ${test.section}` : ""}
                      </Text>
                      <View style={s.row}>
                        <Action
                          label="Çalış"
                          primary
                          disabled={lock}
                          onPress={() => {
                            void start(test, "study");
                          }}
                        />
                        <Action
                          label="Deneme"
                          disabled={lock}
                          onPress={() => {
                            void start(test, "exam");
                          }}
                        />
                        <Action
                          label="Düzenle"
                          disabled={lock}
                          onPress={() => editTest(test)}
                        />
                        <Action
                          label="Sil"
                          disabled={lock}
                          onPress={() => setConfirmDelete(test.id)}
                        />
                      </View>
                      {!!test.source && (
                        <>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{
                              expanded: !!sources[test.id],
                            }}
                            onPress={() =>
                              setSources((current) => ({
                                ...current,
                                [test.id]: !current[test.id],
                              }))
                            }
                          >
                            <Text style={s.sourceToggle}>
                              Kaynak {sources[test.id] ? "−" : "+"}
                            </Text>
                          </Pressable>
                          {sources[test.id] && (
                            <Text style={s.muted}>{test.source}</Text>
                          )}
                        </>
                      )}
                    </View>
                  ),
                )}
              </View>
            </View>
          ))}
        </>
      )}
      {tab === "history" && (
        <>
          {!history.length && (
            <Text style={s.muted}>
              Bitirdiğin testlerin sonuçları burada görünecek.
            </Text>
          )}
          {history.map((row) => {
            const result = score(row);
            return (
              <Pressable
                accessibilityRole="button"
                key={row.id}
                onPress={() => setActiveId(row.id)}
                style={s.card}
              >
                <Text style={s.title}>{row.test.title}</Text>
                <Text style={s.muted}>
                  {new Date(row.created).toLocaleDateString("tr-TR")} ·{" "}
                  {result.right} doğru / {result.wrong} yanlış / {result.blank}{" "}
                  boş · {clock(row.elapsed)}
                </Text>
                <Text style={s.tag}>Sonucu incele →</Text>
              </Pressable>
            );
          })}
        </>
      )}
      {tab === "wrong" && (
        <ExamLearningScreen
          key={topicId}
          data={notebook}
          persist={persist}
          disabled={lock}
          topicId={topicId}
          onInspect={setActiveId}
        />
      )}
      {tab === "weekly" && (
        <WeeklyPracticeScreen
          data={notebook}
          persist={persist}
          disabled={lock}
        />
      )}
      <Modal
        visible={!!draft}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!lock) setDraft(null);
        }}
      >
        <View style={s.overlay}>
          <View style={s.modal}>
            <View style={s.between}>
              <Text style={s.title}>Test hazırlama</Text>
              <Action
                label="Kapat"
                disabled={lock}
                onPress={() => setDraft(null)}
              />
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 15, paddingVertical: 16 }}
            >
              {draft && (
                <>
                  <Text style={s.muted}>
                    Kaydetmeden önce soruları ve cevap anahtarını kontrol et. Bu
                    sürümde çoktan seçmeli ve kısa cevap soruları desteklenir.
                  </Text>
                  {!!error && (
                    <Text accessibilityRole="alert" style={s.error}>
                      {error}
                    </Text>
                  )}
                  <View style={s.row}>
                    {(["YDS", "IELTS"] as const).map((kind) => (
                      <Action
                        key={kind}
                        label={kind}
                        primary={draft.exam === kind}
                        onPress={() =>
                          setDraft({
                            ...draft,
                            exam: kind,
                            collection:
                              kind === "IELTS"
                                ? "other"
                                : examCollection(draft),
                          })
                        }
                      />
                    ))}
                  </View>
                  <Text style={s.label}>Alt başlık</Text>
                  <View style={s.row}>
                    {[{ id: "", title: "Genel testler" }, ...topics].map(
                      (topic) => (
                        <Pressable
                          key={topic.id}
                          accessibilityRole="radio"
                          accessibilityLabel={`Test alt başlığı: ${topic.title}`}
                          aria-checked={(draft.topicId ?? "") === topic.id}
                          onPress={() =>
                            setDraft({ ...draft, topicId: topic.id })
                          }
                          style={[
                            s.button,
                            draft.topicId === topic.id && s.primary,
                          ]}
                        >
                          <Text
                            style={[
                              s.buttonText,
                              draft.topicId === topic.id && {
                                color: t.onAccent,
                              },
                            ]}
                          >
                            {topic.title}
                          </Text>
                        </Pressable>
                      ),
                    )}
                  </View>
                  <Input
                    label="Test başlığı"
                    value={draft.title}
                    onChange={(title) => setDraft({ ...draft, title })}
                  />
                  <Input
                    label="Bölüm (ör. Bağlaçlar / Academic Reading)"
                    value={draft.section}
                    onChange={(section) => setDraft({ ...draft, section })}
                  />
                  <Input
                    label="Kaynak / yıl"
                    value={draft.source}
                    onChange={(source) => setDraft({ ...draft, source })}
                  />
                  <Input
                    label="Süre (dakika, 0 = süresiz)"
                    value={String(draft.minutes)}
                    onChange={(value) =>
                      setDraft({ ...draft, minutes: Number(value) })
                    }
                  />
                  {draft.questions.map((q, index) => (
                    <QuestionEditor
                      key={q.id}
                      question={q}
                      number={index + 1}
                      onChange={(question) =>
                        setDraft({
                          ...draft,
                          questions: draft.questions.map((row) =>
                            row.id === q.id ? question : row,
                          ),
                        })
                      }
                      onRemove={() =>
                        setDraft({
                          ...draft,
                          questions: draft.questions.filter(
                            (row) => row.id !== q.id,
                          ),
                        })
                      }
                    />
                  ))}
                  <Action
                    label="+ Soru ekle"
                    disabled={draft.questions.length >= 200}
                    onPress={() =>
                      setDraft({
                        ...draft,
                        questions: [...draft.questions, newQuestion()],
                      })
                    }
                  />
                </>
              )}
            </ScrollView>
            <Action
              label="Kontrol et ve kaydet"
              primary
              disabled={lock}
              onPress={() => {
                if (!draft) return;
                try {
                  const checked = validateExamTest(draft);
                  setError("");
                  void save((current) => ({
                    ...current,
                    tests: current.tests.some((row) => row.id === checked.id)
                      ? current.tests.map((row) =>
                          row.id === checked.id ? checked : row,
                        )
                      : [...current.tests, checked],
                  })).then((ok) => {
                    if (ok) {
                      onSelectTopic(checked.topicId ?? "");
                      setDraft(null);
                    }
                  });
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : "Test kaydedilemedi.",
                  );
                }
              }}
            />
          </View>
        </View>
      </Modal>
      <Modal
        visible={!!confirmDelete}
        transparent
        onRequestClose={() => setConfirmDelete(null)}
      >
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.title}>Test silinsin mi?</Text>
            <Text style={s.muted}>
              Test kütüphaneden kaldırılır. Eski sonuçların ve devam eden
              oturumların saklanır.
            </Text>
            <View style={s.row}>
              <Action label="Vazgeç" onPress={() => setConfirmDelete(null)} />
              <Action
                label="Testi sil"
                disabled={lock}
                primary
                onPress={() => {
                  void save((current) => ({
                    ...current,
                    tests: current.tests.filter(
                      (row) => row.id !== confirmDelete,
                    ),
                  })).then((ok) => {
                    if (ok) setConfirmDelete(null);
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
