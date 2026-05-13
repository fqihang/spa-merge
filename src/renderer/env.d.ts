interface Window {
  poa?: {
    apiBase?: string;
    getApiBase?: () => Promise<string>;
    onFocusCapture?: (callback: () => void) => () => void;
  };
}
