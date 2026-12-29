// Building blocks shared by the exam desk screens.
import React from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { theme as t, cardFrame, rounded } from "../theme";
import { type ExamQuestion } from "../exams";

export const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
export const newQuestion = (): ExamQuestion => ({
  id: uid(),
  prompt: "",
  passage: "",
  kind: "choice",
  options: ["", "", "", ""],
  answer: "",
  explanation: "",
});
export function Action({
  label,
  onPress,
  primary = false,
  disabled = false,
  wide = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  // Shares the line evenly with the buttons beside it.
  wide?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        s.button,
        primary && s.primary,
        wide && { flex: 1, alignItems: "center" },
        disabled && { opacity: 0.45 },
      ]}
    >
      <Text style={[s.buttonText, primary && { color: t.onAccent }]}>
        {label}
      </Text>
    </Pressable>
  );
}
export function Input({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        maxLength={multiline ? 100000 : 2000}
        style={[
          s.input,
          multiline && { minHeight: 90, textAlignVertical: "top" },
        ]}
      />
    </View>
  );
}
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export const s = StyleSheet.create({
  yearGroup: { gap: 14, marginTop: 8 },
  yearHeader: { flexDirection: "row", alignItems: "center", gap: 16 },
  yearTitle: { fontSize: 21, fontWeight: "600", color: t.ink },
  yearLine: { flex: 1, height: 1, backgroundColor: t.line },
  testGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  testCard: {
    flexBasis: 300,
    flexGrow: 1,
    maxWidth: "100%",
    padding: 18,
    gap: 12,
  },
  testTitle: { fontSize: 17, fontWeight: "600", color: t.ink },
  sourceToggle: { fontSize: 12, color: t.muted, paddingVertical: 6 },
  container: { gap: 20 },
  hero: {
    padding: 28,
    backgroundColor: t.accentSoft,
    borderRadius: rounded(18),
    gap: 15,
  },
  eyebrow: {
    color: t.accent,
    letterSpacing: 2,
    fontWeight: "700",
    fontSize: 11,
  },
  heading: { color: t.ink, fontSize: 32, fontWeight: "600" },
  title: { color: t.ink, fontSize: 20, fontWeight: "600" },
  muted: { color: t.muted, fontSize: 14, lineHeight: 23 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  between: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  card: {
    ...cardFrame,
    padding: 23,
    borderRadius: rounded(14),
    gap: 17,
  },
  resume: {
    padding: 20,
    borderRadius: rounded(12),
    backgroundColor: t.successSoft,
    flexDirection: "row",
    gap: 15,
    alignItems: "center",
  },
  tag: { color: t.accent, fontSize: 12, fontWeight: "700" },
  button: {
    maxWidth: "100%",
    flexShrink: 1,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: rounded(8),
    borderWidth: 1,
    borderColor: t.line,
    backgroundColor: t.surface,
  },
  primary: { backgroundColor: t.accent, borderColor: t.accent },
  buttonText: {
    color: t.ink,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    flexShrink: 1,
  },
  field: { gap: 8 },
  label: { color: t.ink, fontSize: 13, fontWeight: "600" },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: t.field,
    borderRadius: rounded(8),
    padding: 12,
    fontSize: 16,
    color: t.ink,
    backgroundColor: t.surface,
  },
  overlay: {
    flex: 1,
    backgroundColor: t.overlay,
    padding: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  modal: {
    width: "100%",
    maxWidth: 780,
    maxHeight: "92%",
    backgroundColor: t.surface,
    borderRadius: rounded(18),
    padding: 22,
    gap: 16,
  },
  error: {
    padding: 15,
    color: t.danger,
    backgroundColor: t.dangerSoft,
    borderRadius: rounded(8),
  },
  number: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 9,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: t.line,
    borderRadius: rounded(8),
    backgroundColor: t.surface,
  },
  passage: {
    backgroundColor: t.background,
    padding: 20,
    borderRadius: rounded(10),
  },
  reading: { fontSize: 18, color: t.ink, lineHeight: 29 },
  option: {
    padding: 15,
    borderWidth: 1,
    borderColor: t.line,
    borderRadius: rounded(9),
  },
  result: {
    padding: 20,
    borderRadius: rounded(12),
    backgroundColor: t.successSoft,
    gap: 12,
  },
});
