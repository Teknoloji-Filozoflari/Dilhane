// Dilhane desktop app (Electron). It runs the same local server as the
// web version inside the app and shows it in a window, so the user needs no
// Node.js, npm or browser. Personal data lives in the user's app-data folder:
//   Windows: %APPDATA%\English Desk\data
//   Linux:   ~/.config/English Desk/data
// (the app's first name; the folder keeps it so nobody loses their notebook)
// The window can instead show the notebook on the person's own server; then no
// local server runs, and the notebook on this computer is left as it is.
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  session,
  shell,
} from "electron";
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createUpdater } from "./updater.mjs";

const PREFERRED_PORT = 18181;
// Windows takes the icon from the .exe. On Linux the panel finds it through the
// installed .desktop file, but an AppImage has none, so the window carries it.
const WINDOW_ICON = fileURLToPath(
  new URL("./icons/256x256.png", import.meta.url),
);

// Before anything touches the folder, the instance lock included.
if (!app.commandLine.hasSwitch("user-data-dir"))
  app.setPath("userData", join(app.getPath("appData"), "English Desk"));

if (!app.requestSingleInstanceLock()) app.quit();

// Chromium speaks through speech-dispatcher on Linux, but only when it is told
// to. Without this there is no voice at all and the listen buttons stay mute.
if (process.platform === "linux")
  app.commandLine.appendSwitch("enable-speech-dispatcher");

let server;
let window;
let connectionWindow;
let connection = { mode: "local", origin: "" };
let origin;
let updater;
// Replaced once the server module is loaded; reads the offline switch the
// person set in the app (or forced through ENGLISH_DESK_OFFLINE).
let offlineNow = () => false;
// The local server only answers requests that carry this per-launch secret, so
// other programs (or other users) on the same computer cannot read the notebook
// through the open port. The window gets it as a cookie; nothing is stored.
let accessToken = "";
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

const connectionFile = () => join(app.getPath("userData"), "connection.json");
const inServerMode = () => connection.mode === "server";
// Shared with the Android app: src/server-address.ts.
const addresses = import("../server-bundle/server-address.mjs");

async function stopServer() {
  if (!server) return;
  const closing = server;
  server = undefined;
  await new Promise((resolve) => {
    closing.close(resolve);
    closing.closeAllConnections?.();
  });
}

async function startServer() {
  const data = dataFolder();
  process.env.ENGLISH_DESK_DATA_DIR = data;
  process.env.ENGLISH_DESK_RUNTIME_DIR = join(
    app.getPath("userData"),
    "runtime",
  );
  const {
    createNotebookServer,
    readOfflineMode,
    issueSession,
    sessionCookieName,
  } = await import("../server-bundle/serve.mjs");
  offlineNow = () => readOfflineMode({ directory: data });
  if (inServerMode()) return connection.origin;
  const port = await freePort(PREFERRED_PORT);
  const origin = `http://127.0.0.1:${port}`;
  accessToken = randomBytes(32).toString("base64url");
  server = createNotebookServer({
    directory: data,
    port,
    origins: [origin],
    accessToken,
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  await session.defaultSession.cookies.set({
    url: origin,
    name: sessionCookieName(port),
    value: issueSession(accessToken),
    httpOnly: true,
    sameSite: "strict",
    expirationDate: Math.floor(Date.now() / 1000) + 29 * 86400,
  });
  return origin;
}

// Saves the same support report the web app offers: versions, sizes and
// record counts, with no notebook text and no folder paths.
async function saveDiagnostics() {
  try {
    const response = await fetch(origin + "/api/system/diagnostics", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) throw new Error(`Sunucu ${response.status} döndürdü.`);
    const day = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      title: "Sorun raporu paketini kaydet",
      defaultPath: join(
        app.getPath("documents"),
        `dilhane-diagnostics-${day}.json`,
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
        {
          label: "Sunucu bağlantısı…",
          click: () => openConnectionWindow(),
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
          // A server offers its own report on the page.
          enabled: !inServerMode(),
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

async function createWindow() {
  const { isSameOrigin } = await addresses;
  window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 500,
    title: "Dilhane",
    ...(process.platform === "linux" ? { icon: WINDOW_ICON } : {}),
    autoHideMenuBar: true,
    backgroundColor: "#F5F2EC",
    show: false,
    webPreferences: {
      preload: fileURLToPath(new URL("./preload.cjs", import.meta.url)),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  // Links to other sites open in the user's browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url) && !isSameOrigin(url, origin))
      void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!isSameOrigin(url, origin)) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    }
  });
  window.once("ready-to-show", () => window.show());
  // The title says which notebook is open when it is not the usual one.
  window.on("page-title-updated", (event) => event.preventDefault());
  window.webContents.on(
    "did-fail-load",
    (_event, code, _description, _url, isMainFrame) => {
      // -3 is a load replaced by another one.
      if (isMainFrame && code !== -3) void loadFailed();
    },
  );
}

// Opens the chosen notebook in the window: at start and after a new choice.
async function openNotebook() {
  await stopServer();
  origin = await startServer();
  window.setTitle(
    inServerMode() ? `Dilhane — ${new URL(origin).host}` : "Dilhane",
  );
  Menu.setApplicationMenu(buildMenu());
  void loadPage();
}

async function loadPage() {
  if (inServerMode()) {
    // An address that never answers takes minutes to fail in the window, and
    // this check can say what is wrong. Show the window meanwhile.
    window.show();
    try {
      const { checkServer } = await addresses;
      await checkServer(origin, (url, init) => fetch(url, init));
    } catch (error) {
      void loadFailed(error.message);
      return;
    }
  }
  // Failures are reported by did-fail-load.
  await window.loadURL(origin + "/").catch(() => {});
}

async function loadFailed(reason) {
  window.show();
  const { response } = await dialog.showMessageBox(window, {
    type: "warning",
    message: inServerMode() ? "Sunucuya bağlanılamadı." : "Defter açılamadı.",
    detail: inServerMode()
      ? `${reason ?? `${origin} yanıt vermiyor.`}\n\nBu bilgisayardaki defterine “Bağlantı ayarları” ile dönebilirsin.`
      : "Uygulamanın yerel sunucusu yanıt vermedi.",
    buttons: ["Tekrar dene", "Bağlantı ayarları", "Çık"],
    defaultId: 0,
    cancelId: 2,
  });
  if (response === 0) void loadPage();
  else if (response === 1) openConnectionWindow();
  else app.quit();
}

function openConnectionWindow() {
  if (connectionWindow) {
    connectionWindow.focus();
    return;
  }
  connectionWindow = new BrowserWindow({
    width: 540,
    height: 470,
    parent: window,
    modal: true,
    useContentSize: true,
    resizable: false,
    minimizable: false,
    title: "Sunucu bağlantısı",
    webPreferences: {
      preload: fileURLToPath(
        new URL("./connection-preload.cjs", import.meta.url),
      ),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  connectionWindow.setMenu(null);
  connectionWindow.on("closed", () => {
    connectionWindow = undefined;
  });
  void connectionWindow.loadFile(
    fileURLToPath(new URL("./connection.html", import.meta.url)),
  );
}

function handleConnection() {
  // The notebook page may only open the window; the choice itself is taken
  // from that window alone.
  const fromDialog = (event) =>
    !!connectionWindow && event.sender === connectionWindow.webContents;
  ipcMain.on("connection:open", (event) => {
    if (event.sender === window?.webContents) openConnectionWindow();
  });
  ipcMain.on("connection:cancel", (event) => {
    if (fromDialog(event)) connectionWindow.close();
  });
  ipcMain.handle("connection:load", (event) =>
    fromDialog(event) ? connection : null,
  );
  ipcMain.handle("connection:save", async (event, choice) => {
    if (!fromDialog(event)) return { error: "Geçersiz istek." };
    try {
      let next = { mode: "local", origin: connection.origin };
      if (choice?.mode === "server") {
        const { parseServerAddress, checkServer } = await addresses;
        const address = parseServerAddress(String(choice.address ?? ""));
        await checkServer(address, (url, init) => fetch(url, init));
        next = { mode: "server", origin: address };
      }
      await writeFile(connectionFile(), JSON.stringify(next, null, 2) + "\n");
      connection = next;
      connectionWindow?.close();
      void openNotebook().catch(startFailed);
      return {};
    } catch (error) {
      return { error: String(error?.message ?? error) };
    }
  });
}

function startFailed(error) {
  dialog.showErrorBox(
    "Dilhane açılamadı",
    `Yerel kayıt sunucusu başlatılamadı: ${error?.message ?? error}`,
  );
  app.quit();
}

app.on("second-instance", () => {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  try {
    // The window has spell checking off, but Chromium would still download its
    // dictionary at start, even in offline mode.
    session.defaultSession.setSpellCheckerLanguages([]);
    // The page can come from a server: it gets full screen and copying, and no
    // camera, microphone, location or notifications.
    session.defaultSession.setPermissionRequestHandler(
      (_contents, permission, allow) =>
        allow(["fullscreen", "clipboard-sanitized-write"].includes(permission)),
    );
    const { parseConnection } = await addresses;
    connection = parseConnection(
      await readFile(connectionFile(), "utf8").catch(() => ""),
    );
    handleConnection();
    await createWindow();
    await openNotebook();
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
    startFailed(error);
  }
});

app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => {
  server?.close();
  server?.closeAllConnections?.();
});
