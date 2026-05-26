import type { CaptureEventInput, CaptureEventResult, CaptureRouteRequest, Lead } from "../../shared/types";
import type { MemoryStore } from "../db";
import { ArtifactService } from "./artifact-service";

const CAPTURE_PROTOCOL_VERSION = "capture-v1";

export class CaptureIngestionService {
  constructor(
    private readonly store: MemoryStore,
    private readonly artifacts = new ArtifactService(store),
    private readonly options: { onLeadCaptured?: (lead: Lead, result: CaptureEventResult) => void } = {}
  ) {}

  async ingestEvent(input: CaptureEventInput): Promise<CaptureEventResult> {
    const sourceType = input.source_type.trim();
    if (!sourceType) {
      throw new Error("capture source_type is required");
    }

    const route = normalizeCaptureRoute(input.route);
    const existing = input.dedupe_key ? this.store.getInboundMessageByDedupeKey(input.dedupe_key) : undefined;
    const inbound =
      existing ??
      this.store.createInboundMessage({
        received_at: input.received_at,
        source_type: sourceType,
        source_id: input.source_id,
        sender: input.sender,
        route_mode: route.route_mode,
        body: input.body,
        attachments: input.attachments,
        dedupe_key: input.dedupe_key,
        raw_payload: buildCaptureRawPayload(input, route)
      });

    if (route.review_policy === "inbox_first") {
      return { inbound, created: !existing, routed: false };
    }

    return this.routeInboundMessage(inbound.id, route, !existing);
  }

  async routeInboundMessage(id: string, route: CaptureRouteRequest = {}, created = false): Promise<CaptureEventResult> {
    const routed = await this.artifacts.autoProcessInboundRouteIfEnabled(this.store.routeInboundMessage(id, route));
    const result = {
      inbound: routed.inbound,
      lead: routed.lead,
      created,
      routed: true
    };
    if (result.lead) this.options.onLeadCaptured?.(result.lead, result);
    return result;
  }
}

function normalizeCaptureRoute(route: CaptureRouteRequest | undefined): CaptureRouteRequest & { route_mode: NonNullable<CaptureRouteRequest["route_mode"]> } {
  return {
    route_mode: route?.route_mode ?? "capture",
    project: route?.project,
    topics: route?.topics,
    requested_target_type: route?.requested_target_type,
    auto_compile: route?.auto_compile,
    review_policy: route?.review_policy
  };
}

function buildCaptureRawPayload(input: CaptureEventInput, route: CaptureRouteRequest): Record<string, unknown> {
  return {
    ...(input.raw_payload ?? {}),
    capture_protocol_version: CAPTURE_PROTOCOL_VERSION,
    capture_ingested_at: new Date().toISOString(),
    capture_input_mode: input.input_mode ?? "push_api",
    capture_source_ref: input.source_ref,
    capture_route_request: route
  };
}
