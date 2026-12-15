// Entry point bundled by desktop/bundle-server.mjs into
// server-bundle/electron-updater.mjs. The packaged app ships no node_modules,
// so electron-updater is bundled the same way the local server is.
export { autoUpdater } from "electron-updater";
