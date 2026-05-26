import { feedbacks, pushes, topicGroups } from "./data";
import { createPortalRequestId, PortalApiError, recordPortalEvent, type PortalErrorCode } from "./portal-events";
import { createMergePortalRouteKey, isMergePortalRouteKey } from "./route-key";
import { resolveContributorReportTemplateBinding } from "./topic-model";
import {
  createContributionRevision,
  createTopicFeedback,
  createUsageLink
} from "./topic-workflow";
import type { ContributionArtifact, Feedback, Push, SignalKind, TopicGroup, TopicContributor, UsageLink } from "./types";
import type { MergePortalTopicMeta } from "../../src/shared/types";

type RouteBinding = {
  routeKey: string;
  legacyRouteKey: string;
  topic: TopicGroup;
  contributor: TopicContributor;
};

export type PairPreviewResponse = {
  route_key: string;
  topic_meta: MergePortalTopicMeta;
};

export type MergeRequestInput = {
  idempotency_key: string;
  push_route_key: string;
  source_type: "idea" | "badcase" | "goodcase" | "verification" | "gap" | "weekly_report" | "note";
  target_local_signal_id: string;
  title: string;
  summary?: string;
  body?: string;
  provenance?: Record<string, unknown>;
  redaction_state?: string;
};

export type MergeRequestResponse = {
  merge_request_id: string;
  push: Push;
  route: {
    push_route_key: string;
    topic_group_key: string;
    contributor_key: string;
    member_key: string;
  };
};

export type FeedbackPullResponse = {
  next_cursor: string;
  feedbacks: Array<{
    feedback_id: string;
    target_push_id: string;
    target_topic_group_key: string;
    author_contributor_key: string;
    author_display_name: string;
    body: string;
    kind: Feedback["kind"];
    created_at: string;
  }>;
};

export function previewPairRoute(routeKey: string): PairPreviewResponse {
  const requestId = createPortalRequestId("route_preview");
  try {
    const binding = resolveRouteBinding(routeKey, { requestId });
    recordPortalEvent({
      action: "route.preview",
      category: "api",
      level: "info",
      requestId,
      result: "success",
      routeKey: binding.routeKey,
      sourceSystem: "merge_portal",
      topicKey: binding.topic.key
    });
    return {
      route_key: binding.routeKey,
      topic_meta: buildTopicMeta(binding)
    };
  } catch (error) {
    recordApiFailure("route.preview", requestId, routeKey, error);
    throw error;
  }
}

export function createMergeRequest(input: MergeRequestInput): MergeRequestResponse {
  const requestId = createPortalRequestId("merge_push");
  try {
    const binding = resolveRouteBinding(input.push_route_key, { requestId });
    const lane = input.source_type === "weekly_report" ? "report" : "signal";
    const now = new Date().toISOString();
    const existing = pushes.find((item) => item.id === input.idempotency_key || item.id === `push-${input.idempotency_key}`);
    if (existing) {
      recordPortalEvent({
        action: "merge_request.create",
        category: "api",
        idempotencyKey: input.idempotency_key,
        level: "info",
        objectId: existing.id,
        objectType: "push",
        requestId,
        result: "noop",
        routeKey: binding.routeKey,
        sourceSystem: "spa",
        topicKey: binding.topic.key,
        metadata: {
          reason: "idempotency_key_already_seen",
          sourceType: input.source_type,
          targetLocalSignalId: input.target_local_signal_id
        }
      });
      return { merge_request_id: existing.id, push: existing, route: routeResponse(binding) };
    }

    const markdown = input.body || input.summary || "";
    const artifact: ContributionArtifact = {
      markdown,
      html: markdown ? `<article>${escapeHtml(markdown).replace(/\n/g, "<br />")}</article>` : undefined,
      structuredSource: {
        provenance: input.provenance ?? {},
        redactionState: input.redaction_state ?? null,
        targetLocalSignalId: input.target_local_signal_id
      }
    };
    const push: Push = {
      id: `push-${input.idempotency_key}`,
      topicKey: binding.topic.key,
      sourceKind: binding.contributor.role === "subtopic" ? "subtopic" : binding.contributor.role === "pic" ? "pic" : "member",
      sourceContributorKey: binding.contributor.key,
      sourceMemberKey: binding.contributor.key,
      sourceDisplayName: binding.contributor.name,
      routeKey: binding.routeKey,
      lane,
      signalKindKey: lane === "signal" ? sourceTypeToSignalKindKey(input.source_type) : undefined,
      signalKind: lane === "signal" ? sourceTypeToSignalKind(input.source_type) : undefined,
      title: input.title,
      body: markdown,
      currentArtifact: artifact,
      revisions: [],
      usageLinks: [],
      provenanceChain: [],
      createdAt: now,
      updatedAt: now,
      status: "proposal",
      detailHtml: artifact.html,
      detailMarkdown: artifact.markdown
    };
    push.revisions = [
      createContributionRevision({
        contribution: push,
        editorContributorKey: binding.contributor.key,
        sourceSystem: "spa",
        changeMode: "repush",
        artifact,
        summary: `Pushed ${input.source_type} from SPA`,
        now
      })
    ];
    pushes.unshift(push);
    recordPortalEvent({
      action: "merge_request.create",
      category: "api",
      idempotencyKey: input.idempotency_key,
      level: "info",
      objectId: push.id,
      objectType: "push",
      requestId,
      result: "success",
      routeKey: binding.routeKey,
      sourceSystem: "spa",
      topicKey: binding.topic.key,
      metadata: {
        bodyLength: push.body.length,
        lane,
        redactionState: input.redaction_state,
        sourceKind: push.sourceKind,
        sourceType: input.source_type,
        targetLocalSignalId: input.target_local_signal_id,
        titleLength: push.title.length
      }
    });
    return { merge_request_id: push.id, push, route: routeResponse(binding) };
  } catch (error) {
    recordApiFailure("merge_request.create", requestId, input.push_route_key, error, {
      idempotencyKey: input.idempotency_key,
      sourceType: input.source_type,
      targetLocalSignalId: input.target_local_signal_id
    });
    throw error;
  }
}

export function createContributionRevisionFromPortal(input: {
  contributionId: string;
  editorContributorKey: string;
  changeMode: "direct_edit" | "agent_rewrite";
  artifact: ContributionArtifact;
  summary: string;
}): Push {
  const index = pushes.findIndex((push) => push.id === input.contributionId);
  if (index < 0) throw new PortalApiError("Contribution not found.", "not_found");
  const existing = pushes[index];
  if (existing.sourceContributorKey !== input.editorContributorKey) {
    throw new PortalApiError("Only the source contributor can revise this contribution.", "forbidden", { status: 403 });
  }
  const now = new Date().toISOString();
  const revision = createContributionRevision({
    contribution: existing,
    editorContributorKey: input.editorContributorKey,
    sourceSystem: "merge_portal",
    changeMode: input.changeMode,
    artifact: input.artifact,
    summary: input.summary,
    now
  });
  const updated: Push = {
    ...existing,
    currentArtifact: input.artifact,
    revisions: [...existing.revisions, revision],
    updatedAt: now,
    body: input.artifact.markdown ?? existing.body,
    detailHtml: input.artifact.html ?? existing.detailHtml,
    detailMarkdown: input.artifact.markdown ?? existing.detailMarkdown
  };
  pushes[index] = updated;
  recordPortalEvent({
    action: "contribution.revision.create",
    category: "api",
    level: "info",
    objectId: updated.id,
    objectType: "topic_contribution",
    result: "success",
    sourceSystem: "merge_portal",
    topicKey: updated.topicKey,
    metadata: { changeMode: input.changeMode, revisionId: revision.id }
  });
  return updated;
}

export function createContributionFeedback(input: {
  contributionId: string;
  authorContributorKey: string;
  authorDisplayName: string;
  kind: Feedback["kind"];
  body: string;
  targetRevisionId?: string;
}): Feedback {
  const contribution = pushes.find((push) => push.id === input.contributionId);
  if (!contribution) throw new PortalApiError("Contribution not found.", "not_found");
  const feedback = {
    ...createTopicFeedback({
      targetContributionId: contribution.id,
      targetTopicKey: contribution.topicKey,
      targetRevisionId: input.targetRevisionId,
      authorContributorKey: input.authorContributorKey,
      authorDisplayName: input.authorDisplayName,
      type: input.kind,
      body: input.body
    }),
    propagatesToUpstream: contribution.sourceKind === "subtopic"
  };
  feedbacks.unshift(feedback);
  recordPortalEvent({
    action: "feedback.create",
    category: "feedback",
    level: "info",
    objectId: feedback.id,
    objectType: "feedback",
    result: "success",
    sourceSystem: "merge_portal",
    topicKey: contribution.topicKey,
    metadata: { kind: input.kind, targetContributionId: contribution.id }
  });
  return feedback;
}

export function createTopicUsageLink(input: {
  contributionId: string;
  targetArtifactId: string;
  usageType: UsageLink["usageType"];
  createdByContributorKey: string;
}): Push {
  const index = pushes.findIndex((push) => push.id === input.contributionId);
  if (index < 0) throw new PortalApiError("Contribution not found.", "not_found");
  const existing = pushes[index];
  const sourceRevisionId = existing.revisions[existing.revisions.length - 1]?.id ?? `${existing.id}-initial`;
  const usageLink = createUsageLink({
    sourceContributionId: existing.id,
    sourceRevisionId,
    targetArtifactId: input.targetArtifactId,
    usageType: input.usageType,
    createdByContributorKey: input.createdByContributorKey
  });
  const updated = { ...existing, usageLinks: [...existing.usageLinks, usageLink], updatedAt: usageLink.createdAt };
  pushes[index] = updated;
  createContributionFeedback({
    contributionId: existing.id,
    authorContributorKey: input.createdByContributorKey,
    authorDisplayName: input.createdByContributorKey,
    kind: input.usageType === "parent_topic_push" ? "merged_up_notice" : "merged_into_draft",
    body: input.usageType === "parent_topic_push" ? "Merged upward to parent Topic." : "Merged into Topic report draft.",
    targetRevisionId: sourceRevisionId
  });
  return updated;
}

export function pullFeedbacks(pushRouteKey: string, sinceCursor?: string): FeedbackPullResponse {
  const requestId = createPortalRequestId("feedback_pull");
  try {
    const binding = resolveRouteBinding(pushRouteKey, { requestId });
    const cursorIndex = Number.parseInt((sinceCursor ?? "").replace(/^cursor_/, ""), 10);
    const minIndex = Number.isFinite(cursorIndex) ? cursorIndex : 0;
    const scopedPushIds = new Set(pushes.filter((push) => push.routeKey === binding.routeKey).map((push) => push.id));
    const scopedFeedbacks = feedbacks.filter((feedback) => scopedPushIds.has(feedback.targetPushId));
    const nextFeedbacks = scopedFeedbacks.slice(minIndex);
    const response = {
      next_cursor: `cursor_${scopedFeedbacks.length}`,
      feedbacks: nextFeedbacks.map((feedback) => ({
        feedback_id: feedback.id,
        target_push_id: feedback.targetPushId,
        target_topic_group_key: feedback.targetTopicKey,
        author_contributor_key: feedback.authorMemberKey,
        author_display_name: feedback.authorDisplayName,
        body: feedback.body,
        kind: feedback.kind,
        created_at: feedback.createdAt
      }))
    };
    recordPortalEvent({
      action: "feedback.pull",
      category: "feedback",
      level: "info",
      requestId,
      result: "success",
      routeKey: binding.routeKey,
      sourceSystem: "spa",
      topicKey: binding.topic.key,
      metadata: {
        deliveredCount: response.feedbacks.length,
        nextCursor: response.next_cursor,
        sinceCursor: sinceCursor ?? null,
        totalScopedFeedbacks: scopedFeedbacks.length
      }
    });
    return response;
  } catch (error) {
    recordApiFailure("feedback.pull", requestId, pushRouteKey, error, { sinceCursor: sinceCursor ?? null });
    throw error;
  }
}

export function resolveRouteBinding(routeKey: string, options: { requestId?: string } = {}): RouteBinding {
  const normalized = routeKey.trim();
  if (!normalized) throwRouteError("Route key is required.", "route_key_required", normalized, options.requestId);

  const binding = listRouteBindings().find((item) => item.routeKey === normalized || item.legacyRouteKey === normalized);
  if (!binding) {
    if (isMergePortalRouteKey(normalized)) {
      throwRouteError("Route key is not assigned to an active Merge Portal member.", "unassigned_route_key", normalized, options.requestId);
    }
    throwRouteError("Route key must be a Merge Portal route, for example merge-t-growth-checkout-mina.", "invalid_route_key", normalized, options.requestId);
  }
  if (!binding.contributor.active) {
    throwRouteError("Route key belongs to an inactive Merge Portal member.", "inactive_contributor", normalized, options.requestId, {
      contributorKey: binding.contributor.key,
      topicKey: binding.topic.key
    });
  }
  recordPortalEvent({
    action: "route.resolve",
    category: "route",
    level: "debug",
    objectId: binding.contributor.key,
    objectType: "topic_contributor",
    requestId: options.requestId,
    result: "success",
    routeKey: binding.routeKey,
    topicKey: binding.topic.key,
    metadata: {
      contributorRole: binding.contributor.role,
      legacyRouteKeyMatched: binding.legacyRouteKey === normalized
    }
  });
  return binding;
}

function listRouteBindings(): RouteBinding[] {
  return topicGroups.flatMap((topic) =>
    topic.contributors.map((contributor) => ({
      routeKey: createMergePortalRouteKey(topic.key, contributor.key),
      legacyRouteKey: `${topic.key}/${contributor.key}`,
      topic,
      contributor
    }))
  );
}

function buildTopicMeta(binding: RouteBinding): MergePortalTopicMeta {
  return {
    route_key: binding.routeKey,
    topic_group_key: binding.topic.key,
    member_key: binding.contributor.key,
    contributor_key: binding.contributor.key,
    topic_id: binding.topic.id,
    topic_name: binding.topic.name,
    level: binding.topic.level,
    parent_key: binding.topic.parentKey,
    merge_target_key: binding.topic.mergeTargetKey,
    pic: binding.topic.pic,
    member_name: binding.contributor.name,
    contributor_name: binding.contributor.name,
    member_role: binding.contributor.role,
    contributor_role: binding.contributor.role,
    member_active: binding.contributor.active,
    contributor_active: binding.contributor.active,
    member_count: binding.topic.memberCount,
    contributor_count: binding.topic.memberCount,
    cadence: binding.topic.cadence,
    description: binding.topic.description,
    report_template_binding: resolveContributorReportTemplateBinding(binding.topic, binding.contributor),
    source: "portal_api"
  };
}

function routeResponse(binding: RouteBinding): MergeRequestResponse["route"] {
  return {
    push_route_key: binding.routeKey,
    topic_group_key: binding.topic.key,
    contributor_key: binding.contributor.key,
    member_key: binding.contributor.key
  };
}

function sourceTypeToSignalKind(sourceType: MergeRequestInput["source_type"]): SignalKind {
  if (sourceType === "badcase") return "badcase";
  if (sourceType === "idea") return "idea";
  if (sourceType === "gap") return "gap";
  return "note";
}

function sourceTypeToSignalKindKey(sourceType: MergeRequestInput["source_type"]): string | undefined {
  if (sourceType === "weekly_report") return undefined;
  if (sourceType === "verification") return "goodcase";
  return sourceType;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function throwRouteError(
  message: string,
  code: PortalErrorCode,
  routeKey: string,
  requestId?: string,
  metadata?: Record<string, unknown>
): never {
  recordPortalEvent({
    action: "route.resolve",
    category: "route",
    errorCode: code,
    level: "warn",
    message,
    requestId,
    result: "failure",
    routeKey,
    metadata
  });
  throw new PortalApiError(message, code, { requestId });
}

function recordApiFailure(
  action: string,
  requestId: string,
  routeKey: string,
  error: unknown,
  metadata?: Record<string, unknown>
) {
  recordPortalEvent({
    action,
    category: "api",
    errorCode: error instanceof PortalApiError ? error.code : "unknown_error",
    level: "error",
    message: error instanceof Error ? error.message : "Unknown Merge Portal API error",
    requestId,
    result: "failure",
    routeKey,
    sourceSystem: "merge_portal",
    metadata
  });
}
