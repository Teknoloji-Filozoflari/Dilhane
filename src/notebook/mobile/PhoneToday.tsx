import { useEffect, useState } from "react";
import type { dailyStudy } from "../../daily-study";
import { recall } from "../../device-memory";
import type { ExamAttempt } from "../../exams";
import type { Grammar, Notebook, Story } from "../../model";
import { useLanguage } from "../language";
import { HouseCard } from "./HouseCard";
import { Heading, ListRow } from "./parts";

export const lastStoryKey = (language: string) =>
  `dilhane-last-story-${language}`;

// Today's work as a house, and below it the things that were left open.
export function PhoneToday({
  data,
  plan,
  empty,
  onWords,
  onNewWords,
  onMemory,
  onReview,
  onGrammar,
  onGrammarPractice,
  onWrong,
  onStories,
  onStory,
  onImport,
  onProgress,
  onPlan,
}: {
  data: Notebook;
  plan: ReturnType<typeof dailyStudy>;
  empty: boolean;
  onWords: () => void;
  onNewWords: () => void;
  onMemory: () => void;
  onReview: () => void;
  onGrammar: (note: Grammar) => void;
  onGrammarPractice: () => void;
  onWrong: (attempt: ExamAttempt) => void;
  onStories: () => void;
  onStory: (story: Story) => void;
  onImport: () => void;
  onProgress: () => void;
  onPlan: () => void;
}) {
  const { code } = useLanguage();
  const [lastId, setLastId] = useState<string | null>(null);
  useEffect(() => {
    let open = true;
    void recall(lastStoryKey(code)).then((id) => {
      if (open) setLastId(id);
    });
    return () => {
      open = false;
    };
  }, [code]);
  const unread = plan.stories.filter((story) => !story.read);
  const story =
    unread.find((row) => row.id === lastId) ?? unread.at(-1) ?? null;
  const saved = story
    ? data.words.filter(
        (word) =>
          word.storyId === story.id || word.storyIds?.includes(story.id),
      ).length
    : 0;
  const note = data.grammar.at(-1);
  const total = plan.pending + plan.completed + plan.goal;
  const done = plan.completed + plan.goal - plan.remainingNew;
  const left = plan.pending + plan.remainingNew;
  const tasks = [
    plan.pending && `${plan.pending} tekrar`,
    plan.remainingNew && `${plan.remainingNew} yeni`,
  ]
    .filter(Boolean)
    .join(", ");
  const study = done ? "Çalışmaya devam et" : "Çalışmaya başla";
  const action = plan.memoryDue
    ? { label: study, onPress: onMemory }
    : plan.reviewDue
      ? { label: study, onPress: onReview }
      : !left
        ? { label: "Bir hikâye oku", onPress: onStories }
        : plan.pendingLearning
          ? { label: study, onPress: onNewWords }
          : plan.availableNew
            ? { label: "Yeni kelimeleri seç", onPress: onWords }
            : { label: "Kelime eklemeye git", onPress: onWords };
  return (
    <>
      <HouseCard
        total={total}
        done={done}
        title={
          empty
            ? "İlk çalışma gününü başlat"
            : left
              ? `${left} kelime kaldı`
              : "Bugünkü işin bitti"
        }
        detail={
          empty
            ? "Kelime ekle veya bir hikâye içe aktar."
            : left
              ? `${tasks}.${plan.estimatedMinutes ? ` Yaklaşık ${plan.estimatedMinutes} dakika.` : ""}`
              : `${plan.completed} tekrar, ${plan.learned} yeni kelime.`
        }
        action={action}
      />
      <Heading>{empty ? "Buradan başla" : "Kaldığın yerden"}</Heading>
      {empty && (
        <ListRow
          title="Hikâye içe aktar"
          detail="PDF, Markdown veya düz metin"
          onPress={onImport}
        />
      )}
      {story && (
        <ListRow
          foreign
          title={story.title}
          accessibilityLabel={`Oku: ${story.title}`}
          detail={`${["Hikâye", story.level].filter(Boolean).join(", ")}. ${saved ? `${saved} kelime kaydettin.` : "Henüz kelime kaydetmedin."}`}
          onPress={() => onStory(story)}
        />
      )}
      {note && (
        <ListRow
          title={note.title}
          detail="Son gramer notun"
          onPress={() => onGrammar(note)}
        />
      )}
      {plan.grammarPending > 0 && (
        <ListRow
          title="Gramer tekrarı"
          detail={`${plan.grammarPending} kart bugün çalışılabilir`}
          onPress={onGrammarPractice}
        />
      )}
      {plan.wrongCount > 0 && (
        <ListRow
          title="Yanlışların"
          accessibilityLabel={`Yanlışların: ${plan.wrongCount} soru tekrar bekliyor`}
          detail={`${plan.wrongCount} soru tekrar bekliyor`}
          onPress={() => onWrong(plan.wrong[0].attempt)}
        />
      )}
      <ListRow
        title={
          plan.streak.current
            ? `${plan.streak.current} günlük seri`
            : "İlerlemem"
        }
        accessibilityLabel={`İlerlemem: ${plan.streak.current ? `${plan.streak.current} günlük seri, ` : ""}haftalık özet ve istatistikler`}
        detail="Haftalık özet ve istatistikler"
        onPress={onProgress}
      />
      <ListRow
        title="Hedef ve tekrar ayarları"
        detail={`Günde ${plan.goal} yeni kelime`}
        onPress={onPlan}
      />
    </>
  );
}
