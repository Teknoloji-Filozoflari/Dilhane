import { rounded } from "../../theme";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { dailyStudy } from "../../daily-study";
import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from "../../languages";
import type { Notebook } from "../../model";
import { snapshotsSupported } from "../../storage";
import type { LibraryController } from "../hooks/useLibrary";
import { usePhone } from "../mobile/phone";
import { Sheet } from "../mobile/Sheet";
import { colors, styles } from "../styles";
import { Button } from "./ui";

type Props = {
  controller: LibraryController;
  onClose: () => void;
  // Where nothing keeps automatic copies, a backup is offered before removal.
  onBackup: () => void;
};

function contents(desk: Notebook) {
  const parts: [number, string][] = [
    [desk.words.length, "kelime"],
    [desk.stories.length, "hikâye"],
    [desk.storyNotes?.length ?? 0, "hikâye notu"],
    [desk.grammar.length, "gramer notu"],
    [desk.exams?.tests.length ?? 0, "test"],
  ];
  return parts
    .filter(([count]) => count)
    .map(([count, name]) => `${count} ${name}`)
    .join(", ");
}

export function LanguageBadge({
  code,
  active,
  small,
}: {
  code: LanguageCode;
  active?: boolean;
  small?: boolean;
}) {
  return (
    <View style={[s.badge, active && s.badgeActive, small && s.badgeSmall]}>
      <Text
        style={[
          s.badgeText,
          active && { color: "#252D38" },
          small && { fontSize: 12 },
        ]}
      >
        {code.toUpperCase()}
      </Text>
    </View>
  );
}

// Which language is being studied: switch, start another one or remove one.
export function LanguagePicker({ controller: c, onClose, onBackup }: Props) {
  const { phone } = usePhone();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<LanguageCode | null>(null);
  const [now] = useState(() => Date.now());
  const removed = removing && c.library.desks[removing];
  const missing = LANGUAGE_CODES.filter((code) => !c.library.desks[code]);
  const blocked = c.busy || !!c.storageError;
  function row(code: LanguageCode) {
    const desk = c.library.desks[code]!;
    const active = code === c.language;
    const due = dailyStudy(desk, now).pending;
    return (
      <View key={code} style={s.row}>
        <Pressable
          accessibilityRole="radio"
          accessibilityLabel={LANGUAGES[code].name}
          aria-checked={active}
          accessibilityState={{ checked: active, disabled: c.busy }}
          disabled={c.busy}
          onPress={() => {
            onClose();
            if (!active) c.select(code);
          }}
          style={({ pressed }) => [s.choice, pressed && { opacity: 0.6 }]}
        >
          <LanguageBadge code={code} active={active} />
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{LANGUAGES[code].name}</Text>
            <Text style={styles.hint}>
              {desk.words.length} kelime,{" "}
              {due ? `${due} tekrar bekliyor` : "bekleyen tekrar yok"}
            </Text>
          </View>
          {active && <Text style={s.tick}>✓</Text>}
        </Pressable>
        {c.languages.length > 1 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${LANGUAGES[code].name} dilini kaldır`}
            disabled={blocked}
            onPress={() => setRemoving(code)}
            style={styles.closeButton}
          >
            <Text style={styles.closeText}>×</Text>
          </Pressable>
        )}
      </View>
    );
  }
  const title = removing
    ? `${LANGUAGES[removing].name} kaldırılsın mı?`
    : adding
      ? "Hangi dili ekleyelim?"
      : "Hangi dili çalışıyorsun?";
  const closeLabel = "Dil penceresini kapat";
  const content = (
    <>
      {removing && removed ? (
        <View style={s.part}>
          <Text style={styles.muted}>
            {contents(removed)
              ? `Bu dildeki bütün kayıtların silinecek: ${contents(removed)}.`
              : "Bu dilde henüz kayıt yok."}{" "}
            Diğer dillerin değişmez.
          </Text>
          <Text style={styles.muted}>
            {snapshotsSupported
              ? "Önce otomatik bir kopya alınır; Otomatik kopyalar bölümünden geri dönebilirsin."
              : "Bu telefonda otomatik kopya tutulmuyor. Kaldırmadan önce yedeğini indir; sonra geri getirmenin tek yolu o."}
          </Text>
          <View style={styles.actions}>
            <Button secondary onPress={() => setRemoving(null)}>
              Vazgeç
            </Button>
            {!snapshotsSupported && (
              <Button
                onPress={() => {
                  onClose();
                  onBackup();
                }}
              >
                Önce yedeği indir
              </Button>
            )}
            <Button
              danger
              disabled={blocked}
              onPress={() => {
                void c.remove(removing).then((ok) => {
                  if (ok) setRemoving(null);
                });
              }}
            >
              {`${LANGUAGES[removing].name} dilini kaldır`}
            </Button>
          </View>
        </View>
      ) : adding ? (
        <View style={s.part}>
          {missing.map((code) => (
            <Pressable
              key={code}
              accessibilityRole="button"
              accessibilityLabel={`${LANGUAGES[code].name} ekle`}
              disabled={blocked}
              onPress={() => {
                void c.add(code).then((ok) => {
                  if (ok) onClose();
                });
              }}
              style={({ pressed }) => [
                s.row,
                s.choice,
                (pressed || blocked) && { opacity: 0.6 },
              ]}
            >
              <LanguageBadge code={code} />
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{LANGUAGES[code].name}</Text>
                <Text style={styles.hint}>
                  {LANGUAGES[code].dictionary
                    ? "Otomatik sözlük ve Türkçe anlam var"
                    : "Kelimeleri kendin yazarsın"}
                </Text>
              </View>
            </Pressable>
          ))}
          <View style={styles.actions}>
            <Button secondary onPress={() => setAdding(false)}>
              Geri
            </Button>
          </View>
        </View>
      ) : (
        <View style={s.part}>
          <View accessibilityRole="radiogroup">{c.languages.map(row)}</View>
          {!!missing.length && (
            <Pressable
              accessibilityRole="button"
              disabled={blocked}
              onPress={() => setAdding(true)}
              style={({ pressed }) => [
                s.add,
                (pressed || blocked) && { opacity: 0.6 },
              ]}
            >
              <Text style={s.addText}>+ Dil ekle</Text>
            </Pressable>
          )}
        </View>
      )}
    </>
  );
  if (phone)
    return (
      <Sheet title={title} closeLabel={closeLabel} onClose={onClose}>
        {content}
      </Sheet>
    );
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modal, s.modal]}>
          <View style={styles.modalHeader}>
            <Text accessibilityRole="header" style={styles.h2}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={s.body}>{content}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  modal: { maxWidth: 460 },
  body: { paddingHorizontal: 22, paddingBottom: 22, paddingTop: 8 },
  part: { gap: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  choice: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 64,
    paddingVertical: 10,
  },
  badge: {
    width: 42,
    height: 42,
    borderRadius: rounded(11),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.line,
  },
  badgeSmall: { width: 30, height: 30, borderRadius: rounded(8) },
  badgeActive: { backgroundColor: colors.glow },
  badgeText: { fontSize: 14, fontWeight: "700", color: colors.ink },
  name: { fontSize: 17, fontWeight: "600", color: colors.ink },
  tick: { fontSize: 20, color: colors.blue, paddingHorizontal: 6 },
  add: { minHeight: 52, justifyContent: "center" },
  addText: { fontSize: 16, fontWeight: "600", color: colors.blue },
});
