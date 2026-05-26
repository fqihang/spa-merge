import type {
  Lead,
  LeadCompileTargetType,
  TelegramBotIdentity,
  TelegramIntegrationStatus,
  TelegramIntegrationTestResult,
  TelegramSyncResult
} from "../shared/types";
import { randomUUID } from "node:crypto";
import { MemoryStore } from "./db";
import { coreLogger, timedFields } from "./diagnostics";
import { storeImageAsset } from "./lead-assets";

const CONNECTOR_VERSION = "telegram-v1";
const TELEGRAM_RUNTIME_LOCK_KEY = "telegram.poller";
const TELEGRAM_RUNTIME_LOCK_MIN_TTL_MS = 60_000;
const TELEGRAM_SCHEDULED_FETCH_TIMEOUT_SEC = 0;
const TELEGRAM_SCHEDULED_UPDATE_LIMIT = 25;

interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramChat {
  id: number;
  type: string;
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

interface TelegramMessage {
  message_id: number;
  date: number;
  chat: TelegramChat;
  from?: TelegramUser;
  text?: string;
  caption?: string;
  photo?: TelegramPhotoSize[];
  document?: unknown;
  voice?: unknown;
  audio?: unknown;
  video?: unknown;
  video_note?: unknown;
  sticker?: unknown;
  location?: unknown;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

interface TelegramWebhookInfo {
  url?: string;
  pending_update_count?: number;
  last_error_message?: string;
}

interface TelegramPhotoSize {
  file_id: string;
  file_unique_id?: string;
  width?: number;
  height?: number;
  file_size?: number;
}

interface TelegramFile {
  file_id: string;
  file_unique_id?: string;
  file_size?: number;
  file_path?: string;
}

class TelegramApiError extends Error {
  constructor(
    message: string,
    readonly errorCode?: number
  ) {
    super(message);
  }
}

interface TelegramIntegrationWorkerOptions {
  processLead?: (lead: Lead) => Promise<Lead>;
  runSyncJob?: (options: TelegramScheduledSyncJobOptions) => Promise<TelegramSyncResult>;
}

interface TelegramSyncOptions {
  clearWebhookOnConflict?: boolean;
  fetchTimeoutSec?: number;
  updateLimit?: number;
}

interface TelegramScheduledSyncJobOptions {
  clearWebhookOnConflict?: boolean;
  fetchTimeoutSec?: number;
  updateLimit?: number;
}

export class TelegramIntegrationWorker {
  private running = false;
  private polling = false;
  private loopPromise: Promise<void> | undefined;
  private abortController: AbortController | undefined;
  private activeSyncPromise: Promise<TelegramSyncResult> | undefined;
  private abortingForManualSync = false;
  private readonly ownerId = `telegram:${process.pid}:${randomUUID()}`;

  constructor(
    private readonly store: MemoryStore,
    private readonly options: TelegramIntegrationWorkerOptions = {}
  ) {}

  refresh(): void {
    const config = this.store.getTelegramIntegrationInternalConfig();
    if (config.enabled && config.bot_token.trim()) {
      this.start();
    } else {
      this.stop();
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    coreLogger.info("integration.telegram", "worker.start", {});
    this.loopPromise = this.loop();
  }

  stop(): void {
    this.running = false;
    this.abortController?.abort();
    this.abortController = undefined;
    this.store.releaseConnectorRuntimeLock(TELEGRAM_RUNTIME_LOCK_KEY, this.ownerId);
    coreLogger.info("integration.telegram", "worker.stop", {});
  }

  getStatus(): TelegramIntegrationStatus {
    const config = this.store.getTelegramIntegrationConfig();
    return {
      enabled: config.enabled,
      configured: config.configured,
      running: this.running,
      polling: this.polling,
      bot_username: config.bot_username,
      paired_chat_count: config.paired_chats.filter((chat) => chat.enabled).length,
      last_update_id: config.last_update_id,
      last_sync_at: config.last_sync_at,
      last_received_at: config.last_received_at,
      last_error: config.last_error,
      webhook_url: config.webhook_url
    };
  }

  async testConnection(tokenOverride?: string): Promise<TelegramIntegrationTestResult> {
    const config = this.store.getTelegramIntegrationInternalConfig();
    const token = tokenOverride?.trim() || config.bot_token.trim();
    if (!token) {
      return { ok: false, configured: false, error: "missing_bot_token" };
    }

    try {
      const [bot, webhook] = await Promise.all([
        telegramRequest<TelegramBotIdentity>(token, "getMe"),
        telegramRequest<TelegramWebhookInfo>(token, "getWebhookInfo")
      ]);
      const webhookUrl = webhook.url?.trim() || undefined;
      if (!tokenOverride || tokenOverride.trim() === config.bot_token.trim()) {
        this.store.setTelegramBotIdentity(bot, webhookUrl);
      }
      return {
        ok: true,
        configured: true,
        bot,
        webhook_url: webhookUrl,
        webhook_conflict: Boolean(webhookUrl)
      };
    } catch (error) {
      const message = normalizeTelegramError(error);
      this.store.updateTelegramSyncState({ last_error: message });
      return { ok: false, configured: true, error: message };
    }
  }

  async clearWebhook(options: { dropPendingUpdates?: boolean } = {}): Promise<{ ok: boolean; webhook_cleared: boolean; error?: string }> {
    const config = this.store.getTelegramIntegrationInternalConfig();
    if (!config.bot_token.trim()) {
      return { ok: false, webhook_cleared: false, error: "missing_bot_token" };
    }

    try {
      await telegramRequest<boolean>(config.bot_token, "deleteWebhook", {
        drop_pending_updates: Boolean(options.dropPendingUpdates)
      });
      this.store.updateTelegramSyncState({ webhook_url: null, last_error: undefined });
      return { ok: true, webhook_cleared: true };
    } catch (error) {
      const message = normalizeTelegramError(error);
      this.store.updateTelegramSyncState({ last_error: message });
      return { ok: false, webhook_cleared: false, error: message };
    }
  }

  async syncOnce(options: TelegramSyncOptions = {}): Promise<TelegramSyncResult> {
    const config = this.store.getTelegramIntegrationInternalConfig();
    const pairedChats = config.paired_chats.filter((chat) => chat.enabled).length;
    if (!config.bot_token.trim()) {
      return { ok: false, updates_seen: 0, leads_created: 0, paired_chats: pairedChats, error: "missing_bot_token" };
    }

    if (this.activeSyncPromise) {
      if (!options.clearWebhookOnConflict) {
        return {
          ok: true,
          updates_seen: 0,
          leads_created: 0,
          paired_chats: pairedChats,
          last_update_id: config.last_update_id,
          skipped: true,
          warning: "telegram_sync_already_running"
        };
      }
      this.abortingForManualSync = true;
      this.abortController?.abort();
      await this.activeSyncPromise.catch(() => undefined);
      this.abortingForManualSync = false;
    }

    const lockTtlMs = telegramRuntimeLockTtlMs(config.long_poll_timeout_sec);
    const lockAcquired = this.store.acquireConnectorRuntimeLock(TELEGRAM_RUNTIME_LOCK_KEY, this.ownerId, lockTtlMs, {
      pid: process.pid,
      connector: "telegram",
      manual: options.clearWebhookOnConflict === true
    });
    if (!lockAcquired) {
      if (options.clearWebhookOnConflict) {
        this.store.updateTelegramSyncState({ last_error: "telegram_local_lock_busy" });
        return {
          ok: false,
          updates_seen: 0,
          leads_created: 0,
          paired_chats: pairedChats,
          last_update_id: config.last_update_id,
          error: "telegram_local_lock_busy"
        };
      }
      return {
        ok: true,
        updates_seen: 0,
        leads_created: 0,
        paired_chats: pairedChats,
        last_update_id: config.last_update_id,
        skipped: true,
        warning: "telegram_local_lock_busy"
      };
    }

    const run = this.runSyncOnce(config, options);
    this.activeSyncPromise = run;
    try {
      return await run;
    } finally {
      if (this.activeSyncPromise === run) {
        this.activeSyncPromise = undefined;
      }
      this.store.releaseConnectorRuntimeLock(TELEGRAM_RUNTIME_LOCK_KEY, this.ownerId);
    }
  }

  private async runSyncOnce(
    config: ReturnType<MemoryStore["getTelegramIntegrationInternalConfig"]>,
    options: TelegramSyncOptions
  ): Promise<TelegramSyncResult> {
    const startedAt = Date.now();
    const pairedChats = config.paired_chats.filter((chat) => chat.enabled).length;
    coreLogger.info("integration.telegram", "sync.start", {
      paired_chats: pairedChats,
      manual_conflict_recovery: options.clearWebhookOnConflict === true,
      since_update_id: typeof config.last_update_id === "number" ? config.last_update_id + 1 : undefined
    });

    const since = typeof config.last_update_id === "number" ? config.last_update_id + 1 : undefined;
    const fetchTimeoutSec =
      clampTelegramFetchTimeoutSec(options.fetchTimeoutSec) ?? (options.clearWebhookOnConflict ? 0 : config.long_poll_timeout_sec);
    const updateLimit = clampTelegramUpdateLimit(options.updateLimit);
    const now = new Date().toISOString();
    let lastUpdateId = config.last_update_id;
    let leadsCreated = 0;
    let webhookCleared = false;

    try {
      this.polling = true;
      this.abortController = new AbortController();
      let updates: TelegramUpdate[];
      try {
        updates = await this.fetchUpdates(config, since, fetchTimeoutSec, updateLimit);
      } catch (error) {
        if (options.clearWebhookOnConflict && isTelegramWebhookConflict(error)) {
          const clearResult = await this.clearWebhook({ dropPendingUpdates: false });
          if (!clearResult.ok) {
            throw new Error(clearResult.error ?? "telegram_webhook_clear_failed");
          }
          webhookCleared = true;
          updates = await this.fetchUpdates(this.store.getTelegramIntegrationInternalConfig(), since, fetchTimeoutSec, updateLimit);
        } else if (options.clearWebhookOnConflict && isTelegramPollingConflict(error)) {
          await sleep(750);
          updates = await this.fetchUpdates(this.store.getTelegramIntegrationInternalConfig(), since, fetchTimeoutSec, updateLimit);
        } else {
          throw error;
        }
      }
      this.store.refreshConnectorRuntimeLock(
        TELEGRAM_RUNTIME_LOCK_KEY,
        this.ownerId,
        telegramRuntimeLockTtlMs(config.long_poll_timeout_sec)
      );

      for (const update of updates) {
        lastUpdateId = Math.max(lastUpdateId ?? update.update_id, update.update_id);
        const result = await this.handleUpdate(update);
        leadsCreated += result.lead ? 1 : 0;
      }

      this.store.updateTelegramSyncState({
        last_update_id: lastUpdateId,
        last_sync_at: now,
        last_received_at: updates.length > 0 ? now : undefined,
        last_error: undefined
      });

      const result = {
        ok: true,
        updates_seen: updates.length,
        leads_created: leadsCreated,
        paired_chats: pairedChats,
        last_update_id: lastUpdateId,
        webhook_cleared: webhookCleared || undefined,
        duration_ms: Date.now() - startedAt
      };
      coreLogger.info(
        "integration.telegram",
        "sync.complete",
        timedFields(startedAt, {
          updates_seen: result.updates_seen,
          leads_created: result.leads_created,
          paired_chats: result.paired_chats,
          webhook_cleared: result.webhook_cleared === true
        })
      );
      return result;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError" && (this.abortingForManualSync || !this.running)) {
        const result = {
          ok: true,
          updates_seen: 0,
          leads_created: 0,
          paired_chats: pairedChats,
          last_update_id: lastUpdateId,
          skipped: true,
          warning: "telegram_sync_aborted",
          duration_ms: Date.now() - startedAt
        };
        coreLogger.info("integration.telegram", "sync.aborted", timedFields(startedAt, { paired_chats: pairedChats }));
        return result;
      }
      const message = normalizeTelegramError(error);
      this.store.updateTelegramSyncState({
        last_sync_at: now,
        last_error: message
      });
      const result = {
        ok: false,
        updates_seen: 0,
        leads_created: 0,
        paired_chats: pairedChats,
        last_update_id: lastUpdateId,
        webhook_cleared: webhookCleared || undefined,
        duration_ms: Date.now() - startedAt,
        error: message
      };
      coreLogger.error(
        "integration.telegram",
        "sync.failed",
        timedFields(startedAt, {
          paired_chats: pairedChats,
          webhook_cleared: webhookCleared,
          error_message: message
        }),
        error
      );
      return result;
    } finally {
      this.polling = false;
      this.abortController = undefined;
    }
  }

  private async fetchUpdates(
    config: ReturnType<MemoryStore["getTelegramIntegrationInternalConfig"]>,
    since: number | undefined,
    timeoutSec = config.long_poll_timeout_sec,
    limit?: number
  ): Promise<TelegramUpdate[]> {
    return telegramRequest<TelegramUpdate[]>(
      config.bot_token,
      "getUpdates",
      {
        offset: since,
        ...(limit ? { limit } : {}),
        timeout: timeoutSec,
        allowed_updates: ["message"]
      },
      {
        signal: this.abortController?.signal,
        timeoutMs: (timeoutSec + 8) * 1000
      }
    );
  }

  private async loop(): Promise<void> {
    while (this.running) {
      const config = this.store.getTelegramIntegrationInternalConfig();
      if (!config.enabled || !config.bot_token.trim()) {
        this.stop();
        break;
      }

      try {
        await (this.options.runSyncJob?.({
          clearWebhookOnConflict: false,
          fetchTimeoutSec: TELEGRAM_SCHEDULED_FETCH_TIMEOUT_SEC,
          updateLimit: TELEGRAM_SCHEDULED_UPDATE_LIMIT
        }) ??
          this.syncOnce({
            fetchTimeoutSec: TELEGRAM_SCHEDULED_FETCH_TIMEOUT_SEC,
            updateLimit: TELEGRAM_SCHEDULED_UPDATE_LIMIT
          }));
      } catch (error) {
        const message = normalizeTelegramError(error);
        this.store.updateTelegramSyncState({
          last_sync_at: new Date().toISOString(),
          last_error: message
        });
        coreLogger.error("integration.telegram", "scheduled_task.failed", { error_message: message }, error);
      }
      await sleep(config.poll_interval_ms);
    }
  }

  private async handleUpdate(update: TelegramUpdate): Promise<{ lead?: Lead }> {
    const message = update.message;
    if (!message) {
      this.store.recordTelegramProcessedMessage({ update_id: update.update_id });
      return {};
    }

    const chatId = String(message.chat.id);
    if (this.store.hasProcessedTelegramMessage(update.update_id, chatId, message.message_id)) {
      return {};
    }

    const parsed = parseTelegramMessage(message);
    const requestedTargetType = telegramCommandTargetType(parsed.command);
    const commandCapturesLead = Boolean(requestedTargetType);
    const inbound = this.store.createInboundMessage({
      received_at: new Date(message.date * 1000).toISOString(),
      source_type: "telegram",
      source_id: String(update.update_id),
      sender: displayName(message.from, message.chat),
      route_mode: commandCapturesLead || !parsed.command ? "capture" : "command_only",
      body: commandCapturesLead ? parsed.commandText : parsed.text,
      attachments: buildTelegramInboundAttachments(message, parsed),
      raw_payload: buildTelegramLeadMeta(update, message, parsed, requestedTargetType),
      dedupe_key: `telegram:${update.update_id}:${chatId}:${message.message_id}`
    });

    if (parsed.command === "start") {
      await this.handleStartCommand(update, message, parsed.commandText);
      this.store.updateInboundRouteState(inbound.id, {
        status: "routed",
        route_outcome: "command_handled"
      });
      return {};
    }

    const isAllowed = message.chat.type === "private" && this.store.isTelegramChatAllowed(chatId);
    if (!isAllowed) {
      if (message.chat.type === "private") {
        await this.sendAckIfPossible(message, "Telegram chat is not paired with SPA yet.");
      }
      this.store.updateInboundRouteState(inbound.id, {
        status: "ignored",
        route_outcome: "ignored",
        error: "telegram chat is not paired"
      });
      this.store.recordTelegramProcessedMessage({
        update_id: update.update_id,
        chat_id: chatId,
        message_id: message.message_id
      });
      return {};
    }

    if (parsed.command === "help") {
      await this.sendAckIfPossible(
        message,
        [
          "Send any direct message to capture a Lead.",
          "Use /lead, /idea, /badcase, /goodcase, /followup, or /insight followed by text to give SPA a compile target."
        ].join("\n")
      );
      this.store.updateInboundRouteState(inbound.id, {
        status: "routed",
        route_outcome: "command_handled"
      });
      this.store.recordTelegramProcessedMessage({
        update_id: update.update_id,
        chat_id: chatId,
        message_id: message.message_id
      });
      return {};
    }

    if (parsed.command === "status") {
      await this.sendAckIfPossible(message, "SPA Telegram capture is connected.");
      this.store.updateInboundRouteState(inbound.id, {
        status: "routed",
        route_outcome: "command_handled"
      });
      this.store.recordTelegramProcessedMessage({
        update_id: update.update_id,
        chat_id: chatId,
        message_id: message.message_id
      });
      return {};
    }

    if (parsed.command && !requestedTargetType) {
      await this.sendAckIfPossible(message, "Unsupported command. Use /help to see Telegram commands.");
      this.store.updateInboundRouteState(inbound.id, {
        status: "routed",
        route_outcome: "command_handled"
      });
      this.store.recordTelegramProcessedMessage({
        update_id: update.update_id,
        chat_id: chatId,
        message_id: message.message_id
      });
      return {};
    }

    const content = requestedTargetType ? parsed.commandText : parsed.text;
    if (parsed.command && !content.trim() && !parsed.mediaType) {
      await this.sendAckIfPossible(message, `Add text after /${parsed.command ?? "lead"} to capture it.`);
      this.store.updateInboundRouteState(inbound.id, {
        status: "failed",
        route_outcome: "failed",
        error: "empty lead command"
      });
      this.store.recordTelegramProcessedMessage({
        update_id: update.update_id,
        chat_id: chatId,
        message_id: message.message_id
      });
      return {};
    }

    const routed = this.store.routeInboundMessage(inbound.id, { route_mode: "capture" });
    let lead = routed.lead;
      if (!lead) {
        this.store.recordTelegramProcessedMessage({
          update_id: update.update_id,
        chat_id: chatId,
        message_id: message.message_id
      });
        return {};
      }
    lead = await this.hydrateLeadMediaAsset(lead, message, parsed);
    if (this.options.processLead) {
      lead = await this.options.processLead(lead);
    }
    this.store.recordTelegramProcessedMessage({
      update_id: update.update_id,
      chat_id: chatId,
      message_id: message.message_id,
      lead_id: lead.id
    });
    this.store.updateTelegramSyncState({ last_received_at: new Date().toISOString(), last_error: undefined });

    const config = this.store.getTelegramIntegrationInternalConfig();
    if (config.auto_ack) {
      await this.sendAckIfPossible(message, "已收为 Lead。");
    }

    return { lead };
  }

  private async hydrateLeadMediaAsset(lead: Lead, message: TelegramMessage, parsed: ReturnType<typeof parseTelegramMessage>): Promise<Lead> {
    if (parsed.mediaType !== "photo") return lead;
    try {
      const asset = await downloadTelegramPhotoAsset(this.store.getTelegramIntegrationInternalConfig().bot_token, message, parsed);
      if (!asset) return lead;
      return this.store.updateLead(lead.id, {
        meta: {
          ...lead.meta,
          modality: "image",
          asset,
          attachments: [asset],
          telegram_media_hydrated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      const messageText = normalizeTelegramError(error);
      coreLogger.warn("integration.telegram", "media.download_failed", {
        lead_id: lead.id,
        telegram_message_id: message.message_id,
        error_message: messageText
      });
      return this.store.updateLead(lead.id, {
        meta: {
          ...lead.meta,
          telegram_media_download_error: messageText
        }
      });
    }
  }

  private async handleStartCommand(update: TelegramUpdate, message: TelegramMessage, commandText: string): Promise<void> {
    const chatId = String(message.chat.id);
    const code = commandText.trim();
    if (message.chat.type !== "private") {
      await this.sendAckIfPossible(message, "Pairing is only available in a private chat.");
    } else if (code && this.store.consumeTelegramPairingCode(code)) {
      this.store.pairTelegramChat({
        chat_id: chatId,
        chat_type: message.chat.type,
        user_id: message.from?.id ? String(message.from.id) : undefined,
        username: message.from?.username ?? message.chat.username,
        display_name: displayName(message.from, message.chat)
      });
      await this.sendAckIfPossible(message, "SPA Telegram capture is paired.");
    } else {
      await this.sendAckIfPossible(message, "Pairing code is missing or expired.");
    }

    this.store.recordTelegramProcessedMessage({
      update_id: update.update_id,
      chat_id: chatId,
      message_id: message.message_id
    });
  }

  private async sendAckIfPossible(message: TelegramMessage, text: string): Promise<void> {
    const config = this.store.getTelegramIntegrationInternalConfig();
    if (!config.bot_token.trim()) return;
    try {
      await telegramRequest(config.bot_token, "sendMessage", {
        chat_id: message.chat.id,
        text
      });
    } catch (error) {
      this.store.updateTelegramSyncState({ last_error: normalizeTelegramError(error) });
    }
  }
}

async function telegramRequest<T>(
  token: string,
  method: string,
  body?: Record<string, unknown>,
  options: { signal?: AbortSignal; timeoutMs?: number } = {}
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);
  const abortFromParent = () => controller.abort();
  options.signal?.addEventListener("abort", abortFromParent, { once: true });

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : "{}",
      signal: controller.signal
    });
    const payload = (await response.json()) as TelegramApiResponse<T>;
    if (!response.ok || !payload.ok) {
      throw new TelegramApiError(payload.description || `Telegram ${method} failed`, payload.error_code ?? response.status);
    }
    return payload.result as T;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abortFromParent);
  }
}

function parseTelegramMessage(message: TelegramMessage): {
  text: string;
  command?: string;
  commandText: string;
  mediaType?: string;
  hasCaption: boolean;
} {
  const text = (message.text ?? message.caption ?? "").trim();
  const commandMatch = text.match(/^\/([a-zA-Z0-9_]+)(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/);
  return {
    text,
    command: commandMatch?.[1]?.toLocaleLowerCase(),
    commandText: commandMatch?.[2]?.trim() ?? "",
    mediaType: detectMediaType(message),
    hasCaption: Boolean(message.caption?.trim())
  };
}

function telegramCommandTargetType(command: string | undefined): LeadCompileTargetType | undefined {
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

function detectMediaType(message: TelegramMessage): string | undefined {
  if (message.photo) return "photo";
  if (message.document) return "document";
  if (message.voice) return "voice";
  if (message.audio) return "audio";
  if (message.video) return "video";
  if (message.video_note) return "video_note";
  if (message.sticker) return "sticker";
  if (message.location) return "location";
  return undefined;
}

function buildTelegramLeadMeta(
  update: TelegramUpdate,
  message: TelegramMessage,
  parsed: ReturnType<typeof parseTelegramMessage>,
  requestedTargetType?: LeadCompileTargetType
): Record<string, unknown> {
  return {
    connector: CONNECTOR_VERSION,
    ...(requestedTargetType ? { requested_target_type: requestedTargetType } : {}),
    telegram: {
      update_id: update.update_id,
      message_id: message.message_id,
      message_date: new Date(message.date * 1000).toISOString(),
      chat_id: String(message.chat.id),
      chat_type: message.chat.type,
      sender_id: message.from?.id ? String(message.from.id) : undefined,
      sender_username: message.from?.username ?? message.chat.username,
      sender_display_name: displayName(message.from, message.chat),
      command: parsed.command,
      requested_target_type: requestedTargetType,
      media_type: parsed.mediaType,
      has_caption: parsed.hasCaption
    }
  };
}

function buildTelegramInboundAttachments(
  message: TelegramMessage,
  parsed: ReturnType<typeof parseTelegramMessage>
): Array<{ kind?: string; meta?: Record<string, unknown> }> {
  if (!parsed.mediaType) return [];
  const photo = parsed.mediaType === "photo" ? selectBestTelegramPhoto(message.photo) : undefined;
  return [
    {
      kind: parsed.mediaType,
      meta: {
        has_caption: parsed.hasCaption,
        message_id: message.message_id,
        ...(photo
          ? {
              file_id: photo.file_id,
              file_unique_id: photo.file_unique_id,
              width: photo.width,
              height: photo.height,
              file_size: photo.file_size
            }
          : {})
      }
    }
  ];
}

async function downloadTelegramPhotoAsset(
  token: string,
  message: TelegramMessage,
  parsed: ReturnType<typeof parseTelegramMessage>
): Promise<Awaited<ReturnType<typeof storeImageAsset>> | undefined> {
  const photo = selectBestTelegramPhoto(message.photo);
  if (!token.trim() || !photo?.file_id) return undefined;

  const file = await telegramRequest<TelegramFile>(token, "getFile", { file_id: photo.file_id }, { timeoutMs: 10_000 });
  if (!file.file_path) {
    throw new Error("telegram_photo_file_path_missing");
  }

  const downloadUrl = `https://api.telegram.org/file/bot${token}/${file.file_path}`;
  const response = await fetch(downloadUrl, {
    headers: {
      "User-Agent": "SPA/1.0 telegram-media-capture"
    }
  });
  if (!response.ok) {
    throw new Error(`telegram_photo_download_failed:${response.status}`);
  }

  const fileName = telegramFileName(message, file.file_path);
  return storeImageAsset({
    bytes: Buffer.from(await response.arrayBuffer()),
    mimeType: response.headers.get("content-type") || undefined,
    originalFilename: fileName,
    filename: fileName,
    capturedAt: new Date(message.date * 1000).toISOString()
  });
}

function selectBestTelegramPhoto(photos: TelegramPhotoSize[] | undefined): TelegramPhotoSize | undefined {
  if (!Array.isArray(photos) || photos.length === 0) return undefined;
  return [...photos].sort((a, b) => telegramPhotoRank(b) - telegramPhotoRank(a))[0];
}

function telegramPhotoRank(photo: TelegramPhotoSize): number {
  return photo.file_size ?? (photo.width ?? 0) * (photo.height ?? 0);
}

function telegramFileName(message: TelegramMessage, filePath: string): string {
  const extension = filePath.match(/\.[a-zA-Z0-9]+$/)?.[0] ?? ".jpg";
  return `telegram-photo-${message.message_id}${extension}`;
}

function displayName(user: TelegramUser | undefined, chat: TelegramChat): string | undefined {
  const userName = [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim();
  const chatName = [chat.first_name, chat.last_name].filter(Boolean).join(" ").trim();
  return userName || chatName || chat.title || undefined;
}

function isTelegramWebhookConflict(error: unknown): boolean {
  return error instanceof TelegramApiError && error.errorCode === 409 && error.message.toLocaleLowerCase().includes("webhook");
}

function isTelegramPollingConflict(error: unknown): boolean {
  return error instanceof TelegramApiError && error.errorCode === 409 && !isTelegramWebhookConflict(error);
}

function telegramRuntimeLockTtlMs(longPollTimeoutSec: number): number {
  return Math.max(TELEGRAM_RUNTIME_LOCK_MIN_TTL_MS, (longPollTimeoutSec + 15) * 1000);
}

function clampTelegramUpdateLimit(limit: number | undefined): number | undefined {
  if (limit === undefined) return undefined;
  if (!Number.isFinite(limit)) return undefined;
  return Math.min(Math.max(Math.trunc(limit), 1), 100);
}

function clampTelegramFetchTimeoutSec(timeoutSec: number | undefined): number | undefined {
  if (timeoutSec === undefined) return undefined;
  if (!Number.isFinite(timeoutSec)) return undefined;
  return Math.min(Math.max(Math.trunc(timeoutSec), 0), 50);
}

function normalizeTelegramError(error: unknown): string {
  if (error instanceof TelegramApiError) {
    if (isTelegramWebhookConflict(error)) {
      return "telegram_webhook_conflict";
    }
    if (error.errorCode === 409) return "telegram_conflict";
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "telegram_unknown_error";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
