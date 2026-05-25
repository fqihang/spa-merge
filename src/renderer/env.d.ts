type ClipboardCaptureCandidate =
  | {
      kind: "image";
      signature: string;
      preview: string;
      dataUrl: string;
      mimeType: string;
      width: number;
      height: number;
    }
  | {
      kind: "text" | "link" | "document";
      signature: string;
      preview: string;
      text: string;
      filename?: string;
      path?: string;
    };

interface Window {
  poa?: {
    apiBase?: string;
    getApiBase?: () => Promise<string>;
    ensureCoreReady?: () => Promise<string>;
    readClipboardCandidate?: () => Promise<ClipboardCaptureCandidate | undefined>;
    chooseDirectory?: () => Promise<string | undefined>;
    showPet?: () => Promise<void>;
    hidePet?: () => Promise<void>;
    getShellSurface?: () => Promise<"main" | "pet-companion">;
    onFocusCapture?: (callback: () => void) => () => void;
  };
}
