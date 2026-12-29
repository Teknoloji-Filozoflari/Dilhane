import { rounded } from "../theme";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button, Field } from "../notebook/components/ui";
import { colors, styles } from "../notebook/styles";
import {
  checkServer,
  parseServerAddress,
  type Connection,
} from "../server-address";

const CHOICES = [
  {
    mode: "local",
    title: "Bu telefonda",
    text: "İnternet ve sunucu gerekmez; kayıtlar burada kalır.",
  },
  {
    mode: "server",
    title: "Kendi sunucumda",
    text: "Bilgisayarındaki defterin aynısını açar; eklediklerin sunucuya kaydolur.",
  },
] as const;

export function ConnectionModal({
  current,
  onSave,
  onClose,
}: {
  current: Connection;
  onSave: (next: Connection) => Promise<void>;
  onClose: () => void;
}) {
  const [mode, setMode] = useState(current.mode);
  const [address, setAddress] = useState(current.origin);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    setError("");
    try {
      let origin = current.origin;
      if (mode === "server") {
        origin = parseServerAddress(address);
        await checkServer(origin, fetch);
      }
      await onSave({ mode, origin });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
      setBusy(false);
    }
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text accessibilityRole="header" style={styles.h2}>
              Defterin nerede dursun?
            </Text>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.modalBody,
              { paddingTop: 20, gap: 10 },
            ]}
          >
            {CHOICES.map((choice) => {
              const selected = mode === choice.mode;
              return (
                <Pressable
                  key={choice.mode}
                  accessibilityRole="radio"
                  accessibilityLabel={choice.title}
                  accessibilityState={{ checked: selected }}
                  disabled={busy}
                  onPress={() => {
                    setMode(choice.mode);
                    setError("");
                  }}
                  style={[s.choice, selected && s.selected]}
                >
                  <Text style={s.title}>
                    {selected ? "◉" : "○"} {choice.title}
                  </Text>
                  <Text style={styles.hint}>{choice.text}</Text>
                </Pressable>
              );
            })}
            {mode === "server" && (
              <>
                <Field
                  label="Sunucu adresi"
                  value={address}
                  onChange={(value) => {
                    setAddress(value);
                    setError("");
                  }}
                  placeholder="192.168.1.20:8081"
                  plain
                />
                <Text style={styles.hint}>
                  Evde sunucunun yerel adresini, dışarıdan erişim için https://
                  ile başlayan adresini yaz. Parolayı sonraki ekranda girersin.
                </Text>
              </>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {error}
              </Text>
            )}
          </ScrollView>
          <View style={styles.modalFooter}>
            <Button secondary disabled={busy} onPress={onClose}>
              Vazgeç
            </Button>
            <Button
              disabled={busy || (mode === "server" && !address.trim())}
              onPress={() => {
                void submit();
              }}
            >
              {mode === "local"
                ? "Bu telefonu kullan"
                : busy
                  ? "Bağlanılıyor…"
                  : "Bağlan"}
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
const s = StyleSheet.create({
  choice: {
    padding: 14,
    gap: 4,
    borderRadius: rounded(10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.blue, backgroundColor: colors.pale },
  title: { fontSize: 16, fontWeight: "600", color: colors.ink },
});
