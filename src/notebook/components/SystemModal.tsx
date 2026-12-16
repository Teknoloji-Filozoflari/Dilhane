import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { theme } from "../../theme";
import type { SystemController } from "../hooks/useSystem";
import { colors, styles } from "../styles";
import { Button, Field } from "./ui";

const when = (time: number) =>
  new Date(time).toLocaleString("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const sizeLabel = (bytes: number) =>
  bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} KB`;

const EVERY = [
  { value: 6, label: "6 saatte bir" },
  { value: 12, label: "12 saatte bir" },
  { value: 24, label: "Günde bir" },
  { value: 72, label: "3 günde bir" },
  { value: 168, label: "Haftada bir" },
];
const KEEP = [3, 7, 14, 30].map((value) => ({
  value,
  label: `Son ${value} yedek`,
}));

function Toggle({
  label,
  hint,
  checked,
  disabled = false,
  onPress,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={checked}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[s.option, checked && s.selected, disabled && { opacity: 0.55 }]}
    >
      <Text style={[s.check, checked && { color: colors.blue }]}>
        {checked ? "☑" : "☐"}
      </Text>
      <View style={{ flex: 1 }}>
        <Text style={s.label}>{label}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
    </Pressable>
  );
}
function Choices({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  options: { value: number; label: string }[];
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  // A value set outside the app still shows up as the selected choice.
  const all = options.some((item) => item.value === value)
    ? options
    : [...options, { value, label: `${value}` }];
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <View accessibilityRole="radiogroup" style={s.row}>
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
              style={[s.chip, checked && s.selected]}
            >
              <Text style={[s.chipText, checked && { color: colors.blue }]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function SystemModal({
  controller: c,
}: {
  controller: SystemController;
}) {
  const settings = c.settings;
  const draft = c.draft;
  const status = settings?.autoBackupStatus;
  const access = settings?.access;
  const idle = c.job === "";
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
            <Text accessibilityRole="header" style={styles.h2}>
              Sistem ve gizlilik
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sistem ve gizlilik penceresini kapat"
              disabled={!idle}
              onPress={c.close}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.modalBody,
              { paddingTop: 20, gap: 14 },
            ]}
          >
            {c.loading && <ActivityIndicator color={colors.blue} />}
            {!!c.error && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {c.error}
              </Text>
            )}
            {settings && draft && (
              <>
                <Text accessibilityRole="header" style={s.heading}>
                  Çevrimdışı mod
                </Text>
                <Toggle
                  label="İnternete hiç bağlanma"
                  hint="Açıkken internet sözlükleri, örnek cümle araması, çeviri kurulumu ve masaüstündeki güncelleme denetimi durur. Yerleşik sözlükler ve daha önce kaydedilen sonuçlar çalışmaya devam eder."
                  checked={settings.offlineMode}
                  disabled={!idle || settings.offlineLocked}
                  onPress={() => {
                    void c.toggleOffline(!settings.offlineMode);
                  }}
                />
                {settings.offlineLocked && (
                  <Text style={s.warning}>
                    Bu ayar ENGLISH_DESK_OFFLINE ile zorunlu kılınmış; buradan
                    değiştirilemez.
                  </Text>
                )}

                <Text accessibilityRole="header" style={s.heading}>
                  Klasöre otomatik yedek
                </Text>
                <Toggle
                  label="Düzenli olarak yedek al"
                  hint="Tam defterin (isteğe bağlı sesleriyle) seçtiğin klasöre ZIP olarak yazılır."
                  checked={draft.enabled}
                  disabled={!idle}
                  onPress={() => c.setDraft({ enabled: !draft.enabled })}
                />
                <Field
                  label="Yedek klasörü"
                  value={draft.folder}
                  onChange={(folder) => c.setDraft({ folder })}
                  placeholder="/home/ad/Yedekler/english-desk"
                  plain
                />
                {!!settings.backupRoot && (
                  <Text style={styles.hint}>
                    Bu sunucuda yedek klasörü yalnızca {settings.backupRoot}{" "}
                    içinde olabilir.
                  </Text>
                )}
                <Choices
                  label="Sıklık"
                  value={draft.everyHours}
                  options={EVERY.map((item) => ({ ...item }))}
                  disabled={!idle}
                  onChange={(everyHours) => c.setDraft({ everyHours })}
                />
                <Choices
                  label="Saklanacak yedek sayısı"
                  value={draft.keep}
                  options={KEEP}
                  disabled={!idle}
                  onChange={(keep) => c.setDraft({ keep })}
                />
                <Toggle
                  label="Sesleri de ekle"
                  checked={draft.includeAudio}
                  disabled={!idle}
                  onPress={() =>
                    c.setDraft({ includeAudio: !draft.includeAudio })
                  }
                />
                <View style={s.row}>
                  <Button
                    disabled={
                      !idle ||
                      !c.dirty ||
                      (draft.enabled && !draft.folder.trim())
                    }
                    onPress={() => {
                      void c.saveSchedule();
                    }}
                  >
                    {c.job === "schedule" ? "Kaydediliyor…" : "Ayarları kaydet"}
                  </Button>
                  <Button
                    secondary
                    disabled={!idle || c.dirty || !settings.autoBackup.folder}
                    onPress={() => {
                      void c.backupNow();
                    }}
                  >
                    {c.job === "run" ? "Yedekleniyor…" : "Şimdi yedekle"}
                  </Button>
                </View>
                {c.job === "run" && (
                  <View style={s.row}>
                    <ActivityIndicator color={colors.blue} />
                    <Text accessibilityLiveRegion="polite" style={styles.hint}>
                      Yedek hazırlanıyor; sesler çoksa biraz sürebilir.
                    </Text>
                  </View>
                )}
                {status && (
                  <View style={s.status}>
                    <Text style={styles.hint}>
                      {status.lastSuccessAt
                        ? `Son yedek: ${when(status.lastSuccessAt)}${
                            status.lastFile ? ` · ${status.lastFile}` : ""
                          }${status.lastBytes ? ` · ${sizeLabel(status.lastBytes)}` : ""}`
                        : "Henüz otomatik yedek alınmadı."}
                    </Text>
                    {settings.autoBackup.enabled && !!status.nextRunAt && (
                      <Text style={styles.hint}>
                        {status.nextRunAt <= Date.now() + 60_000
                          ? "Sıradaki yedek: kısa süre içinde (defterde değişiklik varsa)."
                          : `Sıradaki yedek: ${when(status.nextRunAt)} sonrasında.`}
                      </Text>
                    )}
                    {!!status.lastWarning && (
                      <Text style={s.warning}>{status.lastWarning}</Text>
                    )}
                    {!!status.lastError && (
                      <Text accessibilityRole="alert" style={styles.errorText}>
                        Son deneme başarısız: {status.lastError}
                      </Text>
                    )}
                  </View>
                )}
                <Text style={styles.hint}>
                  Otomatik yedekler şifresiz ZIP olarak yazılır. Klasör bir
                  bulut hizmetiyle eşitleniyorsa önemli yedekleri ayrıca “Yedeği
                  indir” içindeki parola seçeneğiyle şifreleyerek al. Yalnızca
                  english-desk-auto-*.zip adlı dosyalar eskidikçe silinir.
                </Text>

                <Text accessibilityRole="header" style={s.heading}>
                  Erişim
                </Text>
                {access?.desktop ? (
                  <Text style={styles.muted}>
                    Masaüstü uygulaması her açılışta rastgele bir anahtar
                    kullanır; bilgisayardaki diğer programlar defterine açık
                    porttan erişemez.
                  </Text>
                ) : access?.protected ? (
                  <>
                    <Text style={styles.muted}>
                      Parola koruması açık. Bu tarayıcı oturumu 30 gün geçerli.
                    </Text>
                    <View style={s.row}>
                      <Button
                        secondary
                        disabled={!idle}
                        onPress={() => {
                          void c.signOut();
                        }}
                      >
                        {c.job === "signout" ? "Çıkılıyor…" : "Oturumu kapat"}
                      </Button>
                    </View>
                  </>
                ) : access?.loopbackOnly ? (
                  <Text style={styles.muted}>
                    Uygulama yalnızca bu bilgisayardan erişilebilir; parola
                    gerekmiyor. Ağdaki başka cihazlardan açacaksan sunucuyu
                    ENGLISH_DESK_ACCESS_TOKEN ile başlatıp bir parola belirle.
                  </Text>
                ) : (
                  <Text style={s.warning}>
                    Uygulama ağdan erişilebilir ama parola korumasız; ağdaki
                    herkes defterini okuyabilir. Sunucuyu
                    ENGLISH_DESK_ACCESS_TOKEN ile (en az 8 karakter) yeniden
                    başlat.
                  </Text>
                )}

                <Text accessibilityRole="header" style={s.heading}>
                  Sorun raporu
                </Text>
                <Text style={styles.muted}>
                  Rapor yalnızca sürüm, sistem, boyut ve kayıt sayılarını
                  içerir; kelime, hikâye, not metni ve klasör yolları girmez.
                  Sorun bildirirken ekleyebilirsin.
                </Text>
                <View style={s.row}>
                  <Button secondary onPress={c.downloadReport}>
                    Sorun raporunu indir
                  </Button>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  heading: {
    marginTop: 6,
    fontSize: 17,
    fontWeight: "700",
    color: colors.ink,
  },
  option: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.blue, backgroundColor: colors.pale },
  check: { fontSize: 23, lineHeight: 24, color: colors.muted },
  label: { fontSize: 16, fontWeight: "600", color: colors.ink },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "center",
  },
  chip: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  chipText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  status: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.background,
    gap: 6,
  },
  warning: { fontSize: 14, lineHeight: 22, color: theme.warningInk },
});
