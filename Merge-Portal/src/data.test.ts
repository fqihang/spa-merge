import { describe, expect, it } from "vitest";
import { compiledReports, feedbacks, productLines, publishedReports, pushes, topicGroups } from "./data";
import { createMergePortalRouteKey, isMergePortalRouteKey } from "./route-key";

describe("Merge Portal fixture data", () => {
  it("defines a stable L1/L2/L3 topic tree with inboxStatus", () => {
    const keys = new Set(topicGroups.map((g) => g.key));
    expect(keys.size).toBe(topicGroups.length);
    expect(topicGroups.some((g) => g.level === "L1")).toBe(true);
    expect(topicGroups.some((g) => g.level === "L2")).toBe(true);
    expect(topicGroups.some((g) => g.level === "L3")).toBe(true);

    for (const group of topicGroups) {
      expect(["L1", "L2", "L3"]).toContain(group.level);
      expect(productLines.some((line) => line.key === group.productLineKey)).toBe(true);
      if (group.parentKey) expect(keys.has(group.parentKey)).toBe(true);
      if (group.level === "L1") expect(group.parentKey).toBeUndefined();
      if (group.level !== "L1") expect(group.mergeTargetKey).toBeTruthy();
      expect(typeof group.inboxStatus.newReports).toBe("number");
      expect(typeof group.inboxStatus.newSignals).toBe("number");
      expect(typeof group.inboxStatus.pendingFeedback).toBe("number");
      expect(group.contributors.length).toBeGreaterThan(0);
      expect(group.theme).toBeTruthy();
      expect(Array.isArray(group.metrics)).toBe(true);
    }
  });

  it("models child topics as subtopic contributors with route keys", () => {
    const growth = topicGroups.find((group) => group.key === "growth");
    const checkoutContributor = growth?.contributors.find((contributor) => contributor.key === "growth.checkout");

    expect(checkoutContributor).toMatchObject({
      role: "subtopic",
      topicKey: "growth.checkout"
    });
    expect(createMergePortalRouteKey("growth", "growth.checkout")).toBe("merge-t-growth-growth-growth-checkout");
  });

  it("routes every push to an existing topic key with valid lane and status", () => {
    const topicKeys = new Set(topicGroups.map((g) => g.key));

    for (const push of pushes) {
      expect(topicKeys.has(push.topicKey)).toBe(true);
      expect(isMergePortalRouteKey(push.routeKey)).toBe(true);
      expect(["open", "merged_up", "archived"]).toContain(push.status);
      expect(["report", "signal"]).toContain(push.lane);
      if (push.lane === "signal") {
        expect(["idea", "badcase", "solution", "note", "gap"]).toContain(push.signalKind);
      }
    }
  });

  it("computes human-transferable merge-t route keys from topic and source identity", () => {
    const checkoutPush = pushes.find((push) => push.id === "push-001");
    expect(checkoutPush?.routeKey).toBe(createMergePortalRouteKey("growth.checkout", "mina"));
    expect(checkoutPush?.routeKey).toBe("merge-t-growth-checkout-mina");
  });

  it("validates provenanceChain references in merged upstream pushes", () => {
    const pushIds = new Set(pushes.map((p) => p.id));
    const topicKeys = new Set(topicGroups.map((g) => g.key));

    for (const push of pushes) {
      for (const link of push.provenanceChain) {
        expect(pushIds.has(link.upstreamPushId)).toBe(true);
        expect(topicKeys.has(link.upstreamTopicKey)).toBe(true);
        expect(link.originalAuthorKey).toBeTruthy();
        expect(link.mergedByMemberKey).toBeTruthy();
      }
    }

    for (const mergedPush of pushes.filter((p) => p.status === "merged_up")) {
      const hasDownstream = pushes.some((p) =>
        p.provenanceChain.some((l) => l.upstreamPushId === mergedPush.id)
      );
      expect(hasDownstream).toBe(true);
    }
  });

  it("attaches feedbacks to real push IDs and topic keys", () => {
    const pushIds = new Set(pushes.map((p) => p.id));
    const topicKeys = new Set(topicGroups.map((g) => g.key));

    for (const fb of feedbacks) {
      expect(pushIds.has(fb.targetPushId)).toBe(true);
      expect(topicKeys.has(fb.targetTopicKey)).toBe(true);
      expect(["pending", "pulled"]).toContain(fb.pullStatus);
      expect(["comment", "merged_up_notice"]).toContain(fb.kind);
    }
  });

  it("includes compiled reports with valid push and feedback references", () => {
    const pushIds = new Set(pushes.map((p) => p.id));
    const feedbackIds = new Set(feedbacks.map((f) => f.id));
    const topicKeys = new Set(topicGroups.map((g) => g.key));

    for (const report of compiledReports) {
      expect(topicKeys.has(report.topicKey)).toBe(true);
      for (const pid of report.attachedPushIds) expect(pushIds.has(pid)).toBe(true);
      for (const fid of report.feedbackContextIds) expect(feedbackIds.has(fid)).toBe(true);
      expect(["draft", "ready", "pushed_up"]).toContain(report.status);
      expect(report.draftBody.length).toBeGreaterThan(0);
    }
  });

  it("includes published reports for the product-line sharing surface", () => {
    const productLineKeys = new Set(productLines.map((line) => line.key));
    const topicKeys = new Set(topicGroups.map((group) => group.key));

    expect(publishedReports.length).toBeGreaterThan(0);
    for (const report of publishedReports) {
      expect(productLineKeys.has(report.productLineKey)).toBe(true);
      expect(topicKeys.has(report.topicKey)).toBe(true);
      expect(["published", "superseded", "archived"]).toContain(report.status);
      expect(["ongoing", "completed"]).toContain(report.topicLifecycleStatus);
      expect(report.htmlArtifact).toContain("<");
      expect(report.markdownSource.length).toBeGreaterThan(0);
      expect(report.viewUrl).toContain(`/reports/report/${report.id}`);
    }
  });
});
