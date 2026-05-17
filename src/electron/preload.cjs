const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("poa", {
  apiBase: process.env.SPA_API_BASE || process.env.POA_API_BASE || "http://127.0.0.1:37621",
  getApiBase: () => ipcRenderer.invoke("get-api-base"),
  readClipboardCandidate: () => ipcRenderer.invoke("read-clipboard-candidate"),
  onFocusCapture: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("focus-capture", listener);
    return () => ipcRenderer.removeListener("focus-capture", listener);
  },
  onClipboardCaptureShortcut: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("clipboard-capture-shortcut", listener);
    return () => ipcRenderer.removeListener("clipboard-capture-shortcut", listener);
  }
});
