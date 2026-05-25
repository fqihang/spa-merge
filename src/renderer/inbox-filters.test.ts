import { describe, expect, it } from "vitest";
import type { Lead } from "./types";
import { shouldShowLeadInActiveInbox } from "./inbox-filters";

function makeLead(status: Lead["status"]): Lead {
  return {
    id: `lead-${status}`,
    created_at: "2026-05-25T00:00:00.000Z",
    updated_at: "2026-05-25T00:00:00.000Z",
    source: "clipboard",
    raw_content: "raw",
    summary: "summary",
    status,
    meta: {},
    knowledge_tags: [],
    classification_tags: []
  };
}

describe("shouldShowLeadInActiveInbox", () => {
  it("hides archived and materialized leads from active Inbox", () => {
    expect(shouldShowLeadInActiveInbox(makeLead("inbox"))).toBe(true);
    expect(shouldShowLeadInActiveInbox(makeLead("threaded"))).toBe(true);
    expect(shouldShowLeadInActiveInbox(makeLead("materialized"))).toBe(false);
    expect(shouldShowLeadInActiveInbox(makeLead("archived"))).toBe(false);
  });
});
