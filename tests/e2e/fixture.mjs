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
