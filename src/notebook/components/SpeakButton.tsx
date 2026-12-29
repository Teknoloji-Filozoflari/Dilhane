import { rounded } from "../../theme";
import { Pressable, StyleSheet, Text } from "react-native";
import { speak, useSpeechAvailable } from "../../speech";
import { useLanguage } from "../language";
import { colors } from "../styles";

export function SpeakButton({ text }: { text: string }) {
  const { locale } = useLanguage();
  const available = useSpeechAvailable(locale);
  if (!text.trim() || !available) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`“${text}” telaffuzunu dinle`}
      onPress={() => speak(text, undefined, locale)}
      hitSlop={8}
      style={({ pressed }) => [s.button, pressed && { opacity: 0.6 }]}
    >
      <Text style={s.icon}>🔊</Text>
    </Pressable>
  );
}
const s = StyleSheet.create({
  button: {
    minWidth: 36,
    minHeight: 36,
    borderRadius: rounded(18),
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  icon: { fontSize: 16 },
});
