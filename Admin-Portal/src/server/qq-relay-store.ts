import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { QQRelayBinding, QQRelayBindingInput, QQRelayBindingStatus, QQRelayEventEnvelope } from "../shared/contracts";
import type { QQRelayNormalizedMessage } from "./qq-relay-normalizer";

type QQRelayBindingRow = Omit<
  QQRelayBinding,
  | "device_id"
  | "display_name"
  | "pull_secret"
  | "conversation_id"
  | "conversation_type"
  | "guild_id"
  | "channel_id"
  | "group_id"
  | "user_id"
  | "paired_at"
  | "last_event_at"
> & {
  device_id: string | null;
  display_name: string | null;
  pull_secret: string | null;
  conversation_id: string | null;
  conversation_type: string | null;
  guild_id: string | null;
  channel_id: string | null;
  group_id: string | null;
  user_id: string | null;
  paired_at: string | null;
  last_event_at: string | null;
};

type QQRelayEventRow = Omit<QQRelayEventEnvelope, "message_id" | "payload"> & {
  message_id: string | null;
  payload_json: string;
  status: string;
  claimed_at: string | null;
  delivered_at: string | null;
};

export class QQRelayStore {
  private readonly db: Database.Database;

  constructor(dbPath = resolveQQRelayDbPath()) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.migrate();
  }

  close(): void {
    this.db.close();
  }

  createOrUpdateBinding(input: QQRelayBindingInput): QQRelayBinding {
    const routeKey = input.route_key.trim();
    if (!routeKey) throw new Error("route_key is required");
    const memberId = input.member_id.trim();
    if (!memberId) throw new Error("member_id is required");
    const now = new Date().toISOString();
    const existing = this.getBinding(routeKey);
    this.db
      .prepare(
        `INSERT INTO qq_relay_bindings (
          route_key, member_id, device_id, display_name, pull_secret, status,
          created_at, updated_at, paired_at, conversation_id, conversation_type,
          guild_id, channel_id, group_id, user_id, last_event_at
        ) VALUES (
          @route_key, @member_id, @device_id, @display_name, @pull_secret, 'active',
          @created_at, @updated_at, @paired_at, @conversation_id, @conversation_type,
          @guild_id, @channel_id, @group_id, @user_id, @last_event_at
        )
        ON CONFLICT(route_key) DO UPDATE SET
          member_id = excluded.member_id,
          device_id = excluded.device_id,
          display_name = excluded.display_name,
          pull_secret = excluded.pull_secret,
          status = 'active',
          updated_at = excluded.updated_at`
      )
      .run({
        route_key: routeKey,
        member_id: memberId,
        device_id: input.device_id?.trim() || null,
        display_name: input.display_name?.trim() || null,
        pull_secret: input.pull_secret?.trim() || null,
        created_at: existing?.created_at ?? now,
        updated_at: now,
        paired_at: existing?.paired_at ?? null,
        conversation_id: existing?.conversation_id ?? null,
        conversation_type: existing?.conversation_type ?? null,
        guild_id: existing?.guild_id ?? null,
        channel_id: existing?.channel_id ?? null,
        group_id: existing?.group_id ?? null,
        user_id: existing?.user_id ?? null,
        last_event_at: existing?.last_event_at ?? null
      });
    return this.getBinding(routeKey) as QQRelayBinding;
  }

  getBinding(routeKey: string): QQRelayBinding | undefined {
    const row = this.db.prepare("SELECT * FROM qq_relay_bindings WHERE route_key = ?").get(routeKey.trim()) as QQRelayBindingRow | undefined;
    return row ? hydrateBinding(row) : undefined;
  }

  findBindingByConversation(conversationId: string): QQRelayBinding | undefined {
    const row = this.db
      .prepare("SELECT * FROM qq_relay_bindings WHERE conversation_id = ? AND status = 'active' LIMIT 1")
      .get(conversationId) as QQRelayBindingRow | undefined;
    return row ? hydrateBinding(row) : undefined;
  }

  pairConversation(routeKey: string, message: QQRelayNormalizedMessage): QQRelayBinding {
    const binding = this.getBinding(routeKey);
    if (!binding) throw new Error("qq_relay_route_key_unknown");
    if (binding.status !== "active") throw new Error("qq_relay_route_key_inactive");
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE qq_relay_bindings SET
          conversation_id = @conversation_id,
          conversation_type = @conversation_type,
          guild_id = @guild_id,
          channel_id = @channel_id,
          group_id = @group_id,
          user_id = @user_id,
          display_name = COALESCE(@display_name, display_name),
          paired_at = COALESCE(paired_at, @paired_at),
          updated_at = @updated_at
        WHERE route_key = @route_key`
      )
      .run({
        route_key: routeKey,
        conversation_id: message.conversation_id,
        conversation_type: message.conversation_type,
        guild_id: message.guild_id ?? null,
        channel_id: message.channel_id ?? null,
        group_id: message.group_id ?? null,
        user_id: message.user_id ?? null,
        display_name: message.display_name ?? null,
        paired_at: now,
        updated_at: now
      });
    return this.getBinding(routeKey) as QQRelayBinding;
  }

  queueEvent(binding: QQRelayBinding, message: QQRelayNormalizedMessage): QQRelayEventEnvelope {
    const now = new Date().toISOString();
    const existing = this.findQueuedEvent(binding.route_key, message.event_id, message.conversation_id, message.message_id);
    if (existing) return existing;
    const event: QQRelayEventEnvelope = {
      id: randomUUID(),
      route_key: binding.route_key,
      event_id: message.event_id,
      conversation_id: message.conversation_id,
      message_id: message.message_id,
      received_at: now,
      payload: message.payload
    };
    this.db
      .prepare(
        `INSERT INTO qq_relay_events (
          id, route_key, event_id, conversation_id, message_id, received_at,
          payload_json, status, claimed_at, delivered_at
        ) VALUES (
          @id, @route_key, @event_id, @conversation_id, @message_id, @received_at,
          @payload_json, 'queued', NULL, NULL
        )`
      )
      .run({
        ...event,
        message_id: event.message_id ?? null,
        payload_json: JSON.stringify(event.payload)
      });
    this.db
      .prepare("UPDATE qq_relay_bindings SET last_event_at = ?, updated_at = ? WHERE route_key = ?")
      .run(now, now, binding.route_key);
    return event;
  }

  pollEvents(routeKey: string, pullSecret: string | undefined, limit = 25): QQRelayEventEnvelope[] {
    const binding = this.getBinding(routeKey);
    if (!binding || binding.status !== "active") throw new Error("qq_relay_route_key_unknown");
    if (binding.pull_secret && binding.pull_secret !== (pullSecret ?? "")) throw new Error("qq_relay_pull_secret_mismatch");
    const rows = this.db
      .prepare(
        `SELECT * FROM qq_relay_events
          WHERE route_key = ? AND status IN ('queued', 'claimed')
          ORDER BY received_at ASC
          LIMIT ?`
      )
      .all(routeKey, Math.min(Math.max(Math.trunc(limit), 1), 100)) as QQRelayEventRow[];
    const now = new Date().toISOString();
    const markClaimed = this.db.prepare("UPDATE qq_relay_events SET status = 'claimed', claimed_at = COALESCE(claimed_at, ?) WHERE id = ?");
    for (const row of rows) {
      markClaimed.run(now, row.id);
    }
    return rows.map(hydrateEvent);
  }

  ackEvent(routeKey: string, eventId: string, pullSecret: string | undefined): QQRelayEventEnvelope | undefined {
    const binding = this.getBinding(routeKey);
    if (!binding || binding.status !== "active") throw new Error("qq_relay_route_key_unknown");
    if (binding.pull_secret && binding.pull_secret !== (pullSecret ?? "")) throw new Error("qq_relay_pull_secret_mismatch");
    const row = this.db.prepare("SELECT * FROM qq_relay_events WHERE id = ? AND route_key = ?").get(eventId, routeKey) as QQRelayEventRow | undefined;
    if (!row) return undefined;
    this.db
      .prepare("UPDATE qq_relay_events SET status = 'delivered', delivered_at = ? WHERE id = ? AND route_key = ?")
      .run(new Date().toISOString(), eventId, routeKey);
    return hydrateEvent(row);
  }

  setBindingStatus(routeKey: string, status: QQRelayBindingStatus): QQRelayBinding {
    this.db.prepare("UPDATE qq_relay_bindings SET status = ?, updated_at = ? WHERE route_key = ?").run(status, new Date().toISOString(), routeKey);
    const binding = this.getBinding(routeKey);
    if (!binding) throw new Error("qq_relay_route_key_unknown");
    return binding;
  }

  private findQueuedEvent(routeKey: string, eventId: string, conversationId: string, messageId?: string): QQRelayEventEnvelope | undefined {
    const row = this.db
      .prepare(
        `SELECT * FROM qq_relay_events
          WHERE route_key = @route_key
            AND (event_id = @event_id OR (@message_id IS NOT NULL AND conversation_id = @conversation_id AND message_id = @message_id))
          LIMIT 1`
      )
      .get({
        route_key: routeKey,
        event_id: eventId,
        conversation_id: conversationId,
        message_id: messageId ?? null
      }) as QQRelayEventRow | undefined;
    return row ? hydrateEvent(row) : undefined;
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS qq_relay_bindings (
        route_key TEXT PRIMARY KEY,
        member_id TEXT NOT NULL,
        device_id TEXT,
        display_name TEXT,
        pull_secret TEXT,
        conversation_id TEXT,
        conversation_type TEXT,
        guild_id TEXT,
        channel_id TEXT,
        group_id TEXT,
        user_id TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        paired_at TEXT,
        last_event_at TEXT
      );

      CREATE TABLE IF NOT EXISTS qq_relay_events (
        id TEXT PRIMARY KEY,
        route_key TEXT NOT NULL REFERENCES qq_relay_bindings(route_key) ON DELETE CASCADE,
        event_id TEXT NOT NULL,
        conversation_id TEXT NOT NULL,
        message_id TEXT,
        received_at TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'queued',
        claimed_at TEXT,
        delivered_at TEXT,
        UNIQUE(route_key, event_id),
        UNIQUE(route_key, conversation_id, message_id)
      );

      CREATE INDEX IF NOT EXISTS idx_qq_relay_bindings_conversation ON qq_relay_bindings(conversation_id);
      CREATE INDEX IF NOT EXISTS idx_qq_relay_events_route_status ON qq_relay_events(route_key, status, received_at);
    `);
  }
}

export function resolveQQRelayDbPath(): string {
  return process.env.SPA_ADMIN_QQ_RELAY_DB || path.join(process.cwd(), "Admin-Portal/.data/qq-relay.sqlite");
}

function hydrateBinding(row: QQRelayBindingRow): QQRelayBinding {
  return {
    route_key: row.route_key,
    member_id: row.member_id,
    device_id: row.device_id ?? undefined,
    display_name: row.display_name ?? undefined,
    pull_secret: row.pull_secret ?? undefined,
    conversation_id: row.conversation_id ?? undefined,
    conversation_type: row.conversation_type ?? undefined,
    guild_id: row.guild_id ?? undefined,
    channel_id: row.channel_id ?? undefined,
    group_id: row.group_id ?? undefined,
    user_id: row.user_id ?? undefined,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    paired_at: row.paired_at ?? undefined,
    last_event_at: row.last_event_at ?? undefined
  };
}

function hydrateEvent(row: QQRelayEventRow): QQRelayEventEnvelope {
  return {
    id: row.id,
    route_key: row.route_key,
    event_id: row.event_id,
    conversation_id: row.conversation_id,
    message_id: row.message_id ?? undefined,
    received_at: row.received_at,
    payload: JSON.parse(row.payload_json) as Record<string, unknown>
  };
}
