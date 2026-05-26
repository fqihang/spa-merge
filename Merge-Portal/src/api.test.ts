import { beforeEach, describe, expect, it } from "vitest";
import {
  createContributionFeedback,
  createContributionRevisionFromPortal,
  createMergeRequest,
  createTopicUsageLink,
  previewPairRoute,
  pullFeedbacks
} from "./api";
import { feedbacks, pushes } from "./data";
import { clearPortalEvents, listPortalEvents, PortalApiError } from "./portal-events";
import { createMergePortalRouteKey } from "./route-key";

describe("Merge Portal API contract", () => {
  beforeEach(() => {
    clearPortalEvents();
    feedbacks.splice(0, feedbacks.length);
    pushes.splice(0, pushes.length);
  });

  it("previews a pair route from the portal route registry", () => {
    const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
    const preview = previewPairRoute(routeKey);

    expect(preview.route_key).toBe(routeKey);
    expect(preview.topic_meta).toMatchObject({
      route_key: routeKey,
      topic_group_key: "payment-processing",
      topic_name: "Payment Processing",
      member_key: "jenson",
      member_name: "Jenson",
      report_template_binding: {
        source: "topic_template_family",
        ai_merge_skill_id: "skill.topic_report_merge",
        member_role_template_key: "member",
        warnings: []
      },
      source: "portal_api"
    });
    expect(preview.topic_meta.report_template_binding?.member_role_template_markdown).toContain("## Progress");
  });

  it("rejects unknown shortcut route keys instead of fabricating metadata", () => {
    expect(() => previewPairRoute("merge-t-growth-unknown-nobody")).toThrow("not assigned");
    const failure = listPortalEvents().find(
      (event) => event.action === "route.resolve" && event.errorCode === "unassigned_route_key"
    );
    expect(failure).toMatchObject({
      action: "route.resolve",
      category: "route",
      result: "failure",
      routeKey: "merge-t-growth-unknown-nobody"
    });
  });

  it("uses the same route resolver for push and feedback pull contracts", () => {
    const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
    const created = createMergeRequest({
      idempotency_key: "test-api-contract",
      push_route_key: routeKey,
      source_type: "idea",
      target_local_signal_id: "local-signal-1",
      title: "Improve payment processing signal flow",
      summary: "A local SPA idea pushed through the route contract.",
      redaction_state: "reviewed"
    });
    const pulled = pullFeedbacks(routeKey);

    expect(created.route).toMatchObject({
      push_route_key: routeKey,
      topic_group_key: "payment-processing",
      member_key: "jenson"
    });
    expect(created.push.routeKey).toBe(routeKey);
    expect(pulled.next_cursor).toMatch(/^cursor_/);
    expect(listPortalEvents().map((event) => event.action)).toEqual(
      expect.arrayContaining(["merge_request.create", "feedback.pull", "route.resolve"])
    );
  });

  it("exposes stable machine-readable route errors", () => {
    try {
      previewPairRoute("not-a-merge-route");
      throw new Error("Expected previewPairRoute to reject");
    } catch (error) {
      expect(error).toBeInstanceOf(PortalApiError);
      expect((error as PortalApiError).code).toBe("invalid_route_key");
    }
  });

  it("creates merge requests as proposal contributions with an initial revision", () => {
    const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
    const created = createMergeRequest({
      idempotency_key: "proposal-model",
      push_route_key: routeKey,
      source_type: "weekly_report",
      target_local_signal_id: "local-report-1",
      title: "Payment processing weekly report",
      body: "Report body",
      redaction_state: "reviewed"
    });

    expect(created.push.status).toBe("proposal");
    expect(created.push.currentArtifact.markdown).toBe("Report body");
    expect(created.push.revisions).toHaveLength(1);
    expect(created.push.revisions[0]).toMatchObject({
      changeMode: "repush",
      sourceSystem: "spa",
      editorContributorKey: "jenson"
    });
    expect(created.push.usageLinks).toEqual([]);
  });

  it("keeps idempotent pushes from creating duplicate proposal revisions", () => {
    const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
    const first = createMergeRequest({
      idempotency_key: "same-idempotency-key",
      push_route_key: routeKey,
      source_type: "idea",
      target_local_signal_id: "local-signal-2",
      title: "First title",
      summary: "First summary"
    });
    const second = createMergeRequest({
      idempotency_key: "same-idempotency-key",
      push_route_key: routeKey,
      source_type: "idea",
      target_local_signal_id: "local-signal-2",
      title: "Second title",
      summary: "Second summary"
    });

    expect(second.merge_request_id).toBe(first.merge_request_id);
    expect(second.push.revisions).toHaveLength(1);
    expect(second.push.title).toBe("First title");
  });

  it("creates owner revisions without overwriting revision history", () => {
    const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
    const created = createMergeRequest({
      idempotency_key: "revision-api",
      push_route_key: routeKey,
      source_type: "idea",
      target_local_signal_id: "local-signal-3",
      title: "Original signal",
      summary: "Original body"
    });

    const revised = createContributionRevisionFromPortal({
      contributionId: created.push.id,
      editorContributorKey: "jenson",
      changeMode: "direct_edit",
      artifact: { markdown: "Edited signal", html: "<article>Edited signal</article>" },
      summary: "Edited text signal"
    });

    expect(revised.revisions).toHaveLength(2);
    expect(revised.currentArtifact.markdown).toBe("Edited signal");
    expect(revised.body).toBe("Edited signal");
  });

  it("creates peer feedback that can be pulled by the source contributor route", () => {
    const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
    const created = createMergeRequest({
      idempotency_key: "peer-feedback-api",
      push_route_key: routeKey,
      source_type: "idea",
      target_local_signal_id: "local-signal-4",
      title: "Peer-visible signal",
      summary: "Signal body"
    });

    createContributionFeedback({
      contributionId: created.push.id,
      authorContributorKey: "jenson",
      authorDisplayName: "Jenson",
      kind: "interesting",
      body: "Interesting, but we need more evidence."
    });

    const pulled = pullFeedbacks(routeKey);

    expect(pulled.feedbacks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          target_push_id: created.push.id,
          kind: "interesting",
          body: "Interesting, but we need more evidence."
        })
      ])
    );
  });

  it("creates usage links for PIC merge without changing source contribution status", () => {
    const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
    const created = createMergeRequest({
      idempotency_key: "usage-link-api",
      push_route_key: routeKey,
      source_type: "weekly_report",
      target_local_signal_id: "local-report-usage",
      title: "Usage source",
      body: "Usage body"
    });

    const updated = createTopicUsageLink({
      contributionId: created.push.id,
      targetArtifactId: "topic-draft-payment-processing",
      usageType: "topic_report_draft",
      createdByContributorKey: "jenson"
    });

    expect(updated.status).toBe("proposal");
    expect(updated.usageLinks).toHaveLength(1);
    expect(updated.usageLinks[0]).toMatchObject({
      targetArtifactId: "topic-draft-payment-processing",
      usageType: "topic_report_draft"
    });
  });
});
