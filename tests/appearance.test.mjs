import test from "node:test";
import assert from "node:assert/strict";
import {
  cardAlpha,
  COLORS,
  cornerRadius,
  DEFAULT_APPEARANCE,
  DEFAULT_COLOR,
  edgeWidth,
  parseAppearance,
  parseColor,
  resolveScheme,
} from "../src/appearance.ts";
import {
  buildPalette,
  colorHsl,
  contrast,
  hslColor,
  mix,
} from "../src/palette.ts";

const parse = (value) => parseAppearance(JSON.stringify(value));

test("without a usable record the app looks as it always did", () => {
  for (const text of [null, "", "{ broken", "null", "7", "[]", "{}"])
    assert.deepEqual(parseAppearance(text), DEFAULT_APPEARANCE);
  // What the web version hands over from releases that only knew the mode.
  assert.equal(parse({ mode: "dark" }).mode, "dark");
  assert.equal(parse({ mode: null }).mode, "system");
});

test("a stored look is read back as it was", () => {
  const look = {
    mode: "dark",
    color: "#1F73C4",
    background: "photo",
    photo: "m1abc",
    dim: 65,
    cards: 80,
    corners: "round",
    border: "thick",
  };
  assert.deepEqual(parse(look), look);
});

test("values that cannot be used are replaced one by one", () => {
  const look = parse({
    mode: "sepia",
    color: "red",
    background: "photo",
    photo: "../notebook-a.json",
    dim: 0,
    cards: 400,
    corners: "round",
    border: 3,
  });
  assert.deepEqual(look, {
    ...DEFAULT_APPEARANCE,
    dim: 65,
    cards: 100,
    corners: "round",
  });
  assert.equal(parse({ dim: "70" }).dim, DEFAULT_APPEARANCE.dim);
  assert.equal(parse({ background: "toString" }).background, "none");
});

test("color codes are read in the ways people write them", () => {
  assert.equal(parseColor(" 1f73c4 "), "#1F73C4");
  assert.equal(parseColor("#abc"), "#AABBCC");
  for (const wrong of ["", "#12", "#12345", "#GGGGGG", "red", null, 5])
    assert.equal(parseColor(wrong), null);
});

test("the mode follows the device unless one is chosen", () => {
  assert.equal(resolveScheme("system", "dark"), "dark");
  assert.equal(resolveScheme("system", null), "light");
  assert.equal(resolveScheme("light", "dark"), "light");
  assert.equal(resolveScheme("dark", "light"), "dark");
});

test("the default palette keeps its designed colors", () => {
  const light = buildPalette(DEFAULT_APPEARANCE, "light");
  assert.equal(light.accent, DEFAULT_COLOR);
  assert.equal(light.background, "#F5F2EC");
  assert.equal(light.card, light.surface);
  assert.equal(light.cardLine, light.line);
  assert.equal(buildPalette(DEFAULT_APPEARANCE, "dark").accent, "#D2704C");
});

test("text stays readable in any color, light and dark", () => {
  const extremes = ["#000000", "#FFFFFF", "#FFFF00", "#00FF00", "#0000FF"];
  const wheel = Array.from({ length: 24 }, (_, i) =>
    [0.2, 0.42, 0.65].map((tone) => hslColor(i * 15, 0.9, tone)),
  ).flat();
  const colors = [...COLORS.map((item) => item.color), ...extremes, ...wheel];
  for (const color of colors.filter((item) => item !== DEFAULT_COLOR))
    for (const scheme of ["light", "dark"]) {
      const p = buildPalette({ ...DEFAULT_APPEARANCE, color }, scheme);
      for (const [text, paper] of [
        ["ink", "background"],
        ["ink", "surface"],
        ["ink", "accentSoft"],
        ["muted", "background"],
        ["muted", "surface"],
        ["muted", "accentSoft"],
        ["accent", "background"],
        ["accent", "surface"],
        ["accent", "accentSoft"],
        ...["articleDer", "articleDie", "articleDas"].flatMap((text) =>
          ["background", "surface", "accentSoft"].map((paper) => [text, paper]),
        ),
        ["onAccent", "accent"],
        ["sidebarMuted", "sidebar"],
        ["sidebarAccent", "sidebar"],
        ["onDark", "sidebar"],
      ])
        assert.ok(
          contrast(p[text], p[paper]) >= 4.5,
          `${color} ${scheme}: ${text} on ${paper} is ${contrast(p[text], p[paper]).toFixed(2)}`,
        );
      assert.ok(contrast("#252D38", p.glow) >= 4.5, `${color} glow`);
    }
});

test("text on a picture is readable whatever the picture shows", () => {
  for (const color of [DEFAULT_COLOR, "#FFFF00", "#1F73C4"])
    for (const dim of [65, 75, 95])
      for (const scheme of ["light", "dark"]) {
        const look = { ...DEFAULT_APPEARANCE, color, dim, background: "photo" };
        const p = buildPalette(look, scheme);
        for (const pixel of ["#000000", "#FFFFFF"])
          for (const text of [
            "ink",
            "muted",
            "articleDer",
            "articleDie",
            "articleDas",
          ]) {
            const paper = mix(pixel, p.background, dim / 100);
            const reached = contrast(p[text], paper);
            assert.ok(
              reached >= 4.5,
              `${color} ${scheme} ${dim}: ${text} is ${reached.toFixed(2)}`,
            );
          }
      }
});

test("cards let the background through only when there is one", () => {
  const plain = { ...DEFAULT_APPEARANCE, cards: 60 };
  assert.equal(cardAlpha(plain), 1);
  const dots = { ...plain, background: "dots" };
  const palette = buildPalette(dots, "light");
  assert.equal(palette.card, palette.surface + "99");
  assert.match(palette.surface, /^#[0-9A-F]{6}$/);
  const thick = buildPalette({ ...plain, border: "thick" }, "light");
  assert.notEqual(thick.cardLine, thick.line);
});

test("corners and frames follow the choice", () => {
  assert.equal(cornerRadius(18, "sharp"), 0);
  assert.equal(cornerRadius(18, "slight"), 9);
  assert.equal(cornerRadius(18, "normal"), 18);
  assert.equal(cornerRadius(8, "round"), 14);
  assert.equal(cornerRadius(24, "round"), 30);
  // A pill stays one.
  assert.equal(cornerRadius(999, "round"), 999);
  assert.deepEqual(
    ["none", "thin", "thick"].map((border) => edgeWidth({ border })),
    [0, 1, 2],
  );
});

test("colors survive the way to hue and lightness and back", () => {
  for (const { color } of COLORS) {
    const { hue, saturation, lightness } = colorHsl(color);
    assert.equal(hslColor(hue, saturation, lightness), color);
  }
  assert.deepEqual(colorHsl("#808080").saturation, 0);
  assert.equal(mix("#000000", "#FFFFFF", 0.5), "#808080");
});
