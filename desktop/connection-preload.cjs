const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("connection", {
  load: () => ipcRenderer.invoke("connection:load"),
  save: (choice) => ipcRenderer.invoke("connection:save", choice),
  cancel: () => ipcRenderer.send("connection:cancel"),
});
