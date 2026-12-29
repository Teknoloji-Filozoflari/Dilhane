import { useState } from "react";
import {
  Appearance as System,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  CARDS,
  COLORS,
  cornerRadius,
  DEFAULT_APPEARANCE,
  DIM,
  edgeWidth,
  parseColor,
  resolveScheme,
  type Appearance,
  type Border,
  type Corners,
  type Mode,
  type Pattern,
} from "../../appearance";
import {
  pickPhoto,
  saveAppearance,
  type PickedPhoto,
} from "../../appearance-store";
import { buildPalette, colorHsl, hslColor } from "../../palette";
import { appearance, rounded } from "../../theme";
import { colors, serif, styles } from "../styles";
import { BackdropView, PatternView, useStoredPhoto } from "./Backdrop";
import { Slider } from "./Slider";
import { Button } from "./ui";

const modes: [Mode, string][] = [
  ["system", "Sistem"],
  ["light", "Açık"],
  ["dark", "Koyu"],
];
const backgrounds: [Exclude<Pattern, "photo">, string][] = [
  ["none", "Düz"],
  ["dots", "Nokta"],
  ["grid", "Kareli"],
  ["lines", "Çizgili"],
  ["glow", "Işıltı"],
  ["aurora", "Aurora"],
  ["weave", "Dokuma"],
];
const corners: [Corners, string][] = [
  ["sharp", "Keskin"],
  ["slight", "Az"],
  ["normal", "Normal"],
  ["round", "Yuvarlak"],
];
const borders: [Border, string][] = [
  ["none", "Yok"],
  ["thin", "İnce"],
  ["thick", "Kalın"],
];
const HUES = Array.from({ length: 36 }, (_, i) => hslColor(i * 10, 0.6, 0.42));
const TONES = { min: 20, max: 65 };

function Choices<T extends string>({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <View style={s.group}>
      <Text style={styles.label}>{title}</Text>
      <View accessibilityRole="radiogroup" aria-label={title} style={s.choices}>
        {options.map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="radio"
            aria-checked={key === value}
            accessibilityState={{ checked: key === value }}
            onPress={() => onChange(key)}
            style={[s.choice, key === value && s.chosen]}
          >
            <Text style={[s.choiceText, key === value && s.chosenText]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// The choices as they will look. The app around it changes only once they are
// applied, because it has to start again for that.
function Preview({
  look,
  photo,
  short,
}: {
  look: Appearance;
  photo: string | null;
  short: boolean;
}) {
  const palette = buildPalette(
    look,
    resolveScheme(look.mode, System.getColorScheme()),
  );
  const round = (radius: number) => cornerRadius(radius, look.corners);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Önizleme"
      style={[s.preview, short && { height: 116 }]}
    >
      <BackdropView look={look} palette={palette} photo={photo} />
      <View style={[s.side, { backgroundColor: palette.sidebar }]}>
        <View
          style={[
            s.sideItem,
            { backgroundColor: palette.accentSoft, borderRadius: round(6) },
          ]}
        >
          <Text style={{ fontSize: 11, color: palette.accent }}>Bugün</Text>
        </View>
        <Text style={[s.sideText, { color: palette.sidebarAccent }]}>
          Kelimeler
        </Text>
      </View>
      <View style={s.sample}>
        <Text
          numberOfLines={1}
          style={{ fontFamily: serif, fontSize: 18, color: palette.ink }}
        >
          Bugün bir adım daha.
        </Text>
        <View
          style={{
            padding: 10,
            gap: 6,
            backgroundColor: palette.card,
            borderColor: palette.cardLine,
            borderWidth: edgeWidth(look),
            borderRadius: round(14),
          }}
        >
          {!short && (
            <Text style={{ fontSize: 12, color: palette.muted }}>
              quiet · sessiz, sakin
            </Text>
          )}
          <View
            style={{
              alignSelf: "flex-start",
              paddingVertical: 6,
              paddingHorizontal: 12,
              borderRadius: round(8),
              backgroundColor: palette.accent,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "600",
                color: palette.onAccent,
              }}
            >
              Çalışmaya başla
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export function AppearanceModal({ onClose }: { onClose: () => void }) {
  const [look, setLook] = useState<Appearance>(appearance);
  const [picked, setPicked] = useState<PickedPhoto | null>(null);
  const [code, setCode] = useState(appearance.color);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const stored = useStoredPhoto(appearance.photo);
  const short = useWindowDimensions().height < 620;
  const change = (next: Partial<Appearance>) =>
    setLook((current) => ({ ...current, ...next }));
  const setColor = (color: string) => {
    change({ color });
    setCode(color);
  };
  const photo = picked?.uri ?? (look.photo ? stored : null);
  const { hue, saturation, lightness } = colorHsl(look.color);
  const tone = Math.round(lightness * 100);
  // A gray has no hue to turn, so it first gets some color.
  const strength = saturation < 0.15 ? 0.6 : saturation;
  const named = COLORS.find((item) => item.color === look.color)?.name;
  const swatches = buildPalette(
    { ...look, background: "none" },
    resolveScheme(look.mode, System.getColorScheme()),
  );

  async function choosePhoto() {
    setError("");
    try {
      const next = await pickPhoto();
      if (!next) return;
      setPicked(next);
      setLook((current) => ({
        ...current,
        // A new name each time, so no copy of the old picture is shown.
        photo: Date.now().toString(36),
        background: "photo",
        // Let the picture show through the cards a little.
        cards: Math.min(current.cards, 90),
      }));
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "Bu görsel açılamadı.",
      );
    }
  }
  function removePhoto() {
    setPicked(null);
    change({ photo: "", background: "none" });
  }
  async function apply() {
    setBusy(true);
    setError("");
    try {
      await saveAppearance(look, picked ?? undefined);
    } catch {
      setError("Görünüm kaydedilemedi. Cihazda yer kalmamış olabilir.");
      setBusy(false);
    }
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View aria-label="Görünüm" style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text accessibilityRole="header" style={styles.h2}>
              Görünüm
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Görünüm penceresini kapat"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <Preview look={look} photo={photo} short={short} />
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={styles.modalBody}
            keyboardShouldPersistTaps="handled"
          >
            <Choices
              title="Mod"
              value={look.mode}
              options={modes}
              onChange={(mode) => change({ mode })}
            />
            <View style={s.group}>
              <View style={s.line}>
                <Text style={styles.label}>Renk</Text>
                <Text style={styles.hint}>{named ?? "Kendi rengin"}</Text>
              </View>
              <View
                accessibilityRole="radiogroup"
                aria-label="Renk"
                style={s.choices}
              >
                {COLORS.map(({ name, color }) => (
                  <Pressable
                    key={color}
                    accessibilityRole="radio"
                    accessibilityLabel={name}
                    aria-checked={color === look.color}
                    accessibilityState={{ checked: color === look.color }}
                    onPress={() => setColor(color)}
                    style={[s.dot, color === look.color && s.dotChosen]}
                  >
                    <View style={[s.dotFill, { backgroundColor: color }]} />
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={s.group}>
              <Text style={styles.label}>Kendi rengin</Text>
              <Slider
                label="Renk tonu"
                value={Math.round(hue)}
                min={0}
                max={359}
                step={3}
                text={`${Math.round(hue)}°`}
                track={HUES}
                onChange={(next) =>
                  setColor(
                    hslColor(
                      next,
                      strength,
                      Math.min(TONES.max, Math.max(TONES.min, tone)) / 100,
                    ),
                  )
                }
              />
              <Slider
                label="Açıklık"
                value={tone}
                min={TONES.min}
                max={TONES.max}
                step={3}
                text={`%${tone}`}
                track={Array.from({ length: 16 }, (_, i) =>
                  hslColor(hue, saturation, 0.2 + i * 0.03),
                )}
                onChange={(next) =>
                  setColor(hslColor(hue, saturation, next / 100))
                }
              />
              <TextInput
                accessibilityLabel="Renk kodu"
                value={code}
                onChangeText={(text) => {
                  setCode(text);
                  const color = parseColor(text);
                  if (color) change({ color });
                }}
                onBlur={() => setCode(look.color)}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={9}
                style={[styles.input, { maxWidth: 160 }]}
              />
            </View>
            <View style={s.group}>
              <Text style={styles.label}>Arka plan</Text>
              <View
                accessibilityRole="radiogroup"
                aria-label="Arka plan"
                style={s.choices}
              >
                {backgrounds.map(([key, label]) => {
                  const active = key === look.background;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="radio"
                      aria-checked={active}
                      accessibilityState={{ checked: active }}
                      accessibilityLabel={label}
                      onPress={() => change({ background: key })}
                      style={[s.tile, active && s.chosen]}
                    >
                      <View
                        style={[
                          s.tileArt,
                          { backgroundColor: swatches.background },
                        ]}
                      >
                        <PatternView background={key} palette={swatches} />
                      </View>
                      <Text style={[s.choiceText, active && s.chosenText]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
                {!!look.photo && (
                  <Pressable
                    accessibilityRole="radio"
                    aria-checked={look.background === "photo"}
                    accessibilityState={{
                      checked: look.background === "photo",
                    }}
                    accessibilityLabel="Görselim"
                    onPress={() => change({ background: "photo" })}
                    style={[s.tile, look.background === "photo" && s.chosen]}
                  >
                    <View style={s.tileArt}>
                      <BackdropView
                        look={{ background: "photo", dim: 0 }}
                        palette={swatches}
                        photo={photo}
                      />
                    </View>
                    <Text
                      style={[
                        s.choiceText,
                        look.background === "photo" && s.chosenText,
                      ]}
                    >
                      Görselim
                    </Text>
                  </Pressable>
                )}
              </View>
              <View style={[styles.actions, { marginTop: 4 }]}>
                <Button secondary small onPress={() => void choosePhoto()}>
                  {look.photo ? "Görseli değiştir" : "Kendi görselini seç"}
                </Button>
                {!!look.photo && (
                  <Button secondary small onPress={removePhoto}>
                    Görseli kaldır
                  </Button>
                )}
              </View>
              <Text style={styles.hint}>
                Görselin yalnız bu cihazda saklanır.
              </Text>
              {!!error && (
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {error}
                </Text>
              )}
            </View>
            {look.background === "photo" && (
              <View style={s.group}>
                <View style={s.line}>
                  <Text style={styles.label}>Görseli soldur</Text>
                  <Text style={styles.hint}>%{look.dim}</Text>
                </View>
                <Slider
                  label="Görseli soldur"
                  value={look.dim}
                  {...DIM}
                  text={`%${look.dim}`}
                  onChange={(dim) => change({ dim })}
                />
                <Text style={styles.hint}>
                  Yazılar zor okunuyorsa bunu artır.
                </Text>
              </View>
            )}
            {look.background !== "none" && (
              <View style={s.group}>
                <View style={s.line}>
                  <Text style={styles.label}>Kartların doluluğu</Text>
                  <Text style={styles.hint}>%{look.cards}</Text>
                </View>
                <Slider
                  label="Kartların doluluğu"
                  value={look.cards}
                  {...CARDS}
                  text={`%${look.cards}`}
                  onChange={(cards) => change({ cards })}
                />
              </View>
            )}
            <Choices
              title="Köşeler"
              value={look.corners}
              options={corners}
              onChange={(next) => change({ corners: next })}
            />
            <Choices
              title="Kart çerçevesi"
              value={look.border}
              options={borders}
              onChange={(border) => change({ border })}
            />
          </ScrollView>
          <View style={styles.modalFooter}>
            <Button
              secondary
              disabled={busy}
              onPress={() => {
                setPicked(null);
                setLook(DEFAULT_APPEARANCE);
                setCode(DEFAULT_APPEARANCE.color);
                setError("");
              }}
            >
              Sıfırla
            </Button>
            <Button disabled={busy} onPress={() => void apply()}>
              {busy ? "Uygulanıyor…" : "Uygula"}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  group: { marginTop: 14, gap: 8 },
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    flexGrow: 1,
    minWidth: 72,
    minHeight: 44,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: rounded(8),
    borderWidth: 2,
    borderColor: colors.line,
  },
  chosen: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  choiceText: { fontSize: 14, color: colors.ink },
  chosenText: { color: colors.accent, fontWeight: "600" },
  dot: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "transparent",
  },
  dotChosen: { borderColor: colors.ink },
  dotFill: { width: 30, height: 30, borderRadius: 15 },
  tile: {
    width: 84,
    padding: 4,
    gap: 4,
    alignItems: "center",
    borderRadius: rounded(8),
    borderWidth: 2,
    borderColor: colors.line,
  },
  tileArt: {
    width: "100%",
    height: 44,
    overflow: "hidden",
    borderRadius: rounded(5),
  },
  preview: {
    height: 156,
    flexShrink: 0,
    flexDirection: "row",
    overflow: "hidden",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  side: { width: 88, padding: 10, gap: 8 },
  sideItem: { paddingVertical: 6, paddingHorizontal: 8 },
  sideText: { fontSize: 11, paddingHorizontal: 8 },
  sample: { flex: 1, padding: 14, gap: 10, justifyContent: "center" },
});
