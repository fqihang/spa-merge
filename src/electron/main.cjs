const { app, BrowserWindow, Menu, Tray, clipboard, globalShortcut, ipcMain, nativeImage } = require("electron");
const { spawn } = require("node:child_process");
const { createHash } = require("node:crypto");
const net = require("node:net");
const path = require("node:path");

const productName = "SPA";
const productSubtitle = "S Personal Assistance";
const apiPort = Number(process.env.SPA_API_PORT || process.env.POA_API_PORT || 37621);
const apiBase = `http://127.0.0.1:${apiPort}`;
const vitePort = Number(process.env.SPA_VITE_PORT || 5173);
const isDev = !app.isPackaged;
const appRoot = path.join(__dirname, "../..");
const appIconPngPath = path.join(appRoot, "src", "assets", "spa-doctor-icon.png");

app.setName(productName);
app.setAboutPanelOptions({
  applicationName: productName,
  applicationVersion: app.getVersion(),
  copyright: productSubtitle
});

let mainWindow;
let tray;
let coreProcess;

const singleInstance = app.requestSingleInstanceLock();
if (!singleInstance) {
  app.quit();
}

app.on("second-instance", () => {
  showMainWindow();
});

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1160,
    height: 780,
    minWidth: 980,
    minHeight: 640,
    title: productName,
    backgroundColor: "#f6f5ef",
    titleBarStyle: "hiddenInset",
    icon: createDockIcon(),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.on("before-input-event", (event, input) => {
    const key = String(input.key || "").toLowerCase();
    if (key !== "v") return;
    if (!input.control && !input.meta) return;
    if (input.alt || input.shift) return;
    event.preventDefault();
    mainWindow?.webContents.send("clipboard-capture-shortcut");
  });

  if (isDev) {
    await mainWindow.loadURL(`http://127.0.0.1:${vitePort}`);
  } else {
    await mainWindow.loadFile(path.join(appRoot, "dist/renderer/index.html"));
  }

  mainWindow.on("close", (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const icon = createTrayIcon();

  tray = new Tray(icon);
  tray.setToolTip(productName);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Quick Capture", accelerator: "CommandOrControl+Shift+Space", click: focusCapture },
      { label: "Open SPA", click: showMainWindow },
      { type: "separator" },
      {
        label: "Quit SPA",
        click: requestQuit
      }
    ])
  );
  tray.on("click", focusCapture);
}

function createTrayIcon() {
  return createDockIcon().resize({ width: 18, height: 18 });
}

function createDockIcon() {
  return nativeImage.createFromPath(appIconPngPath);
}

function registerShortcuts() {
  globalShortcut.register("CommandOrControl+Shift+Space", focusCapture);
}

function focusCapture() {
  showMainWindow();
  if (mainWindow) {
    mainWindow.webContents.send("focus-capture");
  }
}

function showMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function requestQuit() {
  app.isQuitting = true;
  app.quit();
}

async function startCoreService() {
  const alreadyRunning = await isPortOpen(apiPort);
  if (alreadyRunning) return;

  coreProcess = spawn("npm", ["run", "core", "--", "--port", String(apiPort)], {
    cwd: appRoot,
    env: {
      ...process.env,
      SPA_API_PORT: String(apiPort),
      POA_API_PORT: String(apiPort)
    },
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32"
  });

  coreProcess.stdout.on("data", (chunk) => {
    console.log(`[core] ${chunk.toString().trim()}`);
  });
  coreProcess.stderr.on("data", (chunk) => {
    console.error(`[core] ${chunk.toString().trim()}`);
  });
  coreProcess.on("exit", (code) => {
    if (!app.isQuitting) {
      console.error(`[core] exited with code ${code}`);
    }
    coreProcess = undefined;
  });

  await waitForPort(apiPort, 10000);
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection(port, "127.0.0.1");
    socket.setTimeout(250);
    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.on("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.on("error", () => resolve(false));
  });
}

async function waitForPort(port, timeoutMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await isPortOpen(port)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Core service did not become ready on port ${port}`);
}

ipcMain.handle("get-api-base", () => apiBase);
ipcMain.handle("read-clipboard-candidate", () => readClipboardCandidate());

function readClipboardCandidate() {
  const image = clipboard.readImage();
  if (!image.isEmpty()) {
    const size = image.getSize();
    const dataUrl = image.toDataURL();
    if (dataUrl.length > 32) {
      return {
        kind: "image",
        signature: hashClipboardValue(`image:${dataUrl}`),
        dataUrl,
        mimeType: mimeTypeFromDataUrl(dataUrl),
        width: size.width,
        height: size.height,
        preview: `Clipboard screenshot ${size.width} x ${size.height}`
      };
    }
  }

  const documentCandidate = readClipboardDocumentCandidate();
  if (documentCandidate) return documentCandidate;

  const text = clipboard.readText().trim();
  if (text.length < 3) return undefined;
  const kind = isLikelyUrl(text) ? "link" : "text";
  return {
    kind,
    signature: hashClipboardValue(`${kind}:${text}`),
    text,
    preview: text.length > 500 ? `${text.slice(0, 497)}...` : text
  };
}

function readClipboardDocumentCandidate() {
  const fileReference = [clipboard.read("public.file-url"), clipboard.read("text/uri-list"), clipboard.readText()]
    .map(normalizeClipboardFileReference)
    .find(Boolean);
  if (!fileReference) return undefined;

  const filename = path.basename(fileReference);
  return {
    kind: "document",
    signature: hashClipboardValue(`document:${fileReference}`),
    text: `Local document reference\nName: ${filename}\nPath: ${fileReference}`,
    filename,
    path: fileReference,
    preview: filename || fileReference
  };
}

function normalizeClipboardFileReference(value) {
  if (!value || typeof value !== "string") return undefined;
  const firstLine = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("#"));
  if (!firstLine) return undefined;

  if (firstLine.startsWith("file://")) {
    try {
      return decodeURIComponent(new URL(firstLine).pathname);
    } catch {
      return undefined;
    }
  }

  if (path.isAbsolute(firstLine) && isLikelyDocumentPath(firstLine)) return firstLine;
  return undefined;
}

function isLikelyDocumentPath(value) {
  return /\.(pdf|docx?|pptx?|xlsx?|csv|tsv|txt|md|rtf|pages|numbers|key|json|html?|png|jpe?g|webp)$/i.test(value);
}

function hashClipboardValue(value) {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

function mimeTypeFromDataUrl(dataUrl) {
  const match = dataUrl.match(/^data:([^;,]+)[;,]/);
  return match?.[1] || "image/png";
}

function isLikelyUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:" || parsed.protocol === "file:";
  } catch {
    return false;
  }
}

app.whenReady().then(async () => {
  if (process.platform === "darwin") {
    app.dock.setIcon(createDockIcon());
  }
  await startCoreService();
  await createMainWindow();
  createTray();
  registerShortcuts();

  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: productName,
        submenu: [
          { label: "Quick Capture", accelerator: "CommandOrControl+Shift+Space", click: focusCapture },
          { label: "Open SPA", click: showMainWindow },
          { type: "separator" },
          { label: "Quit SPA", accelerator: "CommandOrControl+Q", click: requestQuit }
        ]
      },
      { role: "editMenu" },
      { role: "viewMenu" },
      { role: "windowMenu" }
    ])
  );
});

app.on("activate", () => {
  showMainWindow();
});

app.on("before-quit", () => {
  app.isQuitting = true;
});

app.on("will-quit", () => {
  app.isQuitting = true;
  globalShortcut.unregisterAll();
  if (coreProcess) {
    coreProcess.kill();
  }
});
