import { createHash } from "node:crypto";

export interface QQRelayNormalizedMessage {
  event_id: string;
  event_type: string;
  message_id?: string;
  conversation_id: string;
  conversation_type: string;
  guild_id?: string;
  channel_id?: string;
  group_id?: string;
  user_id?: string;
  display_name?: string;
  text: string;
  payload: Record<string, unknown>;
}

export function normalizeQQRelayEvent(raw: Record<string, unknown>): QQRelayNormalizedMessage | undefined {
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

  return {
    event_id: readString(raw.event_id) || readString(raw.id) || readString(raw.s) || [eventType, conversationId, messageId || hashObject(raw)].join(":"),
    event_type: eventType,
    message_id: messageId,
    conversation_id: conversationId,
    conversation_type: conversationType,
    guild_id: guildId,
    channel_id: channelId,
    group_id: groupId,
    user_id: userId,
    display_name: displayName(author, data, conversationId),
    text,
    payload: raw
  };
}

export function parseQQRelayPairCommand(text: string): string | undefined {
  const match = text.trim().match(/^\/(?:start|pair)\s+([A-Za-z0-9._:-]+)$/i);
  return match?.[1]?.trim();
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
