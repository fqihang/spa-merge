import { beforeEach, describe, expect, it } from "vitest";
import { createMergeRequest, previewPairRoute, pullFeedbacks } from "./api";
import { clearPortalEvents, listPortalEvents, PortalApiError } from "./portal-events";
import { createMergePortalRouteKey } from "./route-key";

describe("Merge Portal API contract", () => {
  beforeEach(() => {
    clearPortalEvents();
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
      report_template_binding: {
        source: "topic_template_family",
        ai_merge_skill_id: "skill.topic_report_merge",
        member_role_template_key: "member",
        warnings: []
      },
      member_name: "Jenson",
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
});
