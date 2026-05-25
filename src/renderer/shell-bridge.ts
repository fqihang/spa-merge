type WailsAppBridge = {
  GetApiBase?: () => Promise<string>;
  EnsureCoreReady?: () => Promise<string>;
  ReadClipboardCandidate?: () => Promise<ClipboardCaptureCandidate | undefined>;
  SelectArchiveVaultDirectory?: () => Promise<string>;
  ShowPet?: () => Promise<void>;
  HidePet?: () => Promise<void>;
  GetShellSurface?: () => Promise<"main" | "pet-companion">;
};

type WailsRuntimeBridge = {
  EventsOn?: (eventName: string, callback: (...data: unknown[]) => void) => void;
  EventsOff?: (eventName: string) => void;
};

type WailsWindow = Window & {
  go?: {
    main?: {
      App?: WailsAppBridge;
    };
  };
  runtime?: WailsRuntimeBridge;
};

const wailsBridgeTimeoutMs = 5000;
const wailsBridgePollMs = 25;

function delay(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function waitForWailsApp() {
  const startedAt = Date.now();
  while (Date.now() - startedAt < wailsBridgeTimeoutMs) {
    const app = (window as WailsWindow).go?.main?.App;
    if (app) return app;
    await delay(wailsBridgePollMs);
  }
  return undefined;
}

async function waitForWailsRuntime() {
  const startedAt = Date.now();
  while (Date.now() - startedAt < wailsBridgeTimeoutMs) {
    const runtime = (window as WailsWindow).runtime;
    if (runtime?.EventsOn) return runtime;
    await delay(wailsBridgePollMs);
  }
  return undefined;
}

function installWailsPoaBridge() {
  if (typeof window === "undefined" || window.poa) return;
  if (window.location.protocol !== "wails:") return;

  window.poa = {
    apiBase: "http://127.0.0.1:37621",
    getApiBase: async () => {
      const app = await waitForWailsApp();
      return app?.EnsureCoreReady?.() ?? app?.GetApiBase?.() ?? "http://127.0.0.1:37621";
    },
    ensureCoreReady: async () => {
      const app = await waitForWailsApp();
      return app?.EnsureCoreReady?.() ?? app?.GetApiBase?.() ?? "http://127.0.0.1:37621";
    },
    readClipboardCandidate: async () => {
      const app = await waitForWailsApp();
      return app?.ReadClipboardCandidate?.();
    },
    chooseDirectory: async () => {
      const app = await waitForWailsApp();
      const selected = await app?.SelectArchiveVaultDirectory?.();
      return selected?.trim() || undefined;
    },
    showPet: async () => {
      const app = await waitForWailsApp();
      await app?.ShowPet?.();
    },
    hidePet: async () => {
      const app = await waitForWailsApp();
      await app?.HidePet?.();
    },
    getShellSurface: async () => {
      const app = await waitForWailsApp();
      return app?.GetShellSurface?.() ?? "main";
    },
    onFocusCapture: (callback) => {
      let active = true;
      void waitForWailsRuntime().then((runtime) => {
        if (!active || !runtime) return;
        runtime.EventsOn?.("focus-capture", () => callback());
      });
      return () => {
        active = false;
        (window as WailsWindow).runtime?.EventsOff?.("focus-capture");
      };
    }
  };
}

installWailsPoaBridge();
