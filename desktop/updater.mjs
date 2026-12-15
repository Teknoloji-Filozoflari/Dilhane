// Update checks for the desktop app. electron-updater reads the release files
// that electron-builder publishes to GitHub Releases (latest.yml,
// latest-linux.yml). Nothing is downloaded without the user's consent, and the
// notebook lives in the app-data folder, which an update never touches.
import { app, dialog } from "electron";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  DEFAULT_UPDATE_SETTINGS,
  parseUpdateSettings,
  serializeUpdateSettings,
  shouldOffer,
  updatesAllowed,
} from "./update-settings.mjs";

export function createUpdater({
  getWindow,
  settingsFile,
  // Offline mode: update checks contact GitHub, so they wait while it is on.
  isOffline = () => false,
  log = console,
}) {
  let settings = { ...DEFAULT_UPDATE_SETTINGS };
  let updater = null;
  let busy = false;
  let manualRun = false;
  let ready = false;

  async function loadSettings() {
    try {
      settings = parseUpdateSettings(await readFile(settingsFile, "utf8"));
    } catch {
      settings = { ...DEFAULT_UPDATE_SETTINGS };
    }
  }
  async function saveSettings() {
    try {
      await mkdir(dirname(settingsFile), { recursive: true });
      await writeFile(settingsFile, serializeUpdateSettings(settings));
    } catch (error) {
      log.error?.("Güncelleme ayarı kaydedilemedi:", error?.message ?? error);
    }
  }
  const say = (options) => {
    const window = getWindow();
    return window
      ? dialog.showMessageBox(window, options)
      : dialog.showMessageBox(options);
  };

  async function engine() {
    if (updater) return updater;
    const { autoUpdater } =
      await import("../server-bundle/electron-updater.mjs");
    // The user decides about every download; installing waits for a restart.
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = false;
    autoUpdater.logger = {
      info: (message) => log.log?.(String(message)),
      warn: (message) => log.warn?.(String(message)),
      error: (message) => log.error?.(String(message)),
      debug: () => {},
    };
    autoUpdater.on("update-available", (info) => void offer(info));
    autoUpdater.on("update-not-available", () => {
      busy = false;
      if (manualRun)
        void say({
          type: "info",
          message: "English Desk güncel.",
          detail: `Kullandığın sürüm (${app.getVersion()}) en yeni yayın.`,
        });
    });
    autoUpdater.on("download-progress", (progress) =>
      getWindow()?.setProgressBar(
        Math.min(1, Math.max(0, (progress.percent ?? 0) / 100)),
      ),
    );
    autoUpdater.on("update-downloaded", (info) => {
      busy = false;
      ready = true;
      getWindow()?.setProgressBar(-1);
      void installPrompt(info);
    });
    autoUpdater.on("error", (error) => {
      busy = false;
      getWindow()?.setProgressBar(-1);
      log.error?.("Güncelleme hatası:", error?.message ?? error);
      if (manualRun)
        void say({
          type: "error",
          message: "Güncelleme denetlenemedi.",
          detail:
            "İnternet bağlantını kontrol edip tekrar dene. Defterin etkilenmedi.",
        });
    });
    updater = autoUpdater;
    return updater;
  }

  async function offer(info) {
    if (!shouldOffer({ version: info.version, settings, manual: manualRun })) {
      busy = false;
      return;
    }
    const { response } = await say({
      type: "info",
      message: `English Desk ${info.version} yayımlandı.`,
      detail: `Kullandığın sürüm: ${app.getVersion()}. Defterin, yedeklerin ve seslerin güncellemeden etkilenmez. Güncellemeyi şimdi indirmek ister misin?`,
      buttons: ["İndir", "Sonra", "Bu sürümü atla"],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      getWindow()?.setProgressBar(2); // indeterminate until progress arrives
      try {
        await updater.downloadUpdate();
      } catch (error) {
        busy = false;
        log.error?.("İndirme hatası:", error?.message ?? error);
      }
      return;
    }
    busy = false;
    if (response === 2) {
      settings = { ...settings, skip: info.version };
      await saveSettings();
    }
  }

  async function installPrompt(info) {
    const { response } = await say({
      type: "info",
      message: `English Desk ${info.version} indirildi.`,
      detail:
        "Şimdi yeniden başlatıp kurabilir ya da uygulamayı kapattığında kurulmasını bekleyebilirsin.",
      buttons: ["Yeniden başlat ve kur", "Kapatırken kur"],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) updater.quitAndInstall(false, true);
  }

  async function check({ manual = false } = {}) {
    if (busy) return;
    if (ready) {
      void say({
        type: "info",
        message: "Güncelleme indirildi.",
        detail: "Uygulamayı kapattığında otomatik kurulacak.",
      });
      return;
    }
    if (
      !updatesAllowed({ settings, env: process.env, packaged: app.isPackaged })
    ) {
      if (manual)
        void say({
          type: "info",
          message: "Güncelleme denetimi bu sürümde kapalı.",
          detail: app.isPackaged
            ? "Yardım menüsünden açabilirsin."
            : "Geliştirme çalıştırmasında güncelleme denetlenmez.",
        });
      return;
    }
    if (isOffline()) {
      if (manual)
        void say({
          type: "info",
          message: "Çevrimdışı mod açık.",
          detail:
            "Güncelleme denetimi internete bağlanır. Çevrimdışı modu kapatınca tekrar dene.",
        });
      return;
    }
    busy = true;
    manualRun = manual;
    try {
      await (await engine()).checkForUpdates();
    } catch (error) {
      busy = false;
      log.error?.("Güncelleme denetimi başarısız:", error?.message ?? error);
      if (manual)
        void say({
          type: "error",
          message: "Güncelleme denetlenemedi.",
          detail: "İnternet bağlantını kontrol edip tekrar dene.",
        });
    }
  }

  return {
    async start() {
      await loadSettings();
      // Wait for the window to settle so the check never slows the first paint.
      setTimeout(() => void check(), 15_000).unref();
    },
    checkNow: () => check({ manual: true }),
    // Loads the bundled updater and reports the version it believes is
    // installed. Used by the packaged-app smoke test; contacts nothing.
    async probe() {
      return (await engine()).currentVersion.version;
    },
    get enabled() {
      return settings.check;
    },
    async setEnabled(value) {
      settings = { ...settings, check: value };
      await saveSettings();
    },
  };
}
