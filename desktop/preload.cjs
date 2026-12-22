// The only thing the notebook page can ask of the desktop app: open the window
// that chooses between this computer and a server. The page may come from that
// server, so nothing else is exposed.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("englishDeskDesktop", {
  openConnection: () => ipcRenderer.send("connection:open"),
});
