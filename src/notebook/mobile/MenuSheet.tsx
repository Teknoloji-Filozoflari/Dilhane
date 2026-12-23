import { useEffect, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import logo from "../../../assets/logo.png";
import { connection, privacyPolicy, storageText } from "../../shell";
import { listSnapshots } from "../../storage";
import {
  setThemePreference,
  themePreference,
  type ThemePreference,
} from "../../theme";
import { colors } from "../styles";
import { Icon } from "./Icon";
import { sheet, Sheet, SheetRow } from "./Sheet";

const themes: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Telefonla aynı" },
  { value: "light", label: "Açık" },
  { value: "dark", label: "Koyu" },
];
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
      {Platform.OS === "web" && (
        <View style={sheet.row}>
          <Icon name="theme" size={22} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[sheet.rowText, { color: colors.ink }]}>Tema</Text>
            <View
              accessibilityRole="radiogroup"
              aria-label="Tema"
              style={s.themes}
            >
              {themes.map((item) => {
                const active = item.value === themePreference;
                return (
                  <Pressable
                    key={item.value}
                    accessibilityRole="radio"
                    aria-checked={active}
                    accessibilityState={{ checked: active }}
                    onPress={() => {
                      if (!active) setThemePreference(item.value);
                    }}
                    style={[s.theme, active && s.themeActive]}
                  >
                    <Text
                      style={[
                        s.themeText,
                        active && { color: colors.background },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      )}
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
  themes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  theme: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    justifyContent: "center",
    backgroundColor: colors.hero,
  },
  themeActive: { backgroundColor: colors.ink },
  themeText: { fontSize: 14, color: colors.ink },
});
