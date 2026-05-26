import { describe, expect, it } from "vitest";
import { extractMergePortalRouteKeyFromPaste, isMergePortalShortcutRouteKey } from "./merge-portal";

describe("Merge Portal route keys", () => {
  it("detects Merge Portal shortcut keys without resolving identity locally", () => {
    expect(isMergePortalShortcutRouteKey("merge-t-growth-checkout-mina")).toBe(true);
    expect(isMergePortalShortcutRouteKey("merge-t-growth-checkout-refunds-aria")).toBe(true);
    expect(isMergePortalShortcutRouteKey("growth.checkout/mina")).toBe(false);
  });

  it("extracts only standalone shortcut keys from Inbox paste text", () => {
    expect(extractMergePortalRouteKeyFromPaste(" merge-t-growth-checkout-mina ")).toBe("merge-t-growth-checkout-mina");
    expect(extractMergePortalRouteKeyFromPaste("note merge-t-growth-checkout-mina")).toBeUndefined();
    expect(extractMergePortalRouteKeyFromPaste("growth.checkout/mina")).toBeUndefined();
  });
});
