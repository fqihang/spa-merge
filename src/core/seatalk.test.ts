import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { SeaTalkConnector } from "./seatalk";
import { buildSeaTalkLaterCaptureEvent, type SeaTalkLaterPayload } from "./seatalk-later";
import { CaptureIngestionService } from "./services/capture-ingestion-service";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-seatalk-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("SeaTalkConnector", () => {
  it("captures only the configured self-chat conversation as a normal SeaTalk Lead", async () => {
    const store = makeStore();
    store.updateSeaTalkLaterIntegrationConfig({
      self_chat_enabled: true,
      self_chat_conversation_id: "self-1",
      self_chat_conversation_name: "Saved to myself",
      self_chat_user_id: "user-self",
      self_chat_user_email: "me@shopee.com"
    });
    const seatalk = new SeaTalkConnector(store);

    const skipped = await seatalk.ingestSelfChatMessage({
      conversation: { id: "other-chat", name: "Other" },
      sender: { id: "user-self", email: "me@shopee.com" },
      message: { id: "m-skip", text: "not from configured self chat" }
    });
    expect(skipped).toMatchObject({ ok: true, skipped: true, error: "seatalk_self_chat_not_configured_for_message" });
    expect(store.listLeads()).toHaveLength(0);

    const captured = await seatalk.ingestSelfChatMessage({
      workspace_id: "workspace-1",
      conversation: { id: "self-1", name: "Saved to myself" },
      sender: { id: "user-self", display_name: "Qihang", email: "me@shopee.com" },
      message: { id: "m-1", text: "加入周报素材：refund badcase", timestamp: "2026-05-26T12:00:00.000Z" },
      attachments: [{ kind: "link", url: "https://example.test/case" }]
    });

    expect(captured).toMatchObject({ ok: true, route_outcome: "lead_created" });
    expect(captured.lead).toMatchObject({
      source: "im:seatalk",
      raw_content: "加入周报素材：refund badcase"
    });
    expect(captured.lead?.meta.capture_source_ref).toMatchObject({
      provider: "seatalk",
      workspace_id: "workspace-1",
      conversation_id: "self-1",
      sender_id: "user-self",
      message_id: "m-1"
    });
    expect(captured.lead?.meta.source_kind).toBe("seatalk_self_chat");
    expect(captured.lead?.meta.inbound_attachments).toEqual([{ kind: "link", url: "https://example.test/case" }]);
  });

  it("always routes configured self-chat messages as normal Inbox Leads", async () => {
    const store = makeStore();
    store.updateSeaTalkLaterIntegrationConfig({
      self_chat_enabled: true,
      self_chat_conversation_id: "self-1",
      self_chat_conversation_name: "Saved to myself",
      self_chat_user_id: "user-self",
      self_chat_user_email: "me@shopee.com"
    });
    const seatalk = new SeaTalkConnector(store);

    const captured = await seatalk.ingestSelfChatMessage({
      workspace_id: "workspace-1",
      conversation: { id: "self-1", name: "Saved to myself" },
      sender: { id: "user-self", email: "me@shopee.com" },
      message: { id: "m-command-only", text: "帮我记一下这个 badcase" },
      route_mode: "command_only"
    });

    expect(captured).toMatchObject({ ok: true, route_outcome: "lead_created" });
    expect(captured.inbound).toMatchObject({
      route_mode: "capture",
      route_outcome: "lead_created"
    });
    expect(captured.lead).toMatchObject({
      source: "im:seatalk",
      raw_content: "帮我记一下这个 badcase"
    });
    expect(store.listLeads()).toHaveLength(1);
  });

  it("normalizes SeaTalk Later leads as SeaTalk source with internal provenance", async () => {
    const store = makeStore();
    const capture = new CaptureIngestionService(store);
    const payload: SeaTalkLaterPayload = {
      event: "seatalk.later.added",
      detectedAt: "2026-05-26T14:00:00.000Z",
      later: {
        chatType: "buddy",
        chatId: "self-1",
        messageId: "later-m-1",
        rootMessageId: "root-1",
        sequence: "42",
        version: "1"
      },
      chat: { id: "self-1", name: "Saved to myself", type: "buddy" },
      sender: { id: "user-self", name: "Qihang" },
      message: {
        id: "later-m-1",
        sentAt: "2026-05-26T13:59:00.000Z",
        text: "Refund badcase for weekly material",
        links: []
      },
      source: {
        app: "SeaTalk",
        feature: "Later",
        localOnlyRead: true,
        connectorVersion: "seatalk-later-v1"
      }
    };

    const result = await capture.ingestEvent(buildSeaTalkLaterCaptureEvent("seatalk:later:test", payload));

    expect(result.lead).toMatchObject({ source: "im:seatalk" });
    expect(result.lead?.raw_content).toContain("Refund badcase for weekly material");
    expect(result.lead?.meta.source_kind).toBe("seatalk_later");
    expect(result.lead?.meta.capture_source_ref).toMatchObject({
      provider: "seatalk",
      conversation_id: "self-1",
      message_id: "later-m-1"
    });
  });

  it("does not route raw group messages into personal Inbox", async () => {
    const store = makeStore();
    store.createSeaTalkSubscription({
      kind: "group",
      name: "Checkout Group",
      conversation_id: "group-1",
      capture_mode: "all_messages"
    });
    const seatalk = new SeaTalkConnector(store);

    const result = await seatalk.ingestGroupMessage({
      conversation: { id: "group-1", name: "Checkout Group" },
      message: { id: "g-1", text: "normal group update", timestamp: "2026-05-26T13:00:00.000Z" }
    });

    expect(result).toMatchObject({ ok: true, skipped: true, error: "seatalk_group_raw_inbox_out_of_scope" });
    expect(store.listLeads()).toHaveLength(0);
    expect(store.listSeaTalkSubscriptions("group")[0].last_event_at).toBe("2026-05-26T13:00:00.000Z");
  });

  it("validates bot secrets but keeps bot messages out of personal Inbox", async () => {
    const store = makeStore();
    store.createSeaTalkSubscription({
      kind: "bot",
      name: "Team Bot",
      bot_id: "bot-1",
      secret: "seatalk-secret"
    });
    const seatalk = new SeaTalkConnector(store);

    const rejected = await seatalk.ingestBotMessage(
      {
        bot: { id: "bot-1", name: "Team Bot" },
        message: { id: "b-1", text: "bot payload" }
      },
      "wrong-secret"
    );
    expect(rejected).toMatchObject({ ok: false, error: "seatalk_subscription_secret_mismatch" });
    expect(store.listLeads()).toHaveLength(0);

    const skipped = await seatalk.ingestBotMessage(
      {
        bot: { id: "bot-1", name: "Team Bot" },
        sender_name: "SeaTalk Bot",
        message: { id: "b-1", text: "/lead bot payload", timestamp: "2026-05-23T11:00:00.000Z" }
      },
      "seatalk-secret"
    );

    expect(skipped).toMatchObject({ ok: true, skipped: true, error: "seatalk_bot_inbox_out_of_scope" });
    expect(store.listLeads()).toHaveLength(0);
    expect(store.listSeaTalkSubscriptions("bot")[0].last_event_at).toBe("2026-05-23T11:00:00.000Z");
  });
});
