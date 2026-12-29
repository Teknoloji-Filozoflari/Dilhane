import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Word } from "../../model";
import { theme, rounded } from "../../theme";
import type { WordLink } from "../../word-links";
import { styles } from "../styles";

// Synonyms or antonyms of a card. The ones that have a card open it.
export function WordLinks({
  label,
  links,
  onOpen,
}: {
  label: string;
  links: WordLink[];
  onOpen: (word: Word) => void;
}) {
  if (!links.length) return null;
  return (
    <View style={styles.detailSection}>
      <Text style={styles.label}>{label}</Text>
      <View style={s.row}>
        {links.map(({ name, card }) =>
          card ? (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`${name} kartını aç`}
              onPress={() => onOpen(card)}
              style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}
            >
              <Text style={s.linkText}>{name}</Text>
            </Pressable>
          ) : (
            <Text key={name} selectable style={[styles.detailText, s.plain]}>
              {name}
            </Text>
          ),
        )}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  link: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: rounded(22),
    borderWidth: 1,
    borderColor: theme.accent,
    backgroundColor: theme.surface,
  },
  linkText: { color: theme.accent, fontSize: 16, fontWeight: "600" },
  plain: { paddingHorizontal: 6 },
});
