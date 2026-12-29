import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { GRAMMAR_LESSONS, type GrammarLesson } from "../../grammar-lessons";
import { theme, cardFrame, rounded } from "../../theme";
import { Button } from "./ui";
import { usePhone } from "../mobile/phone";

type Props = {
  disabled: boolean;
  // Copies a short summary into the ordinary grammar note editor.
  onAddNote: (note: { title: string; body: string }) => void;
};

// Read-only lessons. Nothing here is saved in the notebook: the learner's own
// notes are made with "Notuma ekle" and live with the other grammar notes.
export function GrammarLessons({ disabled, onAddNote }: Props) {
  const { phone } = usePhone();
  const [open, setOpen] = useState<string | null>(null);
  function lesson(item: GrammarLesson) {
    const expanded = open === item.id;
    return (
      <View key={item.id} style={[s.lesson, expanded && s.lessonOpen]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Konu anlatımı: ${item.title}`}
          accessibilityState={{ expanded }}
          onPress={() => setOpen(expanded ? null : item.id)}
          style={({ pressed }) => [s.lessonButton, pressed && s.pressed]}
        >
          <View style={s.lessonCopy}>
            <Text style={s.lessonTitle}>{item.title}</Text>
            <Text style={s.summary}>{item.summary}</Text>
          </View>
          <View style={s.level}>
            <Text style={s.levelText}>{item.level}</Text>
          </View>
          <Text style={s.chevron}>{expanded ? "−" : "+"}</Text>
        </Pressable>
        {expanded && (
          <View style={s.detail}>
            {item.blocks.map((block) => (
              <View key={block.heading} style={s.block}>
                <Text accessibilityRole="header" style={s.blockTitle}>
                  {block.heading}
                </Text>
                {block.text?.map((paragraph, index) => (
                  <Text key={index} selectable style={s.paragraph}>
                    {paragraph}
                  </Text>
                ))}
                {block.rows?.map((row) => (
                  <View key={row.label} style={s.row}>
                    <Text style={s.rowLabel}>{row.label}</Text>
                    {!!row.formula && (
                      <Text selectable style={s.formula}>
                        {row.formula}
                      </Text>
                    )}
                    <Text selectable style={s.paragraph}>
                      {row.use}
                    </Text>
                    {row.examples.map((example, index) => (
                      <View key={index} style={s.example}>
                        <Text selectable style={s.english}>
                          {example.en}
                        </Text>
                        <Text selectable style={s.turkish}>
                          {example.tr}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            ))}
            <View style={s.block}>
              <Text accessibilityRole="header" style={s.blockTitle}>
                Sık yapılan hatalar
              </Text>
              {item.mistakes.map((mistake) => (
                <View key={mistake.wrong} style={s.mistake}>
                  <Text
                    selectable
                    accessibilityLabel={`Yanlış: ${mistake.wrong}`}
                    style={s.wrong}
                  >
                    {`✗ ${mistake.wrong}`}
                  </Text>
                  <Text
                    selectable
                    accessibilityLabel={`Doğru: ${mistake.right}`}
                    style={s.right}
                  >
                    {`✓ ${mistake.right}`}
                  </Text>
                  <Text selectable style={s.paragraph}>
                    {mistake.why}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={s.hint}>
              Bu anlatım değişmez ve defterine kaydedilmez. Notuma ekle, kısa
              bir özeti not düzenleyicisinde açar; kaydedersen kendi notun olur
              ve Genel konular altında, istediğin gibi düzenleyebileceğin bir
              not olarak görünür.
            </Text>
            <View style={s.actions}>
              <Button disabled={disabled} onPress={() => onAddNote(item.note)}>
                Notuma ekle
              </Button>
            </View>
          </View>
        )}
      </View>
    );
  }
  return (
    <View style={!phone && s.card}>
      {!phone && (
        <View style={s.heading}>
          <Text style={s.kicker}>
            KONU ANLATIMLARI · {GRAMMAR_LESSONS.length} KONU
          </Text>
          <Text accessibilityRole="header" style={s.title}>
            Konu anlatımları
          </Text>
          <Text style={s.description}>
            Koşul cümleleri, edilgen çatı, dolaylı anlatım, edatlar ve
            tanımlıklar için kısa Türkçe özetler, kalıplar, örnekler ve sık
            yapılan hatalar.
          </Text>
        </View>
      )}
      <View style={[s.body, phone && { padding: 0 }]}>
        <Text style={s.hint}>
          Anlatımlar kısa özetlerdir; ayrıntılı bir ders kitabının yerini
          tutmaz. İçerik bu uygulama için hazırlanmıştır ve internet
          gerektirmez.
        </Text>
        {GRAMMAR_LESSONS.map(lesson)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    ...cardFrame,
    borderRadius: rounded(22),
    overflow: "hidden",
    marginBottom: 22,
  },
  heading: {
    minHeight: 138,
    backgroundColor: theme.sidebar,
    padding: 32,
    gap: 6,
  },
  kicker: {
    color: "#E6B16A",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  title: { color: theme.onDark, fontSize: 28, fontWeight: "700" },
  description: { color: "#DBDFE6", fontSize: 14, lineHeight: 21 },
  body: { padding: 16, gap: 12 },
  lesson: {
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: rounded(10),
    overflow: "hidden",
  },
  lessonOpen: { borderColor: theme.accent },
  lessonButton: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  lessonCopy: { flex: 1, gap: 4 },
  lessonTitle: { fontSize: 17, fontWeight: "700", color: theme.ink },
  summary: { fontSize: 14, lineHeight: 21, color: theme.muted },
  level: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: rounded(5),
    backgroundColor: theme.accentSoft,
  },
  levelText: { fontSize: 12, fontWeight: "700", color: theme.accent },
  chevron: { fontSize: 22, color: theme.accent },
  pressed: { opacity: 0.78 },
  detail: {
    borderTopWidth: 1,
    borderTopColor: theme.line,
    padding: 16,
    gap: 18,
    backgroundColor: theme.background,
  },
  block: { gap: 10 },
  blockTitle: { fontSize: 18, fontWeight: "700", color: theme.accent },
  paragraph: { fontSize: 16, lineHeight: 26, color: theme.ink },
  row: {
    gap: 8,
    padding: 14,
    borderRadius: rounded(8),
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  rowLabel: { fontSize: 16, fontWeight: "700", color: theme.ink },
  formula: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: rounded(6),
    backgroundColor: theme.accentSoft,
    color: theme.accent,
    fontSize: 15,
    fontWeight: "600",
    overflow: "hidden",
  },
  example: { gap: 2, paddingLeft: 10 },
  english: { fontSize: 16, lineHeight: 24, color: theme.ink },
  turkish: { fontSize: 14, lineHeight: 22, color: theme.muted },
  mistake: {
    gap: 4,
    padding: 14,
    borderRadius: rounded(8),
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  wrong: { fontSize: 16, lineHeight: 24, color: theme.danger },
  right: { fontSize: 16, lineHeight: 24, color: theme.accent },
  hint: { fontSize: 14, lineHeight: 22, color: theme.muted },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
});
