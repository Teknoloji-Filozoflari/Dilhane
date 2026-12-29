import { theme, rounded } from "../../theme";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, styles } from "../styles";
export function Button({
  children,
  onPress,
  secondary = false,
  danger = false,
  disabled = false,
  small = false,
  label,
}: {
  children: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  small?: boolean;
  // Tells apart buttons with the same text; starts with that text.
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        danger && styles.dangerButton,
        small && styles.smallButton,
        (pressed || disabled) && { opacity: 0.55 },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          secondary && { color: colors.ink },
          danger && { color: theme.danger },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  value,
  onChange,
  multiline = false,
  placeholder = "",
  large = false,
  plain = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  placeholder?: string;
  large?: boolean;
  // For paths and codes: no automatic capitals or spelling corrections.
  plain?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        autoCapitalize={plain ? "none" : "sentences"}
        autoCorrect={!plain}
        maxLength={large ? 100000 : multiline ? 10000 : 500}
        style={[
          styles.input,
          multiline && {
            minHeight: large ? 220 : 90,
            textAlignVertical: "top",
          },
        ]}
      />
    </View>
  );
}
export function PasswordField({
  label,
  value,
  onChange,
  onSubmit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={256}
        placeholderTextColor={theme.muted}
        style={styles.input}
      />
    </View>
  );
}
export function Blank({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.h2}>{title}</Text>
      <Text style={styles.muted}>{description}</Text>
    </View>
  );
}

// A row of mutually exclusive choices.
export function Choices({
  label,
  value,
  options,
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  options: { value: number; label: string }[];
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  // A value set outside the app still shows up as the selected choice.
  const all = options.some((item) => item.value === value)
    ? options
    : [...options, { value, label: `${value}` }];
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <View accessibilityRole="radiogroup" style={choice.row}>
        {all.map((item) => {
          const checked = item.value === value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="radio"
              accessibilityLabel={item.label}
              aria-checked={checked}
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => onChange(item.value)}
              style={[choice.chip, checked && choice.selected]}
            >
              <Text style={[choice.text, checked && { color: colors.blue }]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const choice = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "center",
  },
  chip: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: rounded(999),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.blue, backgroundColor: colors.pale },
  text: { fontSize: 14, fontWeight: "600", color: colors.ink },
});
