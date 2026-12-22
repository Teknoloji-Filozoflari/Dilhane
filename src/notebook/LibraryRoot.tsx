import { ActivityIndicator, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LANGUAGES } from "../languages";
import { useLibrary } from "./hooks/useLibrary";
import { LanguageContext } from "./language";
import { NotebookApp } from "./NotebookApp";
import { colors, styles } from "./styles";

// Another language is another notebook: the whole app starts again on it, so
// nothing on screen or still running can mix two languages.
export function LibraryRoot() {
  const controller = useLibrary();
  if (!controller.ready)
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator size="large" color={colors.ink} />
        <Text style={styles.muted}>Defterin açılıyor…</Text>
      </SafeAreaView>
    );
  return (
    <LanguageContext.Provider value={LANGUAGES[controller.language]}>
      <NotebookApp key={controller.language} library={controller} />
    </LanguageContext.Provider>
  );
}
