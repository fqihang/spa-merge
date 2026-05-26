import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "./db";
import { QQBotConnector } from "./qq-bot";

function makeQQStore(): { dir: string; store: MemoryStore } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-qq-bot-test-"));
  return { dir, store: new MemoryStore(path.join(dir, "spa.sqlite")) };
}

function qqEvent(messageId: string, content: string) {
  return {
    t: "AT_MESSAGE_CREATE",
    d: {
      id: messageId,
      guild_id: "guild-1",
      channel_id: "channel-1",
      content,
      timestamp: "2026-05-23T10:00:00.000Z",
      author: {
        id: "user-1",
        username: "Mina"
      }
    }
  };
}

describe("QQBotConnector", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("tests credentials through the QQ Bot access-token API", async () => {
    const { dir, store } = makeQQStore();
    try {
      store.updateQQBotIntegrationConfig({ app_id: "app-1", app_secret: "secret-1" });
      const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        expect(JSON.parse(String(init?.body))).toEqual({ appId: "app-1", clientSecret: "secret-1" });
        return new Response(JSON.stringify({ access_token: "token-1", expires_in: 7200 }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      });
      vi.stubGlobal("fetch", fetchMock);

      const qq = new QQBotConnector(store);
      const result = await qq.testConnection();

      expect(result).toMatchObject({ ok: true, configured: true, expires_in: 7200 });
      expect(store.getQQBotIntegrationConfig().last_token_expires_at).toBeTruthy();
      expect(fetchMock).toHaveBeenCalledWith("https://bots.qq.com/app/getAppAccessToken", expect.any(Object));
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("requires pairing before routing QQ messages into Inbox", async () => {
    const { dir, store } = makeQQStore();
    try {
      store.updateQQBotIntegrationConfig({ enabled: true, app_id: "app-1", app_secret: "secret-1" });
      const qq = new QQBotConnector(store);

      const ignored = await qq.ingestEvent(qqEvent("msg-ignored", "checkout bug before pair"));
      expect(ignored).toMatchObject({ ok: true, route_outcome: "ignored", error: "qq_bot_conversation_not_paired" });
      expect(store.listLeads()).toHaveLength(0);

      const code = store.createQQBotPairingCode();
      const paired = await qq.ingestEvent(qqEvent("msg-pair", `/start ${code.code}`));
      expect(paired).toMatchObject({ ok: true, paired: true, route_outcome: "command_handled" });
      expect(store.getQQBotIntegrationConfig().paired_conversations).toHaveLength(1);

      const captured = await qq.ingestEvent(qqEvent("msg-idea", "/idea checkout retry should show a clear timeout"));
      expect(captured).toMatchObject({ ok: true, route_outcome: "lead_created" });
      expect(captured.lead).toMatchObject({
        source: "im:qq-bot",
        raw_content: "checkout retry should show a clear timeout"
      });
      expect(captured.lead?.meta.qq_bot).toMatchObject({
        event_type: "AT_MESSAGE_CREATE",
        conversation_id: "guild:guild-1:channel:channel-1",
        requested_target_type: "idea"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("deduplicates repeated QQ Bot events", async () => {
    const { dir, store } = makeQQStore();
    try {
      store.updateQQBotIntegrationConfig({
        enabled: true,
        app_id: "app-1",
        app_secret: "secret-1",
        require_pairing: false
      });
      const qq = new QQBotConnector(store);

      const first = await qq.ingestEvent(qqEvent("msg-1", "first copy"));
      const second = await qq.ingestEvent(qqEvent("msg-1", "first copy"));

      expect(first).toMatchObject({ ok: true, route_outcome: "lead_created" });
      expect(second).toMatchObject({ ok: true, route_outcome: "ignored" });
      expect(store.listLeads()).toHaveLength(1);
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("pulls team relay events over outbound polling and acks delivered events", async () => {
    const { dir, store } = makeQQStore();
    try {
      store.updateQQBotIntegrationConfig({
        enabled: true,
        mode: "team_relay",
        relay_base_url: "https://relay.example",
        relay_route_key: "qq-t-growth-mina",
        relay_pull_secret: "pull-secret"
      });
      const calls: Array<{ url: string; body: unknown }> = [];
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
          calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
          if (String(url).endsWith("/api/qq-relay/events/poll")) {
            return new Response(
              JSON.stringify({
                ok: true,
                events: [
                  {
                    id: "relay-event-1",
                    route_key: "qq-t-growth-mina",
                    payload: qqEvent("msg-relay", "/idea relay checkout timeout")
                  }
                ]
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            );
          }
          if (String(url).endsWith("/api/qq-relay/events/relay-event-1/ack")) {
            return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
          }
          return new Response(JSON.stringify({ error: "unexpected" }), { status: 500 });
        })
      );

      const qq = new QQBotConnector(store);
      const result = await qq.syncRelayOnce();

      expect(result).toMatchObject({ ok: true, events_seen: 1, leads_created: 1, acked: 1 });
      expect(store.listLeads()[0]).toMatchObject({
        source: "im:qq-bot",
        raw_content: "relay checkout timeout"
      });
      expect(calls).toEqual([
        {
          url: "https://relay.example/api/qq-relay/events/poll",
          body: { route_key: "qq-t-growth-mina", pull_secret: "pull-secret", limit: 50 }
        },
        {
          url: "https://relay.example/api/qq-relay/events/relay-event-1/ack",
          body: { route_key: "qq-t-growth-mina", pull_secret: "pull-secret" }
        }
      ]);
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
