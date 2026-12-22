import {
  setThemePreference,
  themePreference,
  type ThemePreference,
} from "../../theme";
import { connection, storageText } from "../../shell";
import type { Topic } from "../../topics";
import React from "react";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import logo from "../../../assets/logo.png";
import { useLanguage } from "../language";
import { styles } from "../styles";
import type { GrammarSection, Page } from "../types";
import { LanguageBadge } from "./LanguagePicker";
const navigation: { key: Page; title: string; number: string }[] = [
  { key: "today", title: "Bugün", number: "00" },
  { key: "stories", title: "Hikâyeler", number: "01" },
  { key: "words", title: "Kelimelerim", number: "02" },
  { key: "grammar", title: "Gramer", number: "03" },
  { key: "exams", title: "Sınavlar", number: "04" },
];
type Props = {
  desktop: boolean;
  page: Page;
  grammarSection: GrammarSection;
  grammarExpanded: boolean;
  grammarTopicId: string;
  grammarTopics: Topic[];
  examTopics: Topic[];
  examTopicId: string;
  examsExpanded: boolean;
  setExamsExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  goToGrammarTopic: (id: string) => void;
  goToExamTopic: (id: string) => void;
  setGrammarExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  go: (page: Page) => void;
  goToTenses: () => void;
  goToModality: () => void;
  goToLessons: () => void;
  openLanguages: () => void;
  storageError: string;
  busy: boolean;
  backup: () => void;
  restore: () => void;
  snapshots?: () => void;
  system?: () => void;
  translationSetup?: () => void;
  translationInstalling?: boolean;
};
const themeLabels: Record<ThemePreference, string> = {
  system: "Sistem",
  light: "Açık",
  dark: "Koyu",
};
const nextTheme: Record<ThemePreference, ThemePreference> = {
  system: "light",
  light: "dark",
  dark: "system",
};
export function Navigation({
  desktop,
  page,
  grammarSection,
  grammarExpanded,
  grammarTopicId,
  grammarTopics,
  examTopics,
  examTopicId,
  examsExpanded,
  setExamsExpanded,
  goToGrammarTopic,
  goToExamTopic,
  setGrammarExpanded,
  go,
  goToTenses,
  goToModality,
  goToLessons,
  openLanguages,
  storageError,
  busy,
  backup,
  restore,
  snapshots,
  system,
  translationSetup,
  translationInstalling = false,
}: Props) {
  const language = useLanguage();
  const grammarItems = [
    {
      key: "notes",
      label: "Genel konular",
      active: grammarSection === "notes" && !grammarTopicId,
      action: () => goToGrammarTopic(""),
    },
    ...(language.grammarGuide
      ? [
          {
            key: "tenses",
            label: "Tense",
            active: grammarSection === "tenses",
            action: goToTenses,
          },
          {
            key: "modality",
            label: "Modality",
            active: grammarSection === "modality",
            action: goToModality,
          },
          {
            key: "lessons",
            label: "Konu anlatımları",
            active: grammarSection === "lessons",
            action: goToLessons,
          },
        ]
      : []),
    ...grammarTopics.map((t) => ({
      key: t.id,
      label: t.title,
      active: grammarSection === "notes" && grammarTopicId === t.id,
      action: () => goToGrammarTopic(t.id),
    })),
  ];
  const examItems = [{ id: "", title: "Genel testler" }, ...examTopics].map(
    (t) => ({
      key: t.id,
      label: t.title,
      active: examTopicId === t.id,
      action: () => goToExamTopic(t.id),
    }),
  );
  function submenu(section: "grammar" | "exams", mobile = false) {
    return (
      <View style={mobile ? styles.mobileSubnav : styles.subNavigation}>
        {(section === "grammar" ? grammarItems : examItems).map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={`${section === "grammar" ? "Gramer" : "Sınavlar"} alt başlık: ${item.label}`}
            accessibilityState={{ selected: page === section && item.active }}
            onPress={item.action}
            style={[
              mobile ? styles.mobileSubnavItem : styles.subNavItem,
              page === section && item.active && styles.activeNav,
            ]}
          >
            <Text
              style={[
                styles.subNavLabel,
                page === section && item.active && styles.activeText,
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }
  return (
    <ScrollView
      nativeID="study-navigation"
      style={{
        width: desktop ? 244 : "100%",
        flexGrow: 0,
        flexShrink: 0,
        maxHeight: desktop ? "100%" : "50%",
      }}
      contentContainerStyle={[
        styles.sidebar,
        { width: "100%", flexGrow: 1 },
        !desktop && styles.mobileHeader,
      ]}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
    >
      <View style={styles.brandRow}>
        <Image
          source={logo}
          style={styles.logo}
          accessibilityIgnoresInvertColors
        />
        <View>
          <Text style={styles.brand}>Dilhane</Text>
          <Text style={styles.brandSubtitle}>KİŞİSEL DİL DEFTERİ</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Öğrenilen dil: ${language.name}. Değiştir`}
        disabled={busy}
        onPress={openLanguages}
        style={({ pressed }) => [
          styles.languageButton,
          pressed && { opacity: 0.6 },
        ]}
      >
        <LanguageBadge code={language.code} active />
        <Text style={styles.languageName}>{language.name}</Text>
        <Text style={styles.navChevron}>⌄</Text>
      </Pressable>
      {desktop && <Text style={styles.navCaption}>ÇALIŞMA MASAM</Text>}
      <View style={[styles.navigation, !desktop && styles.mobileNavigation]}>
        {navigation.map((tab) => (
          <View key={tab.key} style={!desktop && styles.mobileNavGroup}>
            <Pressable
              accessibilityRole="tab"
              aria-selected={page === tab.key}
              accessibilityState={{ selected: page === tab.key }}
              onPress={() =>
                tab.key === "grammar" && page === "grammar"
                  ? setGrammarExpanded((value) => !value)
                  : tab.key === "exams" && page === "exams"
                    ? setExamsExpanded((value) => !value)
                    : go(tab.key)
              }
              style={[
                styles.navItem,
                !desktop && styles.mobileNavItem,
                page === tab.key && styles.activeNav,
              ]}
            >
              <Text
                style={[
                  styles.navNumber,
                  page === tab.key && styles.activeText,
                ]}
              >
                {tab.number}
              </Text>
              <Text
                style={[
                  styles.navLabel,
                  !desktop && { fontSize: 12 },
                  page === tab.key && styles.activeText,
                ]}
              >
                {tab.title}
              </Text>
              {(tab.key === "grammar" || tab.key === "exams") && (
                <Text style={styles.navChevron}>
                  {(tab.key === "grammar" ? grammarExpanded : examsExpanded)
                    ? "⌄"
                    : "›"}
                </Text>
              )}
            </Pressable>
            {desktop &&
              tab.key === "grammar" &&
              grammarExpanded &&
              submenu("grammar")}
            {desktop &&
              tab.key === "exams" &&
              examsExpanded &&
              submenu("exams")}
          </View>
        ))}
      </View>
      {!desktop &&
        page === "grammar" &&
        grammarExpanded &&
        submenu("grammar", true)}
      {!desktop && page === "exams" && examsExpanded && submenu("exams", true)}
      <View style={[styles.sidebarFooter, !desktop && styles.mobileFooter]}>
        {desktop && (
          <Text style={styles.sidebarQuote}>
            Her gün biraz.{"\n"}Her kelimede ileri.
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={!!storageError || busy}
          onPress={backup}
          style={styles.textButton}
        >
          <Text style={styles.footerLink}>↗ Yedeği indir</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={restore}
          style={styles.textButton}
        >
          <Text style={styles.footerLink}>↙ Yedekten geri yükle</Text>
        </Pressable>
        {Platform.OS === "web" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Tema: ${themeLabels[themePreference]}. Değiştir`}
            onPress={() => setThemePreference(nextTheme[themePreference])}
            style={styles.textButton}
          >
            <Text style={styles.footerLink}>
              ◐ Tema: {themeLabels[themePreference]}
            </Text>
          </Pressable>
        )}
        {snapshots && (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={snapshots}
            style={styles.textButton}
          >
            <Text style={styles.footerLink}>⟲ Otomatik kopyalar</Text>
          </Pressable>
        )}
        {system && (
          <Pressable
            accessibilityRole="button"
            onPress={system}
            style={styles.textButton}
          >
            <Text style={styles.footerLink}>⚙ Sistem ve gizlilik</Text>
          </Pressable>
        )}
        {connection() && (
          <Pressable
            accessibilityRole="button"
            onPress={() => connection()?.()}
            style={styles.textButton}
          >
            <Text style={styles.footerLink}>⇄ Sunucu bağlantısı</Text>
          </Pressable>
        )}
        {translationSetup && (
          <Pressable
            accessibilityRole="button"
            onPress={translationSetup}
            style={styles.textButton}
          >
            <Text style={styles.footerLink}>
              {translationInstalling
                ? "⇣ Türkçe çeviri kuruluyor…"
                : "⇣ Türkçe çeviriyi kur"}
            </Text>
          </Pressable>
        )}
        {desktop && (
          <Text style={styles.storageHint}>
            {storageText()}
            {"\n"}Ara sıra yedek almayı unutma.
          </Text>
        )}
      </View>
    </ScrollView>
  );
}
