const shortcutRouteKeyPattern = /^merge-t-[a-z0-9][a-z0-9-]*(?:-[a-z0-9][a-z0-9-]*){2,}$/i;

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
