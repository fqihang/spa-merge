import { createHash } from "node:crypto";
import type {
  CaptureEventInput,
  InboundAttachment,
  InboundRouteMode,
  Lead,
  SeaTalkLaterIntegrationConfig,
  SeaTalkMessageIntakeResult,
  SeaTalkSubscription,
  SeaTalkSubscriptionKind
} from "../shared/types";
import type { MemoryStore } from "./db";
import { CaptureIngestionService } from "./services/capture-ingestion-service";

export interface SeaTalkMessageEnvelope {
  workspace_id?: string;
  tenant_id?: string;
  conversation?: {
    id?: string;
    type?: string;
    name?: string;
    url?: string;
    meta?: Record<string, unknown>;
  };
  bot?: {
    id?: string;
    name?: string;
    username?: string;
    meta?: Record<string, unknown>;
  };
  sender?: {
    id?: string;
    name?: string;
    display_name?: string;
    username?: string;
    email?: string;
    meta?: Record<string, unknown>;
  };
  message?: {
    id?: string;
    timestamp?: string;
    text?: string;
    url?: string;
    type?: string;
    thread_id?: string;
    pinned?: boolean;
    mentions?: string[];
    meta?: Record<string, unknown>;
  };
  source_id?: string;
  sender_name?: string;
  received_at?: string;
  body?: string;
  attachments?: InboundAttachment[];
  route_mode?: InboundRouteMode;
  project?: string | null;
  topics?: string[];
  dedupe_key?: string;
  raw_payload?: Record<string, unknown>;
  secret?: string;
}

export class SeaTalkConnector {
  constructor(
    private readonly store: MemoryStore,
    private readonly capture = new CaptureIngestionService(store)
  ) {}

  async ingestGroupMessage(input: SeaTalkMessageEnvelope, providedSecret?: string): Promise<SeaTalkMessageIntakeResult> {
    const subscription = this.findSubscription("group", input);
    if (!subscription) {
      return { ok: false, error: "seatalk_subscription_not_found", skipped: true };
    }

    const secret = providedSecret?.trim() || input.secret?.trim();
    if (subscription.secret && subscription.secret !== secret) {
      this.store.recordSeaTalkSubscriptionEvent(subscription.id, { last_error: "seatalk_subscription_secret_mismatch" });
      return { ok: false, subscription, error: "seatalk_subscription_secret_mismatch", skipped: true };
    }

    const updated = this.store.recordSeaTalkSubscriptionEvent(subscription.id, {
      last_event_at: input.received_at ?? input.message?.timestamp ?? new Date().toISOString(),
      last_error: undefined
    });
    return {
      ok: true,
      subscription: updated ?? subscription,
      skipped: true,
      error: "seatalk_group_raw_inbox_out_of_scope"
    };
  }

  async ingestBotMessage(input: SeaTalkMessageEnvelope, providedSecret?: string): Promise<SeaTalkMessageIntakeResult> {
    const subscription = this.findSubscription("bot", input);
    if (!subscription) {
      return { ok: false, error: "seatalk_subscription_not_found", skipped: true };
    }

    const secret = providedSecret?.trim() || input.secret?.trim();
    if (subscription.secret && subscription.secret !== secret) {
      this.store.recordSeaTalkSubscriptionEvent(subscription.id, { last_error: "seatalk_subscription_secret_mismatch" });
      return { ok: false, subscription, error: "seatalk_subscription_secret_mismatch", skipped: true };
    }

    const updated = this.store.recordSeaTalkSubscriptionEvent(subscription.id, {
      last_event_at: input.received_at ?? input.message?.timestamp ?? new Date().toISOString(),
      last_error: undefined
    });
    return {
      ok: true,
      subscription: updated ?? subscription,
      skipped: true,
      error: "seatalk_bot_inbox_out_of_scope"
    };
  }

  async ingestSelfChatMessage(input: SeaTalkMessageEnvelope): Promise<SeaTalkMessageIntakeResult> {
    const config = this.store.getSeaTalkLaterIntegrationInternalConfig();
    const conversationId = normalize(input.conversation?.id);
    if (!config.self_chat_enabled || !config.self_chat_conversation_id || conversationId !== config.self_chat_conversation_id) {
      return { ok: true, skipped: true, error: "seatalk_self_chat_not_configured_for_message" };
    }

    const body = normalizeSelfChatBody(input.body ?? input.message?.text ?? "");
    if (!body && !input.attachments?.length) {
      this.store.recordSeaTalkSelfChatEvent({ last_error: "seatalk_message_empty" });
      return { ok: false, error: "seatalk_message_empty", skipped: true };
    }

    const event = buildSelfChatCaptureEvent(config, input, body);
    const routed = await this.capture.ingestEvent(event);
    this.store.recordSeaTalkSelfChatEvent({
      last_event_at: event.received_at ?? new Date().toISOString(),
      last_error: undefined
    });
    return {
      ok: true,
      inbound: routed.inbound,
      lead: routed.lead as Lead | undefined,
      created: routed.created,
      routed: routed.routed,
      route_outcome: routed.inbound.route_outcome
    };
  }

  private async ingestSubscribedMessage(
    kind: SeaTalkSubscriptionKind,
    input: SeaTalkMessageEnvelope,
    providedSecret?: string
  ): Promise<SeaTalkMessageIntakeResult> {
    const subscription = this.findSubscription(kind, input);
    if (!subscription) {
      return { ok: false, error: "seatalk_subscription_not_found", skipped: true };
    }

    const secret = providedSecret?.trim() || input.secret?.trim();
    if (subscription.secret && subscription.secret !== secret) {
      this.store.recordSeaTalkSubscriptionEvent(subscription.id, { last_error: "seatalk_subscription_secret_mismatch" });
      return { ok: false, subscription, error: "seatalk_subscription_secret_mismatch", skipped: true };
    }

    const body = normalizeBody(input.body ?? input.message?.text ?? "");
    if (!body && !input.attachments?.length) {
      this.store.recordSeaTalkSubscriptionEvent(subscription.id, { last_error: "seatalk_message_empty" });
      return { ok: false, subscription, error: "seatalk_message_empty", skipped: true };
    }

    if (!shouldCapture(subscription, input, body)) {
      this.store.recordSeaTalkSubscriptionEvent(subscription.id, { last_event_at: input.received_at ?? input.message?.timestamp ?? new Date().toISOString() });
      return { ok: true, subscription, skipped: true, error: "seatalk_subscription_policy_skipped" };
    }

    const event = buildCaptureEvent(kind, subscription, input, body);
    const routed = await this.capture.ingestEvent(event);
    const updated = this.store.recordSeaTalkSubscriptionEvent(subscription.id, {
      last_event_at: event.received_at ?? new Date().toISOString(),
      last_error: undefined
    });
    return {
      ok: true,
      subscription: updated ?? subscription,
      inbound: routed.inbound,
      lead: routed.lead as Lead | undefined,
      created: routed.created,
      routed: routed.routed,
      route_outcome: routed.inbound.route_outcome
    };
  }

  private findSubscription(kind: SeaTalkSubscriptionKind, input: SeaTalkMessageEnvelope): SeaTalkSubscription | undefined {
    const workspaceId = normalize(input.workspace_id ?? input.tenant_id);
    const conversationId = normalize(input.conversation?.id);
    const botId = normalize(input.bot?.id);
    return this.store.listSeaTalkSubscriptions(kind).find((subscription) => {
      if (!subscription.enabled) return false;
      if (subscription.workspace_id && subscription.workspace_id !== workspaceId) return false;
      if (kind === "group") return Boolean(conversationId && subscription.conversation_id === conversationId);
      if (subscription.bot_id && botId) return subscription.bot_id === botId;
      return Boolean(conversationId && subscription.conversation_id === conversationId);
    });
  }
}

function buildSelfChatCaptureEvent(
  config: SeaTalkLaterIntegrationConfig,
  input: SeaTalkMessageEnvelope,
  body: string
): CaptureEventInput {
  const workspaceId = normalize(input.workspace_id ?? input.tenant_id);
  const conversationId = normalize(input.conversation?.id ?? config.self_chat_conversation_id);
  const messageId = normalize(input.message?.id ?? input.source_id);
  const receivedAt = normalize(input.received_at ?? input.message?.timestamp);
  const sourceId = messageId || conversationId || "self-chat";
  const dedupeKey =
    normalize(input.dedupe_key) ||
    [
      "seatalk",
      "self-chat",
      workspaceId || "workspace",
      conversationId || "conversation",
      messageId || stableMessageFallback(receivedAt, body)
    ].join(":");

  return {
    source_type: "im:seatalk",
    source_id: sourceId,
    input_mode: "pull_scan",
    sender: formatSender(input) ?? config.self_chat_user_email ?? config.self_chat_user_id,
    received_at: receivedAt,
    body,
    attachments: input.attachments ?? [],
    dedupe_key: dedupeKey,
    source_ref: {
      provider: "seatalk",
      workspace_id: workspaceId,
      conversation_id: conversationId,
      conversation_name: input.conversation?.name ?? config.self_chat_conversation_name,
      sender_id: input.sender?.id ?? config.self_chat_user_id,
      sender_name: input.sender_name ?? input.sender?.display_name ?? input.sender?.name ?? input.sender?.username,
      message_id: messageId,
      timestamp: receivedAt,
      url: input.message?.url ?? input.conversation?.url,
      raw_ids: {
        self_chat_user_id: config.self_chat_user_id ?? "",
        self_chat_user_email: config.self_chat_user_email ?? ""
      }
    },
    route: {
      route_mode: input.route_mode ?? "capture",
      project: input.project,
      topics: input.topics
    },
    raw_payload: {
      provider: "seatalk",
      source_kind: "seatalk_self_chat",
      capture_mode: "self_chat",
      workspace_id: workspaceId,
      conversation: input.conversation,
      sender: input.sender,
      message: input.message,
      raw_payload: input.raw_payload ?? {},
      seatalk_connector_version: "seatalk-self-chat-v1"
    }
  };
}

function buildCaptureEvent(
  kind: SeaTalkSubscriptionKind,
  subscription: SeaTalkSubscription,
  input: SeaTalkMessageEnvelope,
  body: string
): CaptureEventInput {
  const workspaceId = normalize(input.workspace_id ?? input.tenant_id);
  const conversationId = normalize(input.conversation?.id ?? subscription.conversation_id);
  const botId = normalize(input.bot?.id ?? subscription.bot_id);
  const messageId = normalize(input.message?.id ?? input.source_id);
  const receivedAt = normalize(input.received_at ?? input.message?.timestamp);
  const sourceId = messageId || conversationId || botId || subscription.id;
  const dedupeKey =
    normalize(input.dedupe_key) ||
    [
      "seatalk",
      kind,
      workspaceId || "workspace",
      conversationId || botId || subscription.id,
      messageId || stableMessageFallback(receivedAt, body)
    ].join(":");
  return {
    source_type: "im:seatalk",
    source_id: sourceId,
    sender: formatSender(input),
    received_at: receivedAt,
    body,
    attachments: input.attachments ?? [],
    dedupe_key: dedupeKey,
    source_ref: {
      provider: "seatalk",
      workspace_id: workspaceId,
      conversation_id: conversationId,
      conversation_name: input.conversation?.name ?? subscription.conversation_name,
      sender_id: input.sender?.id,
      sender_name: input.sender_name ?? input.sender?.display_name ?? input.sender?.name ?? input.sender?.username,
      message_id: messageId,
      timestamp: receivedAt,
      url: input.message?.url ?? input.conversation?.url,
      raw_ids: {
        ...(botId ? { bot_id: botId } : {}),
        ...((input.bot?.name ?? input.bot?.username ?? subscription.bot_name) ? { bot_name: input.bot?.name ?? input.bot?.username ?? subscription.bot_name } : {})
      }
    },
    route: {
      route_mode: input.route_mode ?? subscription.route_mode,
      project: input.project ?? subscription.project,
      topics: mergeLists(subscription.topics, input.topics),
      review_policy: "auto_route"
    },
    raw_payload: {
      provider: "seatalk",
      intake_kind: kind,
      subscription_id: subscription.id,
      subscription_name: subscription.name,
      capture_mode: subscription.capture_mode,
      workspace_id: workspaceId,
      conversation: input.conversation,
      bot: input.bot,
      sender: input.sender,
      message: input.message,
      route_mode: input.route_mode ?? subscription.route_mode,
      raw_payload: input.raw_payload ?? {},
      seatalk_connector_version: "seatalk-subscription-v1"
    }
  };
}

function shouldCapture(subscription: SeaTalkSubscription, input: SeaTalkMessageEnvelope, body: string): boolean {
  if (subscription.capture_mode === "all_messages") return true;
  if (subscription.capture_mode === "pinned") return Boolean(input.message?.pinned);
  if (subscription.capture_mode === "mentions") {
    if (input.message?.mentions?.length) return true;
    return /(^|\s)@/.test(body);
  }
  if (subscription.capture_mode === "keywords") {
    if (subscription.keywords.length === 0) return true;
    const lower = body.toLocaleLowerCase();
    return subscription.keywords.some((keyword) => lower.includes(keyword.toLocaleLowerCase()));
  }
  return true;
}

function formatSender(input: SeaTalkMessageEnvelope): string | undefined {
  const name =
    normalize(input.sender_name) ||
    normalize(input.sender?.display_name) ||
    normalize(input.sender?.name) ||
    normalize(input.sender?.username) ||
    normalize(input.sender?.email) ||
    normalize(input.sender?.id);
  const id = normalize(input.sender?.id);
  if (!name) return undefined;
  return id && id !== name ? `${name} (${id})` : name;
}

function normalizeBody(value: string): string {
  return value.trim().replace(/^\/lead(?:\s+|$)/i, "").trim();
}

function normalizeSelfChatBody(value: string): string {
  return value.trim();
}

function normalize(value?: string): string | undefined {
  const normalized = value?.trim();
  return normalized || undefined;
}

function mergeLists(first: string[] = [], second: string[] = []): string[] {
  const merged = new Set<string>();
  for (const item of [...first, ...second]) {
    const normalized = item.trim();
    if (normalized) merged.add(normalized);
  }
  return [...merged];
}

function stableMessageFallback(receivedAt: string | undefined, body: string): string {
  return createHash("sha256").update(`${receivedAt ?? ""}\n${body}`).digest("hex").slice(0, 20);
}
