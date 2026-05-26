import { createHash } from "node:crypto";
import type {
  InboundAttachment,
  Lead,
  LeadCompileTargetType,
  QQBotEventIntakeResult,
  QQBotIntegrationStatus,
  QQBotIntegrationTestResult,
  QQBotRelaySyncResult
} from "../shared/types";
import { MemoryStore } from "./db";
import { coreLogger, timedFields } from "./diagnostics";

const CONNECTOR_VERSION = "qq-bot-v1";
const QQ_BOT_API_BASE = "https://bots.qq.com";

interface QQBotAccessTokenResponse {
  access_token?: string;
  accessToken?: string;
  expires_in?: number;
  expiresIn?: number;
  code?: number;
  message?: string;
  msg?: string;
  data?: {
    access_token?: string;
    accessToken?: string;
    expires_in?: number;
    expiresIn?: number;
  };
}

class QQBotApiError extends Error {
  constructor(
    message: string,
    readonly errorCode?: number
  ) {
    super(message);
  }
}

interface QQBotConnectorOptions {
  processLead?: (lead: Lead) => Promise<Lead>;
  runRelaySyncJob?: () => Promise<QQBotRelaySyncResult>;
}

interface NormalizedQQBotMessage {
  eventId: string;
  eventType: string;
  messageId?: string;
  conversationId: string;
  conversationType: string;
  guildId?: string;
  channelId?: string;
  groupId?: string;
  userId?: string;
  sender?: string;
  receivedAt: string;
  text: string;
  attachments: InboundAttachment[];
  raw: Record<string, unknown>;
}

interface QQRelayPollResponse {
  ok?: boolean;
  events?: Array<{
    id: string;
    route_key?: string;
    payload?: Record<string, unknown>;
    event?: Record<string, unknown>;
    raw_event?: Record<string, unknown>;
  }>;
}

export class QQBotConnector {
  private running = false;
  private polling = false;
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly store: MemoryStore,
    private readonly options: QQBotConnectorOptions = {}
  ) {}

  refresh(): void {
    const config = this.store.getQQBotIntegrationInternalConfig();
    if (config.enabled && config.mode === "team_relay" && config.relay_base_url.trim() && config.relay_route_key.trim()) {
      this.start();
    } else {
      this.stop();
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    coreLogger.info("integration.qq-bot", "relay.worker.start", {});
    this.schedule(0);
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    coreLogger.info("integration.qq-bot", "relay.worker.stop", {});
  }

  getStatus(): QQBotIntegrationStatus {
    const config = this.store.getQQBotIntegrationConfig();
    return {
      enabled: config.enabled,
      configured: config.configured,
      running: config.mode === "team_relay" ? this.running : config.enabled && config.configured,
      mode: config.mode,
      sandbox: config.sandbox,
      app_id: config.app_id || undefined,
      relay_base_url: config.relay_base_url || undefined,
      relay_route_key: config.relay_route_key || undefined,
      paired_conversation_count: config.paired_conversations.filter((conversation) => conversation.enabled).length,
      last_token_expires_at: config.last_token_expires_at,
      last_event_at: config.last_event_at,
      last_relay_sync_at: config.last_relay_sync_at,
      last_relay_error: config.last_relay_error,
      last_error: config.last_error
    };
  }

  async testConnection(appIdOverride?: string, appSecretOverride?: string): Promise<QQBotIntegrationTestResult> {
    const config = this.store.getQQBotIntegrationInternalConfig();
    const appId = appIdOverride?.trim() || config.app_id.trim();
    const appSecret = appSecretOverride?.trim() || config.app_secret.trim();
    if (!appId || !appSecret) {
      return { ok: false, configured: false, error: "missing_qq_bot_credentials" };
    }

    try {
      const token = await requestQQBotAccessToken(appId, appSecret);
      const tokenExpiresAt = new Date(Date.now() + token.expiresIn * 1000).toISOString();
      if (!appIdOverride && !appSecretOverride) {
        this.store.updateQQBotRuntimeState({ last_token_expires_at: tokenExpiresAt, last_error: undefined });
      }
      return {
        ok: true,
        configured: true,
        expires_in: token.expiresIn,
        token_expires_at: tokenExpiresAt
      };
    } catch (error) {
      const message = normalizeQQBotError(error);
      this.store.updateQQBotRuntimeState({ last_error: message });
      return { ok: false, configured: true, error: message };
    }
  }

  async syncRelayOnce(): Promise<QQBotRelaySyncResult> {
    if (this.polling) {
      return {
        ok: true,
        events_seen: 0,
        leads_created: 0,
        acked: 0,
        skipped: true,
        warning: "qq_bot_relay_sync_already_running"
      };
    }

    const config = this.store.getQQBotIntegrationInternalConfig();
    const startedAt = Date.now();
    const now = new Date().toISOString();
    if (!config.enabled) {
      return { ok: false, events_seen: 0, leads_created: 0, acked: 0, duration_ms: 0, error: "qq_bot_disabled" };
    }
    if (config.mode !== "team_relay") {
      return { ok: false, events_seen: 0, leads_created: 0, acked: 0, duration_ms: 0, error: "qq_bot_not_in_team_relay_mode" };
    }
    if (!config.relay_base_url.trim() || !config.relay_route_key.trim()) {
      return { ok: false, events_seen: 0, leads_created: 0, acked: 0, duration_ms: 0, error: "qq_bot_relay_not_configured" };
    }

    try {
      this.polling = true;
      const events = await pollQQRelay(config);
      let leadsCreated = 0;
      let acked = 0;
      for (const event of events) {
        const payload = event.payload ?? event.event ?? event.raw_event;
        if (!payload) continue;
        const result = await this.ingestEvent(payload, { trustedRelay: true });
        if (result.lead) leadsCreated += 1;
        await ackQQRelayEvent(config, event.id);
        acked += 1;
      }
      const durationMs = Date.now() - startedAt;
      this.store.updateQQBotRuntimeState({
        last_relay_sync_at: now,
        last_relay_error: undefined,
        last_error: undefined
      });
      const syncResult = {
        ok: true,
        events_seen: events.length,
        leads_created: leadsCreated,
        acked,
        duration_ms: durationMs
      };
      coreLogger.info("integration.qq-bot", "relay.sync.complete", syncResult);
      return syncResult;
    } catch (error) {
      const message = error instanceof Error ? error.message : "qq_bot_relay_sync_failed";
      this.store.updateQQBotRuntimeState({
        last_relay_sync_at: now,
        last_relay_error: message,
        last_error: message
      });
      coreLogger.error("integration.qq-bot", "relay.sync.failed", timedFields(startedAt, { error_message: message }), error);
      return {
        ok: false,
        events_seen: 0,
        leads_created: 0,
        acked: 0,
        duration_ms: Date.now() - startedAt,
        error: message
      };
    } finally {
      this.polling = false;
    }
  }

  async ingestEvent(rawEvent: Record<string, unknown>, options: { trustedRelay?: boolean } = {}): Promise<QQBotEventIntakeResult> {
    const startedAt = Date.now();
    const config = this.store.getQQBotIntegrationInternalConfig();
    if (!config.enabled) {
      return { ok: false, error: "qq_bot_disabled" };
    }

    const normalized = normalizeQQBotMessage(rawEvent);
    if (!normalized) {
      this.store.updateQQBotRuntimeState({ last_event_at: new Date().toISOString(), last_error: undefined });
      return { ok: true, route_outcome: "ignored" };
    }

    if (this.store.hasProcessedQQBotEvent(normalized.eventId, normalized.conversationId, normalized.messageId)) {
      return {
        ok: true,
        event_type: normalized.eventType,
        message_id: normalized.messageId,
        conversation_id: normalized.conversationId,
        route_outcome: "ignored"
      };
    }

    const parsed = parseQQBotCommand(normalized.text);
    const requestedTargetType = qqBotCommandTargetType(parsed.command);
    const commandCapturesLead = Boolean(requestedTargetType);
    const inbound = this.store.createInboundMessage({
      received_at: normalized.receivedAt,
      source_type: "qq-bot",
      source_id: normalized.eventId,
      sender: normalized.sender,
      route_mode: commandCapturesLead || !parsed.command ? "capture" : "command_only",
      body: commandCapturesLead ? parsed.commandText : parsed.text,
      attachments: normalized.attachments,
      raw_payload: buildQQBotLeadMeta(normalized, parsed, requestedTargetType),
      dedupe_key: `qq-bot:${normalized.eventType}:${normalized.conversationId}:${normalized.messageId ?? normalized.eventId}`
    });

    if (parsed.command === "start" || parsed.command === "pair") {
      const paired = this.handlePairCommand(normalized, parsed.commandText);
      this.store.updateInboundRouteState(inbound.id, {
        status: paired ? "routed" : "failed",
        route_outcome: paired ? "command_handled" : "failed",
        error: paired ? undefined : "qq bot pairing code is missing or expired"
      });
      this.recordProcessed(normalized);
      this.store.updateQQBotRuntimeState({ last_event_at: new Date().toISOString(), last_error: paired ? undefined : "qq_pairing_failed" });
      return {
        ok: paired,
        event_type: normalized.eventType,
        message_id: normalized.messageId,
        conversation_id: normalized.conversationId,
        route_outcome: paired ? "command_handled" : "failed",
        paired,
        error: paired ? undefined : "qq_pairing_failed"
      };
    }

    const isAllowed = options.trustedRelay || !config.require_pairing || this.store.isQQBotConversationAllowed(normalized.conversationId);
    if (!isAllowed) {
      this.store.updateInboundRouteState(inbound.id, {
        status: "ignored",
        route_outcome: "ignored",
        error: "qq bot conversation is not paired"
      });
      this.recordProcessed(normalized);
      this.store.updateQQBotRuntimeState({ last_event_at: new Date().toISOString(), last_error: undefined });
      return {
        ok: true,
        event_type: normalized.eventType,
        message_id: normalized.messageId,
        conversation_id: normalized.conversationId,
        route_outcome: "ignored",
        error: "qq_bot_conversation_not_paired"
      };
    }

    if (parsed.command === "help" || parsed.command === "status") {
      this.store.updateInboundRouteState(inbound.id, {
        status: "routed",
        route_outcome: "command_handled"
      });
      this.recordProcessed(normalized);
      this.store.updateQQBotRuntimeState({ last_event_at: new Date().toISOString(), last_error: undefined });
      return {
        ok: true,
        event_type: normalized.eventType,
        message_id: normalized.messageId,
        conversation_id: normalized.conversationId,
        route_outcome: "command_handled"
      };
    }

    if (parsed.command && !requestedTargetType) {
      this.store.updateInboundRouteState(inbound.id, {
        status: "routed",
        route_outcome: "command_handled"
      });
      this.recordProcessed(normalized);
      this.store.updateQQBotRuntimeState({ last_event_at: new Date().toISOString(), last_error: undefined });
      return {
        ok: true,
        event_type: normalized.eventType,
        message_id: normalized.messageId,
        conversation_id: normalized.conversationId,
        route_outcome: "command_handled"
      };
    }

    if (parsed.command && !parsed.commandText.trim() && normalized.attachments.length === 0) {
      this.store.updateInboundRouteState(inbound.id, {
        status: "failed",
        route_outcome: "failed",
        error: "empty qq bot lead command"
      });
      this.recordProcessed(normalized);
      this.store.updateQQBotRuntimeState({ last_event_at: new Date().toISOString(), last_error: "empty_qq_bot_lead_command" });
      return {
        ok: false,
        event_type: normalized.eventType,
        message_id: normalized.messageId,
        conversation_id: normalized.conversationId,
        route_outcome: "failed",
        error: "empty_qq_bot_lead_command"
      };
    }

    const routed = this.store.routeInboundMessage(inbound.id, { route_mode: "capture" });
    let lead = routed.lead;
    if (lead && this.options.processLead) {
      lead = await this.options.processLead(lead);
    }
    this.recordProcessed(normalized, lead?.id);
    this.store.updateQQBotRuntimeState({ last_event_at: new Date().toISOString(), last_error: undefined });
    coreLogger.info(
      "integration.qq-bot",
      "event.ingested",
      timedFields(startedAt, {
        event_type: normalized.eventType,
        conversation_type: normalized.conversationType,
        route_outcome: routed.inbound.route_outcome,
        lead_created: Boolean(lead)
      })
    );
    return {
      ok: Boolean(lead),
      event_type: normalized.eventType,
      message_id: normalized.messageId,
      conversation_id: normalized.conversationId,
      route_outcome: routed.inbound.route_outcome,
      lead,
      error: lead ? undefined : "qq_bot_route_failed"
    };
  }

  private handlePairCommand(message: NormalizedQQBotMessage, commandText: string): boolean {
    const code = commandText.trim();
    if (!code || !this.store.consumeQQBotPairingCode(code)) return false;
    this.store.pairQQBotConversation({
      conversation_id: message.conversationId,
      conversation_type: message.conversationType,
      guild_id: message.guildId,
      channel_id: message.channelId,
      group_id: message.groupId,
      user_id: message.userId,
      display_name: message.sender
    });
    return true;
  }

  private recordProcessed(message: NormalizedQQBotMessage, leadId?: string): void {
    this.store.recordQQBotProcessedEvent({
      event_id: message.eventId,
      conversation_id: message.conversationId,
      message_id: message.messageId,
      lead_id: leadId
    });
  }

  private schedule(delayMs: number): void {
    if (!this.running) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.loop();
    }, Math.max(delayMs, 0));
  }

  private async loop(): Promise<void> {
    if (!this.running) return;
    try {
      await (this.options.runRelaySyncJob?.() ?? this.syncRelayOnce());
    } catch (error) {
      const message = error instanceof Error ? error.message : "qq_bot_relay_loop_failed";
      this.store.updateQQBotRuntimeState({ last_relay_error: message, last_error: message });
    } finally {
      const config = this.store.getQQBotIntegrationInternalConfig();
      if (this.running && config.enabled && config.mode === "team_relay") {
        this.schedule(config.relay_poll_interval_ms);
      }
    }
  }
}

async function requestQQBotAccessToken(appId: string, appSecret: string): Promise<{ accessToken: string; expiresIn: number }> {
  const response = await fetch(`${QQ_BOT_API_BASE}/app/getAppAccessToken`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      appId,
      clientSecret: appSecret
    })
  });
  const payload = (await response.json()) as QQBotAccessTokenResponse;
  const token = payload.access_token ?? payload.accessToken ?? payload.data?.access_token ?? payload.data?.accessToken;
  const expiresIn = payload.expires_in ?? payload.expiresIn ?? payload.data?.expires_in ?? payload.data?.expiresIn;
  const errorCode = typeof payload.code === "number" ? payload.code : undefined;
  if (!response.ok || errorCode || !token || !expiresIn) {
    throw new QQBotApiError(payload.message || payload.msg || `QQ Bot token request failed (${response.status})`, errorCode ?? response.status);
  }
  return {
    accessToken: token,
    expiresIn: expiresIn
  };
}

async function pollQQRelay(config: ReturnType<MemoryStore["getQQBotIntegrationInternalConfig"]>): Promise<NonNullable<QQRelayPollResponse["events"]>> {
  const response = await fetch(`${trimTrailingSlash(config.relay_base_url)}/api/qq-relay/events/poll`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      route_key: config.relay_route_key,
      pull_secret: config.relay_pull_secret || undefined,
      limit: 50
    })
  });
  const payload = (await response.json()) as QQRelayPollResponse & { error?: string };
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.error || `qq_bot_relay_poll_failed:${response.status}`);
  }
  return payload.events ?? [];
}

async function ackQQRelayEvent(config: ReturnType<MemoryStore["getQQBotIntegrationInternalConfig"]>, eventId: string): Promise<void> {
  const response = await fetch(`${trimTrailingSlash(config.relay_base_url)}/api/qq-relay/events/${encodeURIComponent(eventId)}/ack`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      route_key: config.relay_route_key,
      pull_secret: config.relay_pull_secret || undefined
    })
  });
  if (!response.ok) {
    let error = `qq_bot_relay_ack_failed:${response.status}`;
    try {
      const payload = (await response.json()) as { error?: string };
      error = payload.error || error;
    } catch {
      // Preserve the HTTP status fallback.
    }
    throw new Error(error);
  }
}

function normalizeQQBotMessage(raw: Record<string, unknown>): NormalizedQQBotMessage | undefined {
  const eventType = readString(raw.t) || readString(raw.event_type) || readString(raw.type) || "MESSAGE_CREATE";
  const data = readObject(raw.d) ?? readObject(raw.event) ?? readObject(raw.message) ?? raw;
  const text = stripBotMention(readString(data.content) || readString(data.text) || readString(data.message) || "");
  const messageId = readString(data.id) || readString(data.msg_id) || readString(data.message_id) || readString(raw.id);
  const author = readObject(data.author) ?? readObject(data.sender) ?? readObject(data.member);
  const userId =
    readString(author?.id) ||
    readString(author?.user_id) ||
    readString(author?.user_openid) ||
    readString(data.user_id) ||
    readString(data.openid) ||
    readString(data.user_openid);
  const guildId = readString(data.guild_id);
  const channelId = readString(data.channel_id);
  const groupId = readString(data.group_id) || readString(data.group_openid);
  const c2cId = readString(data.c2c_openid) || readString(data.openid);
  const conversationType = groupId ? "group" : channelId || guildId ? "guild" : c2cId || userId ? "c2c" : "unknown";
  const conversationId =
    groupId ? `group:${groupId}` : channelId ? `guild:${guildId || "unknown"}:channel:${channelId}` : c2cId ? `c2c:${c2cId}` : userId ? `user:${userId}` : "";
  if (!conversationId) return undefined;

  const eventId =
    readString(raw.event_id) ||
    readString(raw.id) ||
    readString(raw.s) ||
    readString(data.event_id) ||
    [eventType, conversationId, messageId || hashObject(raw)].join(":");

  return {
    eventId,
    eventType,
    messageId,
    conversationId,
    conversationType,
    guildId,
    channelId,
    groupId,
    userId,
    sender: displayName(author, data, conversationId),
    receivedAt: normalizeQQBotTimestamp(readString(data.timestamp) || readString(data.create_time) || readString(raw.create_time)),
    text,
    attachments: normalizeQQBotAttachments(data),
    raw
  };
}

function parseQQBotCommand(text: string): { text: string; command?: string; commandText: string } {
  const normalized = text.trim();
  const commandMatch = normalized.match(/^\/([a-zA-Z0-9_]+)(?:\s+([\s\S]*))?$/);
  return {
    text: normalized,
    command: commandMatch?.[1]?.toLocaleLowerCase(),
    commandText: commandMatch?.[2]?.trim() ?? ""
  };
}

function qqBotCommandTargetType(command: string | undefined): LeadCompileTargetType | undefined {
  if (!command) return undefined;
  const normalized = command.toLocaleLowerCase();
  if (normalized === "lead") return "lead";
  if (normalized === "idea") return "idea";
  if (normalized === "badcase" || normalized === "bad_case") return "badcase";
  if (normalized === "goodcase" || normalized === "good_case") return "goodcase";
  if (normalized === "followup" || normalized === "follow_up" || normalized === "todo") return "follow_up";
  if (
    normalized === "insight" ||
    normalized === "insights" ||
    normalized === "finding" ||
    normalized === "findings" ||
    normalized === "keyfinding" ||
    normalized === "key_finding" ||
    normalized === "verification" ||
    normalized === "verify" ||
    normalized === "test"
  )
    return "verification";
  return undefined;
}

function buildQQBotLeadMeta(
  message: NormalizedQQBotMessage,
  parsed: ReturnType<typeof parseQQBotCommand>,
  requestedTargetType?: LeadCompileTargetType
): Record<string, unknown> {
  return {
    connector: CONNECTOR_VERSION,
    ...(requestedTargetType ? { requested_target_type: requestedTargetType } : {}),
    qq_bot: {
      event_id: message.eventId,
      event_type: message.eventType,
      message_id: message.messageId,
      conversation_id: message.conversationId,
      conversation_type: message.conversationType,
      guild_id: message.guildId,
      channel_id: message.channelId,
      group_id: message.groupId,
      user_id: message.userId,
      sender_display_name: message.sender,
      command: parsed.command,
      requested_target_type: requestedTargetType
    }
  };
}

function normalizeQQBotAttachments(data: Record<string, unknown>): InboundAttachment[] {
  const attachments = Array.isArray(data.attachments) ? data.attachments : [];
  return attachments.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const attachment = item as Record<string, unknown>;
    return [
      {
        kind: readString(attachment.content_type) || readString(attachment.type) || "attachment",
        filename: readString(attachment.filename),
        url: readString(attachment.url),
        meta: attachment
      }
    ];
  });
}

function displayName(author: Record<string, unknown> | undefined, data: Record<string, unknown>, fallback: string): string {
  const name =
    readString(author?.username) ||
    readString(author?.name) ||
    readString(author?.nick) ||
    readString(author?.nickname) ||
    readString(data.sender_name) ||
    readString(data.sender);
  return name || fallback;
}

function stripBotMention(text: string): string {
  return text.replace(/<@!?\d+>/g, "").trim();
}

function normalizeQQBotTimestamp(value: string | undefined): string {
  if (!value) return new Date().toISOString();
  const asNumber = Number(value);
  if (Number.isFinite(asNumber)) {
    return new Date(asNumber > 10_000_000_000 ? asNumber : asNumber * 1000).toISOString();
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
}

function readString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function readObject(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function hashObject(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);
}

function trimTrailingSlash(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function normalizeQQBotError(error: unknown): string {
  if (error instanceof QQBotApiError) {
    return error.errorCode ? `qq_bot_api_${error.errorCode}` : error.message;
  }
  if (error instanceof Error) return error.message;
  return "qq_bot_unknown_error";
}
