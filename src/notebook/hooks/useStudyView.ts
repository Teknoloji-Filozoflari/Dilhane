import { useState } from "react";

// The parts of the stories page on a phone.
export type StoryTab = "list" | "notes" | "advice";

// Keep view preferences alive when switching between screens.
export function useStudyView(phone: boolean) {
  const [wordSection, setWordSection] = useState<
    "cards" | "review" | "memorization" | "practice" | "graph"
  >("cards");
  const [memorizationFilter, setMemorizationFilter] = useState<
    "due" | "learning"
  >("due");
  const [scheduledOnly, setScheduledOnly] = useState(false);
  const [storyTab, setStoryTab] = useState<StoryTab>("list");
  // A phone fits a few more words per line at a slightly smaller size.
  const normalSize = phone ? 20 : 22;
  const [readerSize, setReaderSize] = useState(normalSize);
  const [readerSpacing, setReaderSpacing] = useState(1.9);
  const [readerSettingsOpen, setReaderSettingsOpen] = useState(false);
  const [noteSearch, setNoteSearch] = useState("");
  const [noteCategory, setNoteCategory] = useState("all");
  const [notePage, setNotePage] = useState(1);
  return {
    storyTab,
    setStoryTab,
    wordReview: {
      wordSection,
      setWordSection,
      memorizationFilter,
      setMemorizationFilter,
      scheduledOnly,
      setScheduledOnly,
    },
    readerSettings: {
      normalSize,
      readerSize,
      setReaderSize,
      readerSpacing,
      setReaderSpacing,
      readerSettingsOpen,
      setReaderSettingsOpen,
    },
    noteFilters: {
      noteSearch,
      setNoteSearch,
      noteCategory,
      setNoteCategory,
      notePage,
      setNotePage,
    },
  };
}
export type StudyView = ReturnType<typeof useStudyView>;
