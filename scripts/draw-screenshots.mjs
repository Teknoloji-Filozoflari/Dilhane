/* global document, indexedDB */
// Draws the pictures of the README and the usage guide from the built app with a notebook of
// examples. Run it after a change to these screens:
// npm run build:web && node scripts/draw-screenshots.mjs
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { emptyDesk, validateLibrary } from "../src/library.ts";
import { addDays } from "../src/memorization.ts";
import { createNotebookServer } from "./serve.mjs";
import { createStore } from "./notebook-store.mjs";

const root = new URL("../", import.meta.url);
const PORT = Number(process.env.SCREENSHOT_PORT) || 8097;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const TODAY = "2026-12-22";
const NOW = new Date(`${TODAY}T10:00:00+03:00`);
const DAY = 86_400_000;

const word = (id, meaning, level, type, extra = {}) => ({
  id,
  word: id,
  meaning,
  type,
  level,
  synonyms: "",
  antonyms: "",
  example: "",
  translation: "",
  storyId: "",
  ...extra,
});
// In how many days it comes up again; 0 is waiting now.
const review = (days) => ({
  review: {
    due: NOW.getTime() + days * DAY - 60_000,
    interval: 3,
    repetitions: 2,
    stability: 3,
    difficulty: 5,
    lastReview: NOW.getTime() - 3 * DAY,
  },
  studyActivity: { firstLearnedOn: addDays(TODAY, -34) },
});
const learned = (extra = {}) => ({
  ...review(1),
  studyActivity: { firstLearnedOn: TODAY },
  ...extra,
});
const answers = (id, from, to) =>
  Array.from({ length: from - to + 1 }, (_, i) => ({
    id: `${id}-${i}`,
    day: addDays(TODAY, i - from),
    outcome: "good",
    activity: "review",
    engine: "legacy",
  }));

const keeper = { storyId: "keeper" };
const english = {
  ...emptyDesk(),
  stories: [
    {
      id: "rivers",
      title: "How Rivers Remember",
      text: "A river keeps the shape of every winter it has lived through.",
      level: "C1",
      read: false,
    },
    {
      id: "keeper",
      title: "The Lighthouse Keeper",
      text: [
        "Mara had never lived near the sea before. When the old lighthouse keeper gave up his job, the village asked her to look after the light for one winter.",
        "On the first evening a storm came in from the north. The waves were enormous, and the wind threw rain against the glass. She was afraid, but she kept the lamp burning until morning.",
        'At sunrise a small fishing boat came around the rocks. The captain looked up and waved. "We found our way home because of you," he called.',
        "Mara smiled. The lighthouse was quiet again, and for the first time it felt like home.",
      ].join("\n\n"),
      level: "B1",
      read: false,
    },
  ],
  words: [
    word("lighthouse", "deniz feneri", "B1", "noun", {
      ...keeper,
      ...review(0),
      answerHistory: answers("a", 34, 0),
    }),
    word("give up", "bırakmak, vazgeçmek", "B1", "phrasal verb", {
      ...keeper,
      ...review(0),
    }),
    word("look after", "bakmak, ilgilenmek", "A2", "phrasal verb", {
      ...keeper,
      ...review(0),
    }),
    word("storm", "fırtına", "A2", "noun", { ...keeper, ...review(0) }),
    ...["enormous:devasa, çok büyük:B1", "afraid:korkmuş:A1"].map((row) => {
      const [id, meaning, level] = row.split(":");
      return word(id, meaning, level, "adjective", {
        ...keeper,
        ...review(2),
        studyActivity: {
          firstLearnedOn: addDays(TODAY, -20),
          lastReviewedOn: TODAY,
        },
      });
    }),
    word("sunrise", "gün doğumu", "A2", "noun", learned(keeper)),
    word("quiet", "sessiz, sakin", "A1", "adjective", learned(keeper)),
    word("home", "ev, yuva", "A1", "noun", { ...keeper, ...review(4) }),
    ...["replace:yerine koymak", "neighbor:komşu", "huge:kocaman"].map((row) =>
      word(...row.split(":"), "A2", ""),
    ),
  ],
  grammarTopics: [{ id: "links", title: "Bağlaçlar" }],
  grammar: [
    {
      id: "because",
      topicId: "links",
      title: "Because ve because of",
      body: "because + cümle, because of + isim",
    },
  ],
};
const german = {
  ...emptyDesk(),
  stories: [
    {
      id: "zug",
      title: "Der verspätete Zug",
      text: [
        "Jonas kommt am Bahnhof an. Der Bahnsteig ist voll, denn viele Leute warten auf den Zug nach München.",
        "Dann hört er die Durchsage: Der Zug hat vierzig Minuten Verspätung. Jonas geht in das kleine Café neben dem Gleis.",
        "Am Nebentisch sitzt eine Frau mit einem grünen Koffer.",
      ].join("\n\n"),
      level: "A2",
      read: false,
    },
  ],
  words: [
    ["Garten", "bahçe", "A1", 2, "der"],
    ["trotzdem", "yine de, buna rağmen", "B1", 1],
    ["ruhig", "sakin, sessiz", "A2", 0],
    ["ankommen", "varmak", "A2", 0],
    ["Durchsage", "anons", "B1", 0, "die"],
    ["Koffer", "bavul", "A2", 0, "der"],
    ["Verspätung", "gecikme", "B1", 3, "die"],
    ["Bahnhof", "istasyon, gar", "A1", 5, "der"],
  ].map(([id, meaning, level, days, article]) =>
    word(
      id,
      meaning,
      level,
      article ? "noun" : id === "ankommen" ? "verb" : "",
      {
        storyId: ["Garten", "trotzdem", "ruhig"].includes(id) ? "" : "zug",
        ...(article && { noun: { article, plural: "" } }),
        ...(id === "ankommen" && {
          verbForms: {
            base: id,
            past: "kam an",
            participle: "angekommen",
            regularity: "irregular",
            present: "kommt an",
            auxiliary: "sein",
          },
        }),
        ...review(days),
      },
    ),
  ),
};

const directory = await mkdtemp(join(tmpdir(), "dilhane-screenshots-"));
await createStore(directory).save(
  validateLibrary({ version: 2, desks: { en: english, de: german } }),
  null,
);
const server = createNotebookServer({ directory, port: PORT });
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));
const browser = await chromium.launch({
  // Another browser than the one Playwright downloads.
  executablePath: process.env.CHROMIUM_PATH || undefined,
});

// A landscape for the picture behind the page, drawn here so that nobody
// else's photo is needed.
async function storeLandscape() {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1000;
  const draw = canvas.getContext("2d");
  const sky = draw.createLinearGradient(0, 0, 0, 1000);
  sky.addColorStop(0, "#ffd9a0");
  sky.addColorStop(0.5, "#d9705a");
  sky.addColorStop(1, "#1d3557");
  draw.fillStyle = sky;
  draw.fillRect(0, 0, 1600, 1000);
  draw.fillStyle = "#fff6d8";
  draw.beginPath();
  draw.arc(1150, 330, 110, 0, 7);
  draw.fill();
  for (const [color, height, step] of [
    ["#7c4a5c", 480, 330],
    ["#2b3d5c", 650, 240],
    ["#14233c", 800, 190],
  ]) {
    draw.fillStyle = color;
    draw.beginPath();
    draw.moveTo(0, 1000);
    for (let i = 0; i * step < 1900; i++) {
      draw.lineTo(i * step - 60, height + 150);
      draw.lineTo(i * step + step / 2 - 60, height + ((i * 37) % 70));
    }
    draw.lineTo(1900, 1000);
    draw.fill();
  }
  const photo = await new Promise((done) =>
    canvas.toBlob(done, "image/jpeg", 0.9),
  );
  await new Promise((done) => {
    const open = indexedDB.open("dilhane-appearance", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("photos");
    open.onsuccess = () => {
      const change = open.result.transaction("photos", "readwrite");
      change.objectStore("photos").put(photo, "sample");
      change.oncomplete = () => {
        open.result.close();
        done();
      };
    };
  });
}
async function shot(
  size,
  { look, language, scale = 2, open = async () => {} } = {},
) {
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] },
    deviceScaleFactor: scale,
    timezoneId: "Europe/Istanbul",
    locale: "tr-TR",
    isMobile: size[0] < 900,
    hasTouch: size[0] < 900,
  });
  const page = await context.newPage();
  await page.clock.install({ time: NOW });
  // The same picture every time, with or without the internet.
  await page.route("**/api/words/lookup", (route) =>
    route.fulfill({
      json: {
        word: "Nebentisch",
        base: "Nebentisch",
        meaning: "yan masa",
        definition: "",
        type: "noun",
        synonyms: "",
        antonyms: "",
        example: "",
        translation: "",
        level: "B1",
        levelSource: "",
        noun: { article: "der", plural: "Nebentische" },
        forms: [],
        sources: "",
        warnings: [],
      },
    }),
  );
  if (look)
    await page.addInitScript(
      (text) => localStorage.setItem("dilhane-appearance", text),
      JSON.stringify(look),
    );
  await page.goto(ORIGIN);
  if (look?.photo) {
    await page.evaluate(storeLandscape);
    await page.reload();
  }
  await page.getByText("Bugün").first().waitFor();
  if (language) {
    await button(page, /İngilizce/).click();
    await page.getByText(language, { exact: true }).click();
    await button(page, new RegExp(language)).first().waitFor();
  }
  await open(page);
  // Pictures and fades finish on the page's own clock.
  await page.clock.runFor(1500);
  await page.waitForTimeout(700);
  const png = await page.screenshot();
  await context.close();
  return `data:image/png;base64,${png.toString("base64")}`;
}
const button = (page, name) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const tab = (name) => (page) =>
  page
    .getByRole("tablist", { name: "Sayfalar" })
    .getByRole("tab", { name: new RegExp(name) })
    .click();

const DESKTOP = [1280, 800];
const PHONE = [390, 844];
const readKeeper = async (page) => {
  await page.getByText("Hikâyeler", { exact: true }).click();
  await button(page, /The Lighthouse Keeper/)
    .first()
    .click();
  // Past the heading of the page, so more of the text is seen.
  await page.mouse.move(760, 500);
  await page.mouse.wheel(0, 122);
  await page.getByText("enormous", { exact: true }).first().hover();
};

async function compose(name, width, height, body) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
  });
  await page.setContent(`<style>
    * { box-sizing: border-box; margin: 0 }
    body { height: ${height}px; overflow: hidden; background: #eae5db;
      color: #252d38; font-family: Inter, system-ui, sans-serif }
    .phone { border: 8px solid #1c222c; border-radius: 36px; overflow: hidden;
      box-shadow: 0 14px 40px #0003; background: #1c222c }
    .screen { border-radius: 16px; overflow: hidden; box-shadow: 0 14px 40px #0003 }
    img { display: block; width: 100% }
    .row { display: flex; height: 100%; align-items: center;
      justify-content: center; gap: 28px }
  </style>${body}`);
  await page.waitForTimeout(300);
  await writeFile(
    new URL(`docs/images/${name}.png`, root),
    await page.screenshot(),
  );
  await page.close();
}
const phone = (src, width) =>
  `<div class="phone" style="width:${width}px"><img src="${src}"></div>`;

try {
  const today = await shot(PHONE);
  const reading = await shot(DESKTOP, { open: readKeeper });
  await writeFile(
    new URL("docs/images/reading.png", root),
    Buffer.from(reading.split(",")[1], "base64"),
  );

  const grammar = await shot([1440, 1000], {
    scale: 1,
    open: async (page) => {
      await page.getByText("Gramer", { exact: true }).click();
      await page.getByText("Bağlaçlar", { exact: true }).first().click();
    },
  });
  await writeFile(
    new URL("docs/images/grammar.png", root),
    Buffer.from(grammar.split(",")[1], "base64"),
  );

  const languages = await shot(PHONE, {
    open: (page) => button(page, /İngilizce/).click(),
  });
  const words = await shot(PHONE, {
    language: "Almanca",
    open: tab("Kelimeler"),
  });
  const story = await shot(PHONE, {
    language: "Almanca",
    open: async (page) => {
      await tab("Hikâyeler")(page);
      await button(page, /Der verspätete Zug/).click();
      await button(page, "Nebentisch kelimesini seç").click();
      await page.getByText("yan masa").waitFor();
    },
  });
  await compose(
    "phone",
    1280,
    660,
    `<div class="row">${[today, languages, story, words]
      .map((src) => phone(src, 276))
      .join("")}</div>`,
  );

  const photo = {
    mode: "dark",
    color: "#1F73C4",
    background: "photo",
    photo: "sample",
    dim: 70,
    cards: 80,
    corners: "round",
  };
  const evening = await shot(DESKTOP, { look: photo });
  const panel = await shot(PHONE, {
    look: { color: "#1D7A5B", background: "dots", corners: "round" },
    open: async (page) => {
      await button(page, "Menü").click();
      await button(page, /^Görünüm/).click();
    },
  });
  const violet = await shot(PHONE, {
    look: { mode: "dark", color: "#6A4FC4", background: "aurora" },
  });
  await compose(
    "look",
    1280,
    560,
    `<div class="row"><div class="screen" style="width:680px"><img src="${evening}"></div>
      ${phone(panel, 226)}${phone(violet, 226)}</div>`,
  );

  const logo = (await readFile(new URL("assets/logo.svg", root))).toString(
    "base64",
  );
  await compose(
    "hero",
    1280,
    640,
    `<div style="position:absolute;left:64px;top:116px;width:410px">
      <div style="display:flex;align-items:center;gap:16px;font-size:36px;font-weight:700">
        <img style="width:64px" src="data:image/svg+xml;base64,${logo}">Dilhane</div>
      <h1 style="margin:46px 0 26px;font:400 48px/54px Georgia,serif;letter-spacing:-1.5px">
        Okuyarak öğren,<br>unutmadan tekrar et.</h1>
      <p style="font-size:21px;line-height:31px;color:#4a515c">Hikâyelerden topladığın
        kelimeler senin defterin olur. Dilhane onları unutmak üzereyken sorar.</p>
      <p style="margin-top:34px;font-size:16px;line-height:25px;font-weight:600;color:#a84427">
        Ücretsiz ve açık kaynak<br>Windows, Linux ve Android</p></div>
    <div class="screen" style="position:absolute;left:556px;top:70px;width:824px"><img src="${reading}"></div>
    <div style="position:absolute;left:548px;top:142px">${phone(today, 208)}</div>`,
  );
} finally {
  await browser.close();
  await new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
  await rm(directory, { recursive: true, force: true });
}
