import { expect } from "@playwright/test";
// Synthetic study material only. Never load the user's data directory.
export function notebookFixture() {
  return {
    version: 1,
    stories: [
      {
        id: "story-test",
        title: "A quiet morning",
        text: "The garden is quiet. Emma reads a book.",
        level: "A1",
        read: false,
      },
    ],
    words: [],
    grammar: [],
    storyNotes: [],
    exams: {
      tests: [
        {
          id: "exam-test",
          exam: "YDS",
          collection: "osym",
          title: "Tarayıcı test sınavı",
          section: "Karma",
          source: "Test verisi",
          minutes: 5,
          questions: [
            {
              id: "q1",
              prompt: "Choose the word for kitap.",
              passage: "",
              kind: "choice",
              options: ["book", "garden", "quiet"],
              answer: "book",
              explanation: "Book means kitap.",
            },
            {
              id: "q2",
              prompt: "Choose the word for bahçe.",
              passage: "",
              kind: "choice",
              options: ["garden", "morning", "read"],
              answer: "garden",
              explanation: "Garden means bahçe.",
            },
          ],
        },
      ],
      attempts: [],
    },
  };
}

// The English desk as the server has it, with the revision of the library.
export async function savedNotebook(request) {
  const response = await request.get("/api/notebook");
  if (!response.ok()) throw new Error(await response.text());
  const { data, revision } = await response.json();
  return { data: data.desks.en, revision };
}

// Puts one desk in the store as the only one, or several under their codes.
export async function seedLibrary(request, desks) {
  // A page left open by the test before may still be saving.
  for (let attempt = 1; ; attempt++) {
    const { revision } = await savedNotebook(request);
    const response = await request.put("/api/notebook", {
      data: { data: { version: 2, desks }, revision },
    });
    if (response.ok()) return;
    if (response.status() !== 409 || attempt === 3)
      throw new Error(await response.text());
  }
}

// The reader keeps its actions in one menu at the top right of the story.
export async function storyAction(page, name) {
  await page
    .getByRole("button", { name: "Hikâye menüsü", exact: true })
    .click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

// The test browser has no voices. This adds some and records what would have
// been spoken in window.__spoken.
export async function stubVoices(page, langs = ["en-US"]) {
  await page.addInitScript((list) => {
    window.__spoken = [];
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    window.speechSynthesis.getVoices = () =>
      list.map((lang) => ({ name: lang, lang, localService: true }));
    window.speechSynthesis.cancel = () => {};
    window.speechSynthesis.speak = ({ text, lang, rate }) =>
      window.__spoken.push({ text, lang, rate });
  }, langs);
}

// The same study steps on the desktop layout and on a phone, where pages are
// tabs at the bottom and everything about the notebook is behind "Menü".
export const isPhone = (page) => page.viewportSize().width < 900;
// Changes the window's size while the app is open. A width on the other side
// of the phone limit draws the page anew, so what was there before is gone.
export async function resize(page, size) {
  await page.setViewportSize(size);
  await expect(page.getByText("● Kişisel kütüphane")).toHaveCount(
    isPhone(page) ? 0 : 1,
  );
}
const button = (page, name) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
export const pageTab = (page, name) =>
  page
    .getByRole("tablist", { name: "Sayfalar" })
    .getByRole("tab", { name: new RegExp(name) });

// Name on the desktop, name on a phone (which may end in a count).
const WORD_SECTIONS = {
  Kelimelerim: /^Kelimelerim/,
  "Tekrar et": /^Tekrar/,
  Ezber: /^Ezber/,
  "Kelime testleri": /^Testler/,
  "Bağlantı grafiği": /^Grafik/,
};
export const wordSection = (page, name) =>
  isPhone(page)
    ? page
        .getByRole("tablist", { name: "Kelime bölümleri" })
        .getByRole("tab", { name: WORD_SECTIONS[name] })
    : page.getByRole("tab", { name, exact: true });

// Opens the menu first where the entry is not always visible.
export async function menuEntry(page, name) {
  if (isPhone(page)) await button(page, "Menü").click();
  return button(page, name);
}
export async function addWord(page, how = "Elle yaz") {
  if (!isPhone(page)) {
    const names = {
      "Elle yaz": "+ Kelime ekle",
      "Hazır paket": "Hazır kelime paketleri",
      "CSV / Anki": "CSV / TSV aktarımı",
    };
    return button(page, names[how]).click();
  }
  await button(page, "Kelime ekle").click();
  await button(page, how).click();
}
export async function searchFor(page, label, text) {
  const field = page.getByLabel(label, { exact: true });
  if (isPhone(page) && !(await field.isVisible()))
    await button(page, "Ara").click();
  await field.fill(text);
}
export const backToStories = (page) => button(page, /Hikâyelerime dön$/);
// The statistics, and the goal with the review settings, have pages of their
// own on a phone.
export const statistics = (page) =>
  isPhone(page)
    ? button(page, /^İlerlemem: /)
    : button(page, "İlerlemem · İstatistikleri aç");
export async function openPlan(page) {
  if (isPhone(page)) await button(page, /^Hedef ve tekrar ayarları/).click();
}
export async function backToToday(page) {
  if (isPhone(page)) await button(page, "Bugün sayfasına dön").click();
}
// Taps a word of the open story and goes on to its form. A phone first shows
// what the word means.
export async function openWordForm(page, word) {
  await word.click();
  if (isPhone(page))
    await page
      .getByRole("dialog", { name: /^Kelime: / })
      .getByRole("button", { name: /^(Kelimelerime ekle|Kartı düzenle)$/ })
      .click();
}
// Goes to a page. While a story is open, a phone hides the tabs.
export async function openPage(page, name) {
  const tabs = page.getByRole("tablist", { name: "Sayfalar" });
  await expect(tabs.or(backToStories(page)).first()).toBeVisible();
  if (!(await tabs.isVisible())) await backToStories(page).click();
  await pageTab(page, name).click();
}
// Today's figures are on the page of the goal on a phone.
export async function openFigures(page) {
  await openPage(page, "Bugün");
  await openPlan(page);
}
// The button of a study group; a phone has one button for whatever is next.
export async function startStudy(page, name) {
  await openPage(page, "Bugün");
  await button(
    page,
    isPhone(page) ? /^Çalışmaya (başla|devam et)$/ : name,
  ).click();
}
// A dialog listens to the keyboard only once it has finished fading in.
export const settled = (page) =>
  page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    // The fade may start a moment after the dialog is in the page.
    for (let still = 0; still < 10; await frame())
      still = document.getAnimations().length ? 0 : still + 1;
  });
// Puts a word of the list on the memorization list.
export async function memorize(page, word) {
  if (isPhone(page)) await button(page, word).click();
  await button(page, "Ezbere ekle").click();
  await expect(button(page, "✓ Ezber listesinde")).toBeDisabled();
  if (isPhone(page)) await button(page, "Kelime kartını kapat").click();
}

// The tabs of the story page; a computer shows everything below each other.
export async function storyTab(page, name) {
  if (isPhone(page))
    await page
      .getByRole("tablist", { name: "Hikâye bölümleri" })
      .getByRole("tab", { name: new RegExp(`^${name}`) })
      .click();
}
// The card of a grammar heading, with the number of its notes.
export const grammarCard = (page, title) => {
  const phoneNames = { "English Tense": "Zamanlar", Modality: "Modal fiiller" };
  const escaped = (phoneNames[title] ?? title).replace(/[()/]/g, "\\$&");
  return isPhone(page)
    ? button(page, new RegExp(`^Gramer başlığı: ${escaped}, `))
    : button(page, `Gramer başlığı: ${title}`);
};
export async function openGrammar(page, title) {
  if (isPhone(page)) await openPage(page, "Gramer");
  await grammarCard(page, title).click();
}
// The same through the sidebar of the desktop layout.
export async function openTopic(page, section, title) {
  if (!isPhone(page))
    return button(page, `${section} alt başlık: ${title}`).click();
  if (section === "Gramer") return openGrammar(page, title);
  return button(page, new RegExp(`^Test başlığı: ${title}`)).click();
}
export async function manageTopics(page, section) {
  if (!isPhone(page)) return button(page, "Alt başlıkları yönet").click();
  await openPage(page, section);
  await button(page, /^(Başlık ekle|Başlıkları düzenle)/).click();
}
// A phone names the parts of the exam page in its tabs.
const EXAM_SECTIONS = {
  Yanlışlarım: /^Yanlışlarım/,
  "Haftalık karma": /^Karma/,
  "Geçmiş sonuçlar": /^Sonuçlar/,
};
export const examSection = (page, name) =>
  isPhone(page)
    ? page
        .getByRole("tablist", { name: "Sınav bölümleri" })
        .getByRole("tab", { name: EXAM_SECTIONS[name] })
    : button(page, name);
