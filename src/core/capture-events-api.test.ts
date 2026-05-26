import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { createServer } from "./server";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;
let currentServer: http.Server | undefined;

function makeApi(): { baseUrl: string; store: MemoryStore } {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-capture-api-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  const { app, store } = createServer(currentStore);
  currentServer = app.listen(0);
  const address = currentServer.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${address.port}`, store };
}

afterEach(() => {
  currentServer?.close();
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentServer = undefined;
  currentStore = undefined;
  currentDir = undefined;
});

describe("POST /capture/events", () => {
  it("creates an Inbox Lead through the generic capture endpoint", async () => {
    const { baseUrl, store } = makeApi();

    const response = await fetch(`${baseUrl}/capture/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source_type: "agent:codex",
        source_id: "api-test",
        input_mode: "push_api",
        sender: "Codex",
        body: "Capture endpoint test lead",
        dedupe_key: "capture-api-test:1",
        route: {
          route_mode: "capture",
          requested_target_type: "follow_up"
        }
      })
    });

    expect(response.status).toBe(201);
    const payload = await response.json();
    expect(payload).toMatchObject({
      created: true,
      routed: true,
      lead: {
        source: "inbound:agent:codex",
        raw_content: "Capture endpoint test lead"
      }
    });
    expect(store.listLeads()).toHaveLength(1);
  });

  it("rejects raw SeaTalk capture events outside approved connectors", async () => {
    const { baseUrl, store } = makeApi();

    const response = await fetch(`${baseUrl}/capture/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source_type: "im:seatalk",
        source_id: "raw-seatalk",
        sender: "SeaTalk",
        body: "raw group message",
        route: { route_mode: "capture" }
      })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "seatalk_capture_requires_intentional_source" });
    expect(store.listLeads()).toHaveLength(0);
  });

  it("rejects SeaTalk capture events even when source_kind is spoofed as an approved connector", async () => {
    const { baseUrl, store } = makeApi();

    const response = await fetch(`${baseUrl}/capture/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source_type: "im:seatalk",
        source_id: "raw-seatalk-spoofed",
        sender: "SeaTalk",
        body: "spoofed self-chat message",
        raw_payload: { source_kind: "seatalk_self_chat" },
        route: { route_mode: "capture" }
      })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "seatalk_capture_requires_intentional_source" });
    expect(store.listLeads()).toHaveLength(0);
  });

  it("rejects SeaTalk source aliases at the generic capture endpoint", async () => {
    const { baseUrl, store } = makeApi();

    const response = await fetch(`${baseUrl}/capture/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source_type: "im:seatalk-later",
        source_id: "raw-seatalk-later",
        sender: "SeaTalk",
        body: "raw later alias message",
        route: { route_mode: "capture" }
      })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "seatalk_capture_requires_intentional_source" });
    expect(store.listLeads()).toHaveLength(0);
  });

  it.each(["im:seatalk", "im:seatalk-later"])(
    "rejects routed raw %s inbound messages so stored rows cannot bypass the dedicated connector",
    async (sourceType) => {
      const { baseUrl, store } = makeApi();
      const inbound = store.createInboundMessage({
        source_type: sourceType,
        source_id: "legacy-seatalk-row",
        sender: "SeaTalk",
        body: "legacy raw message",
        route_mode: "capture"
      });

      const response = await fetch(`${baseUrl}/inbound/messages/${inbound.id}/route`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ route_mode: "capture" })
      });

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: "seatalk_capture_requires_intentional_source" });
      expect(store.listLeads()).toHaveLength(0);
    }
  );

  it.each(["im:seatalk", "im:seatalk-later"])(
    "rejects raw %s inbound messages before they can be stored through the generic endpoint",
    async (sourceType) => {
      const { baseUrl, store } = makeApi();

      const response = await fetch(`${baseUrl}/inbound/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          source_type: sourceType,
          source_id: "raw-inbound-seatalk",
          sender: "SeaTalk",
          body: "raw inbound group message",
          route_mode: "capture"
        })
      });

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: "seatalk_capture_requires_intentional_source" });
      expect(store.listInboundMessages()).toHaveLength(0);
      expect(store.listLeads()).toHaveLength(0);
    }
  );

  it("rejects generic office-im SeaTalk messages so they cannot bypass the dedicated connector", async () => {
    const { baseUrl, store } = makeApi();

    const response = await fetch(`${baseUrl}/integrations/office-im/messages`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider: "seatalk",
        conversation: { id: "group-1", name: "Raw Group" },
        message: { id: "m-1", text: "raw seatalk group message" }
      })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "seatalk_capture_requires_intentional_source" });
    expect(store.listLeads()).toHaveLength(0);
  });
});
