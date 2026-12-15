// English Desk desktop app (Electron). It runs the same local server as the
// web version inside the app and shows it in a window, so the user needs no
// Node.js, npm or browser. Personal data lives in the user's app-data folder:
//   Windows: %APPDATA%\English Desk\data
//   Linux:   ~/.config/English Desk/data
import { app, BrowserWindow, dialog, Menu, shell } from "electron";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { createUpdater } from "./updater.mjs";

const PREFERRED_PORT = 18181;

if (!app.requestSingleInstanceLock()) app.quit();

let server;
let window;
let origin;
let updater;
// Replaced once the server module is loaded; reads the offline switch the
// person set in the app (or forced through ENGLISH_DESK_OFFLINE).
let offlineNow = () => false;
const PROJECT_PAGE = "https://github.com/Teknoloji-Filozoflari/English-Desk";

// Use a fixed port when free, so browser storage (theme choice) stays the same
// between launches; otherwise let the system pick one.
function freePort(preferred) {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => {
      const fallback = createServer();
      fallback.listen(0, "127.0.0.1", () => {
        const { port } = fallback.address();
        fallback.close(() => resolve(port));
      });
    });
    probe.listen(preferred, "127.0.0.1", () =>
      probe.close(() => resolve(preferred)),
    );
  });
}

const dataFolder = () => join(app.getPath("userData"), "data");

async function startServer() {
  const data = dataFolder();
  process.env.ENGLISH_DESK_DATA_DIR = data;
  process.env.ENGLISH_DESK_RUNTIME_DIR = join(
    app.getPath("userData"),
    "runtime",
  );
  const port = await freePort(PREFERRED_PORT);
  const origin = `http://127.0.0.1:${port}`;
  const { createNotebookServer, readOfflineMode } =
    await import("../server-bundle/serve.mjs");
  offlineNow = () => readOfflineMode({ directory: data });
  server = createNotebookServer({ directory: data, port, origins: [origin] });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return origin;
}

// Saves the same support report the web app offers: versions, sizes and
// record counts, with no notebook text and no folder paths.
async function saveDiagnostics() {
  try {
    const response = await fetch(origin + "/api/system/diagnostics");
    if (!response.ok) throw new Error(`Sunucu ${response.status} döndürdü.`);
    const day = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      title: "Sorun raporu paketini kaydet",
      defaultPath: join(
        app.getPath("documents"),
        `english-desk-diagnostics-${day}.json`,
      ),
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (canceled || !filePath) return;
    await writeFile(filePath, await response.text());
    await dialog.showMessageBox(window, {
      type: "info",
      message: "Sorun raporu kaydedildi.",
      detail:
        "Rapor kelime, hikâye veya not metni içermez; yalnızca sürüm, boyut ve kayıt sayıları vardır. Sorun bildirirken dosyayı ekleyebilirsin.",
    });
  } catch (error) {
    dialog.showErrorBox("Rapor hazırlanamadı", String(error?.message ?? error));
  }
}

// The menu bar stays hidden until Alt is pressed, so the window looks the same
// as before; these are the few actions that belong to the desktop shell.
function buildMenu() {
  return Menu.buildFromTemplate([
    {
      label: "Dosya",
      submenu: [
        {
          label: "Veri klasörünü aç",
          click: () => void shell.openPath(dataFolder()),
        },
        { type: "separator" },
        { role: "quit", label: "Çık" },
      ],
    },
    {
      label: "Görünüm",
      submenu: [
        { role: "zoomIn", label: "Yakınlaştır" },
        { role: "zoomOut", label: "Uzaklaştır" },
        { role: "resetZoom", label: "Özgün boyut" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Tam ekran" },
      ],
    },
    {
      label: "Yardım",
      submenu: [
        {
          label: "Güncellemeleri denetle…",
          click: () => void updater?.checkNow(),
        },
        {
          label: "Açılışta güncellemeleri denetle",
          type: "checkbox",
          checked: updater?.enabled ?? true,
          enabled: app.isPackaged,
          click: (item) => void updater?.setEnabled(item.checked),
        },
        { type: "separator" },
        {
          label: "Sorun raporu paketini kaydet…",
          click: () => void saveDiagnostics(),
        },
        {
          label: "Proje sayfası",
          click: () => void shell.openExternal(PROJECT_PAGE),
        },
        { type: "separator" },
        { label: `Sürüm ${app.getVersion()}`, enabled: false },
      ],
    },
  ]);
}

function createWindow() {
  window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 500,
    title: "English Desk",
    autoHideMenuBar: true,
    backgroundColor: "#F5F2EC",
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  // Links to other sites open in the user's browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url) && !url.startsWith(origin))
      void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(origin)) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    }
  });
  window.once("ready-to-show", () => window.show());
  void window.loadURL(origin + "/");
}

app.on("second-instance", () => {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  try {
    origin = await startServer();
    createWindow();
    updater = createUpdater({
      getWindow: () => window,
      settingsFile: join(app.getPath("userData"), "update-settings.json"),
      isOffline: () => offlineNow(),
    });
    // Only the smoke test sets this; it needs a handle on the updater.
    if (process.env.ENGLISH_DESK_TEST_HOOKS === "1")
      globalThis.englishDeskUpdater = updater;
    await updater.start();
    Menu.setApplicationMenu(buildMenu());
  } catch (error) {
    dialog.showErrorBox(
      "English Desk açılamadı",
      `Yerel kayıt sunucusu başlatılamadı: ${error?.message ?? error}`,
    );
    app.quit();
  }
});

app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => {
  server?.close();
  server?.closeAllConnections?.();
});
