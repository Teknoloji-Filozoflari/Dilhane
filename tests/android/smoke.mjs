// Uses the APK on a running emulator the way a person would: first with the
// notebook on the phone, then with the notebook on a server, and back.
//   node tests/android/smoke.mjs <file.apk>
// Screens are read through Android's accessibility tree (uiautomator), which
// covers both the app's own screens and the web page inside it.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { createNotebookServer } from "../../scripts/serve.mjs";

const APP = "com.teknolojifilozoflari.englishdesk";
const PASSWORD = "sunucu-parolasi-2026";
// The emulator reaches this computer's loopback address as 10.0.2.2.
const PORT = 18765;
const ADDRESS = `10.0.2.2:${PORT}`;
const SHOTS = "test-results/android";

const adb = (...args) =>
  execFileSync("adb", args, { encoding: "utf8", maxBuffer: 64_000_000 });
const shell = (...args) => adb("shell", ...args);
let shots = 0;
async function shot(name) {
  const png = execFileSync("adb", ["exec-out", "screencap", "-p"], {
    maxBuffer: 64_000_000,
  });
  shots += 1;
  await writeFile(
    `${SHOTS}/${String(shots).padStart(2, "0")}-${name}.png`,
    png,
  );
}

const decode = (text) =>
  text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
function screen() {
  let xml;
  try {
    shell("uiautomator", "dump", "/sdcard/ui.xml");
    xml = shell("cat", "/sdcard/ui.xml");
  } catch {
    return [];
  }
  return [...xml.matchAll(/<node ([^>]*?)\/?>/g)].map(([, attributes]) => {
    const value = (name) =>
      decode(
        new RegExp(`(?:^| )${name}="([^"]*)"`).exec(attributes)?.[1] ?? "",
      );
    const [x1, y1, x2, y2] = value("bounds").match(/-?\d+/g).map(Number);
    return {
      labels: [value("text"), value("content-desc"), value("hint")],
      input: value("class").endsWith("EditText"),
      x: Math.round((x1 + x2) / 2),
      y: Math.round((y1 + y2) / 2),
      top: y1,
      visible: x2 > x1 && y2 > y1,
    };
  });
}
const matches = (node, label) =>
  node.visible &&
  node.labels.some((text) =>
    typeof label === "string" ? text.trim() === label : label.test(text),
  );
async function find(label, { seconds = 30, scroll = false } = {}) {
  const until = Date.now() + seconds * 1000;
  for (let turn = 0; ; turn++) {
    const nodes = screen();
    const node = nodes.find((item) => matches(item, label));
    if (node) return node;
    if (Date.now() > until) {
      await shot("not-found");
      throw new Error(
        `Ekranda yok: ${label}\n${nodes
          .flatMap((item) => item.labels)
          .filter(Boolean)
          .join(" | ")}`,
      );
    }
    if (scroll && turn % 2)
      shell("input", "swipe", "540", "1700", "540", "900", "300");
    await sleep(500);
  }
}
const seen = (label) => screen().some((node) => matches(node, label));
async function tap(label, options) {
  const node = await find(label, options);
  shell("input", "tap", String(node.x), String(node.y));
  await sleep(700);
}
// The box with this label, or the nearest one below its caption: the page
// behind an open dialog is in the tree too.
async function type(label, text) {
  const caption = await find(label, { scroll: true });
  const inputs = screen().filter((node) => node.input && node.visible);
  const box =
    inputs.find((node) => matches(node, label)) ??
    inputs
      .filter((node) => node.top >= caption.top)
      .sort((a, b) => a.top - b.top)[0];
  assert.ok(box, `Yazı kutusu yok: ${label}`);
  shell("input", "tap", String(box.x), String(box.y));
  await sleep(700);
  shell("input", "text", text);
  await sleep(500);
  // Android shows a password as dots.
  if (text !== PASSWORD) await find(text);
}
const start = () =>
  shell("monkey", "-p", APP, "-c", "android.intent.category.LAUNCHER", "1");
async function restart() {
  // Leaving first lets the web view write the sign-in cookie down.
  shell("input", "keyevent", "HOME");
  await sleep(4000);
  shell("am", "force-stop", APP);
  start();
}
// Everything that is about the notebook itself is behind the menu button.
async function menu(entry) {
  await tap("Menü", { seconds: 60 });
  await tap(entry);
}
async function addWord(word, meaning) {
  await tap("Kelimeler");
  await tap("Kelime ekle");
  await tap("Elle yaz");
  await type("İngilizce kelime veya ifade *", word);
  await type("İlk Türkçe anlam / açıklama", meaning);
  await tap("Kaydet");
  await find(word, { scroll: true });
}

await mkdir(SHOTS, { recursive: true });
const directory = await mkdtemp(join(tmpdir(), "english-desk-android-"));
const server = createNotebookServer({
  directory,
  port: PORT,
  origins: [`http://${ADDRESS}`],
  accessToken: PASSWORD,
});
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));
// Another device of the same person, changing the English desk on the server.
async function notebook(change) {
  const { request } = await import("node:http");
  const call = (method, body) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          host: "127.0.0.1",
          port: PORT,
          path: "/api/notebook",
          method,
          headers: {
            Host: ADDRESS,
            Authorization: `Bearer ${PASSWORD}`,
            "Content-Type": "application/json",
          },
        },
        (res) => {
          let text = "";
          res.on("data", (chunk) => (text += chunk));
          res.on("end", () => resolve(JSON.parse(text)));
        },
      );
      req.on("error", reject);
      req.end(body && JSON.stringify(body));
    });
  const current = await call("GET");
  if (!change) return current.data?.desks.en;
  const saved = await call("PUT", {
    data: { version: 2, desks: { en: change(current.data.desks.en) } },
    revision: current.revision,
  });
  assert.ok(saved.revision, JSON.stringify(saved));
}
const words = (data) => (data?.words ?? []).map((item) => item.word);

try {
  // A connected keyboard keeps the on-screen one from covering the forms.
  shell("settings", "put", "secure", "show_ime_with_hard_keyboard", "0");
  // On a slow emulator the launcher may hang and cover the app with a dialog.
  // If the app itself hangs or crashes, its screens are missing below.
  shell("settings", "put", "global", "hide_error_dialogs", "1");
  adb("install", "-r", process.argv[2]);

  console.log("1. Telefondaki defter");
  start();
  await find(/Bugün/, { seconds: 90 });
  await shot("phone-today");
  await addWord("harbour", "liman");
  await shot("phone-words");
  await tap("Menü");
  await find("Yedeği indir");
  await shot("phone-menu");
  shell("input", "keyevent", "BACK");
  await sleep(700);
  await restart();
  await tap("Kelimeler", { seconds: 60 });
  await find("harbour", { scroll: true });

  console.log("2. Sunucuya bağlanma");
  await menu("Sunucu bağlantısı");
  await tap("Kendi sunucumda");
  await type("Sunucu adresi", "http://ornek.com");
  await tap("Bağlan");
  await find(/şifresiz \(http\) bağlanılmaz/);
  await shot("connection-refused");
  await tap("Vazgeç");
  await menu("Sunucu bağlantısı");
  await tap("Kendi sunucumda");
  await type("Sunucu adresi", ADDRESS);
  await shot("connection");
  await tap("Bağlan");
  await find("Giriş yap", { seconds: 60 });
  assert.ok(seen("Bağlantıyı değiştir"));
  await shot("sign-in");
  await type("Erişim parolası", PASSWORD);
  await tap("Giriş yap");
  await find(/Hikâyeler/, { seconds: 60 });
  await shot("server-today");
  assert.equal(seen("Bağlantıyı değiştir"), false);

  console.log("3. Sunucuya kayıt ve başka cihazdan gelen değişiklik");
  await addWord("lantern", "fener");
  assert.ok(words(await notebook()).includes("lantern"));
  assert.ok(!words(await notebook()).includes("harbour"));
  await notebook((data) => ({
    ...data,
    words: [...data.words, { ...data.words[0], id: "other", word: "anchor" }],
  }));
  await find("anchor", { seconds: 45, scroll: true });
  await shot("server-words");

  console.log("4. Yedek indirme, geri tuşu ve yeniden açılış");
  await menu("Yedeği indir");
  await tap("Tam yedek");
  await tap("Yedeği oluştur ve indir");
  const until = Date.now() + 40_000;
  let files = "";
  while (!/\.zip/.test(files) && Date.now() < until) {
    await sleep(2000);
    files = shell("ls", "-l", "/sdcard/Download/");
  }
  await shot("download");
  assert.match(files, /\.zip/);
  await sleep(1500);
  shell("input", "keyevent", "BACK");
  await sleep(1500);
  await shot("after-back");
  assert.match(shell("dumpsys", "window"), new RegExp(`mCurrentFocus.*${APP}`));
  await restart();
  await find(/Hikâyeler/, { seconds: 60 });
  assert.equal(seen("Giriş yap"), false);

  console.log("5. Telefondaki deftere dönüş");
  await menu("Sunucu bağlantısı");
  await tap("Bu telefonda");
  await tap("Bu telefonu kullan");
  await tap("Kelimeler", { seconds: 60 });
  await find("harbour", { scroll: true });
  assert.equal(seen("lantern"), false);
  await shot("phone-again");
  console.log(
    "Android uygulaması telefondaki defterle ve sunucudaki defterle çalışıyor.",
  );
} catch (error) {
  await shot("failure").catch(() => {});
  console.error(adb("logcat", "-d", "-t", "150", "*:E").slice(-6000));
  throw error;
} finally {
  await new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
  await rm(directory, { recursive: true, force: true });
}
