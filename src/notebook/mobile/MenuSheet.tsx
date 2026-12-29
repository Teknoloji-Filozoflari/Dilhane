import { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import logo from "../../../assets/logo.png";
import { connection, privacyPolicy, storageText } from "../../shell";
import { listSnapshots } from "../../storage";
import { sheet, Sheet, SheetRow } from "./Sheet";

function copyTime(value: string) {
  const time = new Date(value);
  const clock = time.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return time.toDateString() === new Date().toDateString()
    ? `bugün ${clock}`
    : `${time.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ${clock}`;
}

// Everything that is about the notebook rather than about studying. A line
// whose action this device does not have is left out.
export function MenuSheet({
  storageError,
  busy,
  backup,
  restore,
  appearance,
  snapshots,
  system,
  translationSetup,
  translationInstalling,
  onClose,
}: {
  storageError: string;
  busy: boolean;
  backup: () => void;
  restore: () => void;
  appearance: () => void;
  snapshots?: () => void;
  system?: () => void;
  translationSetup?: () => void;
  translationInstalling: boolean;
  onClose: () => void;
}) {
  const [lastCopy, setLastCopy] = useState("");
  const kept = !!snapshots;
  useEffect(() => {
    if (!kept) return;
    let open = true;
    listSnapshots()
      .then(([newest]) => {
        if (open && newest)
          setLastCopy(`Son kopya ${copyTime(newest.createdAt)}`);
      })
      .catch(() => {});
    return () => {
      open = false;
    };
  }, [kept]);
  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  const openConnection = connection();
  return (
    <Sheet
      title="Menü"
      closeLabel="Menüyü kapat"
      onClose={onClose}
      header={
        <View style={s.brand}>
          <Image
            source={logo}
            style={s.logo}
            accessibilityIgnoresInvertColors
          />
          <Text accessibilityRole="header" style={sheet.title}>
            Dilhane
          </Text>
        </View>
      }
    >
      <SheetRow
        icon="save"
        label="Yedeği indir"
        hint="Bütün diller tek dosyada"
        chevron
        disabled={!!storageError || busy}
        onPress={run(backup)}
      />
      <SheetRow
        icon="restore"
        label="Yedekten geri yükle"
        hint="Önce ne geleceğini gösterir"
        chevron
        disabled={busy}
        onPress={run(restore)}
      />
      {snapshots && (
        <SheetRow
          icon="copies"
          label="Otomatik kopyalar"
          hint={lastCopy || "Defterin eski hâllerine dön"}
          chevron
          disabled={busy}
          onPress={run(snapshots)}
        />
      )}
      {openConnection && (
        <SheetRow
          icon="server"
          label="Sunucu bağlantısı"
          hint={storageText()}
          chevron
          onPress={run(openConnection)}
        />
      )}
      <SheetRow
        icon="theme"
        label="Görünüm"
        hint="Renk, arka plan, köşeler"
        chevron
        disabled={busy}
        onPress={run(appearance)}
      />
      {translationSetup && (
        <SheetRow
          icon="translate"
          label="Türkçe çeviri"
          hint={translationInstalling ? "Kuruluyor…" : "Kurulu değil"}
          chevron
          onPress={run(translationSetup)}
        />
      )}
      {system && (
        <SheetRow
          icon="lock"
          label="Sistem ve gizlilik"
          hint="Parola, çevrimdışı mod, sorun raporu"
          chevron
          onPress={run(system)}
        />
      )}
      {privacyPolicy && (
        <SheetRow
          icon="lock"
          label="Gizlilik politikası"
          hint="Tarayıcıda açılır"
          chevron
          onPress={run(privacyPolicy)}
        />
      )}
    </Sheet>
  );
}
const s = StyleSheet.create({
  brand: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 44, height: 44 },
});
