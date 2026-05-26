import { Inbox, ThumbsUp } from "lucide-react";
import { describe, expect, it } from "vitest";
import { navIconForView, navSections } from "./app-constants";

describe("navIconForView", () => {
  it("uses the same icon source for navigation and empty states", () => {
    expect(navIconForView("goodcases")).toBe(ThumbsUp);
    expect(navIconForView("inbox")).toBe(Inbox);
  });

  it("does not expose Gaps as a navigation item", () => {
    const navKeys = navSections.flatMap((section) => section.items).map((item) => item.key);
    expect(navKeys).not.toContain("gaps");
  });
});
