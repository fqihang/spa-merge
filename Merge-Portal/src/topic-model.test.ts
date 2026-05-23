import { describe, expect, it } from "vitest";
import { topicGroups } from "./data";
import {
  contributorRouteKey,
  parseTopicReportTemplate,
  syncSubtopicContributors,
  validateParentChange
} from "./topic-model";

describe("Topic model helpers", () => {
  it("rejects parent changes that exceed the default 3-level depth", () => {
    const search = topicGroups.find((group) => group.key === "growth.search");
    const refunds = topicGroups.find((group) => group.key === "growth.checkout.refunds");

    expect(search).toBeTruthy();
    expect(refunds).toBeTruthy();
    expect(validateParentChange(topicGroups, search!.id, refunds!.key)).toEqual({
      ok: false,
      reason: "max_depth"
    });
  });

  it("syncs child topics as subtopic contributors", () => {
    const synced = syncSubtopicContributors(topicGroups);
    const checkout = synced.find((group) => group.key === "growth.checkout");
    const refunds = checkout?.contributors.find((contributor) => contributor.key === "growth.checkout.refunds");

    expect(refunds).toMatchObject({
      role: "subtopic",
      name: "Refunds",
      topicKey: "growth.checkout.refunds"
    });
    expect(contributorRouteKey("growth.checkout", refunds!)).toBe("merge-t-growth-checkout-growth-checkout-refunds");
  });

  it("parses a topic report template into markdown and prompt artifacts", () => {
    const parsed = parseTopicReportTemplate({
      rawText: "Weekly Checkout Update\nProgress:\nRefund risk evidence",
      topicName: "Checkout",
      metrics: ["payment success rate"]
    });

    expect(parsed.markdown).toContain("# Weekly Checkout Update");
    expect(parsed.markdown).toContain("## Progress");
    expect(parsed.prompt).toContain("Checkout");
    expect(parsed.prompt).toContain("payment success rate");
  });
});
