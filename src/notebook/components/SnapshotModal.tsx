import { rounded } from "../../theme";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { SnapshotController } from "../hooks/useSnapshots";
import { colors, styles } from "../styles";
import { Button } from "./ui";

const sizeLabel = (bytes: number) =>
  bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} KB`;
const dateLabel = (value: string) =>
  new Date(value).toLocaleString("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export function SnapshotModal({
  controller: c,
}: {
  controller: SnapshotController;
}) {
  return (
    <Modal
      visible={c.open}
      transparent
      animationType="fade"
      onRequestClose={c.close}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.h2}>Otomatik kopyalar</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Otomatik kopyalar penceresini kapat"
              disabled={c.working}
              onPress={c.close}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={[
              styles.modalBody,
              { paddingTop: 20, gap: 12 },
            ]}
          >
            <Text style={styles.muted}>
              Defter değişmeden önce en fazla 10 dakikada bir kopyası alınır.
              Son 50 kopya ve son 30 günün her günü için bir kopya saklanır;
              daha eskileri silinir. Kopyalar bütün dillerini içerir. Geri
              döndüğünde mevcut defter de yeni bir kopya olarak korunur.
            </Text>
            {c.loading && <ActivityIndicator color={colors.blue} />}
            {!c.loading && !c.snapshots.length && !c.error && (
              <Text style={styles.hint}>Henüz otomatik kopya yok.</Text>
            )}
            {c.snapshots.map((snapshot) => {
              const active = c.selected === snapshot.id;
              return (
                <View
                  key={snapshot.id}
                  style={[s.row, active && s.selected]}
                  accessibilityLabel={`Kopya ${dateLabel(snapshot.createdAt)}`}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>{dateLabel(snapshot.createdAt)}</Text>
                    <Text style={styles.hint}>{sizeLabel(snapshot.size)}</Text>
                  </View>
                  {active ? (
                    <View style={s.actions}>
                      <Button
                        small
                        secondary
                        disabled={c.working}
                        onPress={() => c.setSelected(null)}
                      >
                        Vazgeç
                      </Button>
                      <Button
                        small
                        danger
                        disabled={c.working}
                        onPress={() => {
                          void c.restore(snapshot.id);
                        }}
                      >
                        {c.working ? "Dönülüyor…" : "Eminim, bu kopyaya dön"}
                      </Button>
                    </View>
                  ) : (
                    <Button
                      small
                      secondary
                      disabled={c.working}
                      onPress={() => c.setSelected(snapshot.id)}
                    >
                      Bu kopyaya dön
                    </Button>
                  )}
                </View>
              );
            })}
            {!!c.error && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {c.error}
              </Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: rounded(10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.blue, backgroundColor: colors.pale },
  label: { fontSize: 15, fontWeight: "600", color: colors.ink },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
