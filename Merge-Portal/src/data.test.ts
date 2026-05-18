import { describe, expect, it } from "vitest";
import { feedbackEvents, reviewItems, signalComments, topicGroups } from "./data";

describe("Merge Portal fixture data", () => {
  it("defines a stable L1/L2/L3 topic tree without unsupported depths", () => {
    const keys = new Set(topicGroups.map((group) => group.key));

    expect(keys.size).toBe(topicGroups.length);
    expect(topicGroups.some((group) => group.level === "L1")).toBe(true);
    expect(topicGroups.some((group) => group.level === "L2")).toBe(true);
    expect(topicGroups.some((group) => group.level === "L3")).toBe(true);

    for (const group of topicGroups) {
      expect(["L1", "L2", "L3"]).toContain(group.level);
      if (group.parentKey) expect(keys.has(group.parentKey)).toBe(true);
      if (group.level === "L1") expect(group.parentKey).toBeUndefined();
      if (group.level !== "L1") expect(group.mergeTargetKey).toBeTruthy();
      expect(group.weeklyStatus.pushed + group.weeklyStatus.missing + group.weeklyStatus.late).toBeGreaterThan(0);
      expect(group.members.length).toBeGreaterThan(0);
    }
  });

  it("routes every review item to an existing topic group and local signal contract", () => {
    const topicKeys = new Set(topicGroups.map((group) => group.key));

    for (const item of reviewItems) {
      expect(topicKeys.has(item.topicGroupKey)).toBe(true);
      expect(item.pushRouteKey).toContain(item.topicGroupKey);
      expect(item.portalMergeRequestId).toMatch(/^mr-/);
      expect(item.targetLocalSignalId).toMatch(/^spa-/);
      expect(item.history.length).toBeGreaterThan(0);
      expect(["weekly", "signals"]).toContain(item.lane);
      if (item.type === "weekly_report" && item.weeklySections) {
        expect(item.weeklySections.length).toBeGreaterThan(0);
        for (const section of item.weeklySections) {
          expect(section.sourceReports.length).toBeGreaterThan(0);
          expect(section.feedbackPrompt.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("keeps signal comments and feedback events attached to real review items", () => {
    const reviewIds = new Set(reviewItems.map((item) => item.id));

    for (const comment of signalComments) {
      expect(reviewIds.has(comment.targetReviewItemId)).toBe(true);
      if (comment.emitsFeedbackEvent) {
        expect(comment.requestedNextStep).toBeTruthy();
      }
    }

    for (const event of feedbackEvents) {
      const item = reviewItems.find((candidate) => candidate.id === event.targetReviewItemId);
      expect(item).toBeTruthy();
      expect(event.targetLocalSignalId).toBe(item?.targetLocalSignalId);
      expect(event.portalMergeRequestId).toBe(item?.portalMergeRequestId);
      expect(event.pushRouteKey).toBe(item?.pushRouteKey);
      expect(["pending_pull", "pulled", "compiled", "archived"]).toContain(event.status);
    }
  });
});
