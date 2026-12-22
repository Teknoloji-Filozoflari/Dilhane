import { useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import type { Notebook } from "../../model";
import { theme } from "../../theme";
import { WORD_TYPES } from "../../word-types";
import {
  WORD_PACKS,
  applyPackImport,
  packStatus,
  planPackImport,
  type WordPack,
} from "../../word-packs";
import { Button } from "./ui";
import { styles } from "../styles";
import { makeId, type Persist } from "../types";

type Props = {
  data: Notebook;
  persist: Persist;
  disabled: boolean;
  onClose: () => void;
};

const typeName = (type: string) =>
  WORD_TYPES.find(([key]) => key === type)?.[1] ?? type;

// Ready-made packs ship with the app. Adding one only appends the words the
// learner does not have yet; existing cards are never touched.
export function WordPackModal({ data, persist, disabled, onClose }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const lock = useRef(false);
  const closed = useRef(false);
  const busy = working || disabled;
  function close() {
    if (lock.current) return;
    closed.current = true;
    onClose();
  }
  async function add(pack: WordPack) {
    if (busy || lock.current) return;
    lock.current = true;
    setWorking(true);
    setError("");
    setNotice("");
    let failure = "";
    let added = 0;
    let present = 0;
    try {
      const ok = await persist((current) => {
        try {
          const result = applyPackImport(current, pack, makeId);
          added = result.added;
          present = result.present;
          return result.data;
        } catch (e) {
          failure = e instanceof Error ? e.message : "Paket eklenemedi.";
          throw e;
        }
      });
      if (closed.current) return;
      if (ok)
        setNotice(
          `${pack.title}: ${added} yeni kart eklendi${
            present
              ? `, ${present} kelime zaten defterinde olduğu için atlandı`
              : ""
          }. Kartları “${pack.tag}” etiketiyle bulabilirsin.`,
        );
      else
        setError(
          failure ||
            "Paket kaydedilemedi. Mevcut kartlar korundu; yeniden deneyebilirsin.",
        );
    } finally {
      lock.current = false;
      if (!closed.current) setWorking(false);
    }
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.h2}>Hazır kelime paketleri</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hazır kelime paketlerini kapat"
              disabled={working}
              onPress={close}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.modalBody, { gap: 16 }]}
          >
            <Text style={styles.hint}>
              Paketler uygulamayla birlikte gelir; internet gerekmez. Bir paketi
              eklemek yalnızca defterinde olmayan kelimeleri yeni kart olarak
              ekler. Mevcut kartların, örnek cümlelerin ve tekrar geçmişin
              olduğu gibi kalır. Yeni kartlar günlük yeni kelime hedefine göre
              sıraya girer, hepsi aynı gün gelmez.
            </Text>
            <Text style={styles.hint}>
              Paket içeriği bu proje için hazırlanmıştır ve uygulamayla aynı
              lisansla (GPL-3.0-or-later) dağıtılır.
            </Text>
            {!!notice && (
              <Text accessibilityLiveRegion="polite" style={styles.label}>
                {notice}
              </Text>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {error}
              </Text>
            )}
            {WORD_PACKS.map((pack) => {
              const status = packStatus(data, pack);
              const expanded = open === pack.id;
              const plan = expanded ? planPackImport(data, pack) : null;
              return (
                <View
                  key={pack.id}
                  accessibilityLabel={`${pack.title} paketi`}
                  style={[styles.quote, { gap: 10 }]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <Text style={styles.h2}>{pack.title}</Text>
                    <View style={[styles.tag, { marginBottom: 0 }]}>
                      <Text style={styles.tagText}>{pack.level}</Text>
                    </View>
                  </View>
                  <Text style={styles.hint}>{pack.description}</Text>
                  <Text style={styles.label}>
                    {`${status.total} kelime · ${status.fresh} yeni · ${status.present} zaten defterinde`}
                  </Text>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}
                  >
                    <Button
                      small
                      secondary
                      disabled={working}
                      onPress={() => setOpen(expanded ? null : pack.id)}
                    >
                      {`${pack.title} · ${expanded ? "Kelimeleri gizle" : "Kelimeleri gör"}`}
                    </Button>
                    <Button
                      small
                      disabled={busy || status.fresh === 0}
                      onPress={() => {
                        void add(pack);
                      }}
                    >
                      {status.fresh === 0
                        ? `${pack.title} · Hepsi defterinde`
                        : `${pack.title} · ${status.fresh} yeni kartı ekle`}
                    </Button>
                  </View>
                  {plan &&
                    plan.rows.map((row, index) => {
                      const entry = pack.words[index];
                      return (
                        <View
                          key={entry.word}
                          style={{
                            gap: 3,
                            paddingTop: 8,
                            borderTopWidth: 1,
                            borderTopColor: theme.line,
                          }}
                        >
                          <Text style={styles.label}>
                            {`${entry.word} · ${typeName(entry.type)} · ${
                              row.status === "add" ? "Yeni" : "Defterinde var"
                            }`}
                          </Text>
                          <Text selectable style={styles.hint}>
                            {entry.meaning}
                          </Text>
                          <Text selectable style={styles.hint}>
                            {entry.example}
                          </Text>
                          <Text selectable style={styles.hint}>
                            {entry.translation}
                          </Text>
                        </View>
                      );
                    })}
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
