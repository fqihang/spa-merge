import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createQQRelayServer } from "./qq-relay-server";
import { QQRelayStore } from "./qq-relay-store";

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

async function withRelayServer<T>(fn: (baseUrl: string, store: QQRelayStore) => Promise<T>): Promise<T> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-admin-qq-relay-"));
  const store = new QQRelayStore(path.join(dir, "relay.sqlite"));
  const { app } = createQQRelayServer(store);
  const server = await new Promise<http.Server>((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("server_port_unavailable");
  try {
    return await fn(`http://127.0.0.1:${address.port}`, store);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe("Admin QQ Relay", () => {
  afterEach(() => {
    delete process.env.SPA_ADMIN_TOKEN;
    delete process.env.SPA_QQ_RELAY_INGRESS_SECRET;
  });

  it("pairs a QQ conversation by route key, queues events, polls, and acks", async () => {
    await withRelayServer(async (baseUrl) => {
      await fetch(`${baseUrl}/api/qq-relay/bindings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route_key: "qq-t-growth-mina",
          member_id: "mina",
          pull_secret: "pull-secret"
        })
      });

      const pairResponse = await fetch(`${baseUrl}/api/qq-relay/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(qqEvent("msg-pair", "/start qq-t-growth-mina"))
      });
      expect(await pairResponse.json()).toMatchObject({ ok: true, paired: true, route_key: "qq-t-growth-mina" });

      const queueResponse = await fetch(`${baseUrl}/api/qq-relay/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(qqEvent("msg-idea", "/idea checkout timeout"))
      });
      expect(await queueResponse.json()).toMatchObject({ ok: true, queued: true, route_key: "qq-t-growth-mina" });

      const pollResponse = await fetch(`${baseUrl}/api/qq-relay/events/poll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route_key: "qq-t-growth-mina",
          pull_secret: "pull-secret"
        })
      });
      const polled = await pollResponse.json();
      expect(polled.events).toHaveLength(1);
      expect(polled.events[0].payload.d.content).toBe("/idea checkout timeout");

      const ackResponse = await fetch(`${baseUrl}/api/qq-relay/events/${polled.events[0].id}/ack`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route_key: "qq-t-growth-mina",
          pull_secret: "pull-secret"
        })
      });
      expect(await ackResponse.json()).toMatchObject({ ok: true });

      const emptyPoll = await fetch(`${baseUrl}/api/qq-relay/events/poll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route_key: "qq-t-growth-mina",
          pull_secret: "pull-secret"
        })
      });
      expect((await emptyPoll.json()).events).toHaveLength(0);
    });
  });

  it("requires pull secret when a binding has one", async () => {
    await withRelayServer(async (baseUrl) => {
      await fetch(`${baseUrl}/api/qq-relay/bindings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route_key: "qq-t-growth-mina",
          member_id: "mina",
          pull_secret: "pull-secret"
        })
      });

      const response = await fetch(`${baseUrl}/api/qq-relay/events/poll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route_key: "qq-t-growth-mina",
          pull_secret: "wrong"
        })
      });
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ error: "qq_relay_pull_secret_mismatch" });
    });
  });
});
