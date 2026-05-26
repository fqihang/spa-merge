const shortcutRouteKeyPattern = /^merge-t-[a-z0-9][a-z0-9-]*(?:-[a-z0-9][a-z0-9-]*){2,}$/i;
const schemePattern = /^[a-z][a-z0-9+.-]*:\/\//i;

export const defaultMergePortalOrigin = "http://127.0.0.1:5174";

export function isMergePortalShortcutRouteKey(value: string): boolean {
  return shortcutRouteKeyPattern.test(value.trim());
}

export function extractMergePortalRouteKeyFromPaste(text: string): string | undefined {
  const normalized = text.trim();
  if (!normalized) return undefined;

  const lines = normalized
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length !== 1) return undefined;

  const candidate = lines[0];
  return isMergePortalShortcutRouteKey(candidate) ? candidate : undefined;
}

export function normalizeMergePortalOrigin(value: string | undefined): string {
  const trimmed = value?.trim().replace(/\/+$/, "");
  if (!trimmed) return defaultMergePortalOrigin;

  const withScheme = schemePattern.test(trimmed) ? trimmed : `${isLocalMergePortalHost(trimmed) ? "http" : "https"}://${trimmed}`;
  try {
    const url = new URL(withScheme);
    url.search = "";
    url.hash = "";
    if (url.pathname === "/") url.pathname = "";
    return url.toString().replace(/\/+$/, "");
  } catch {
    return withScheme.replace(/\/+$/, "");
  }
}

function isLocalMergePortalHost(value: string): boolean {
  return /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|::1)(?::\d+)?(?:\/|$)/i.test(value);
}
