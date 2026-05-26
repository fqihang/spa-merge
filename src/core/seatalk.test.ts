import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { SeaTalkConnector } from "./seatalk";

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
  it("captures explicitly subscribed group messages through inbound routing", async () => {
    const store = makeStore();
    store.createSeaTalkSubscription({
      kind: "group",
      name: "Checkout Group",
      conversation_id: "group-1",
      capture_mode: "keywords",
      keywords: ["timeout"]
    });
    const seatalk = new SeaTalkConnector(store);

    const skipped = await seatalk.ingestGroupMessage({
      conversation: { id: "group-1", name: "Checkout Group" },
      message: { id: "m-skip", text: "daily hello" }
    });
    expect(skipped).toMatchObject({ ok: true, skipped: true, error: "seatalk_subscription_policy_skipped" });
    expect(store.listLeads()).toHaveLength(0);

    const captured = await seatalk.ingestGroupMessage({
      workspace_id: "workspace-1",
      conversation: { id: "group-1", name: "Checkout Group" },
      sender: { id: "user-1", display_name: "Mina" },
      message: { id: "m-1", text: "checkout timeout needs a clear owner", timestamp: "2026-05-23T10:00:00.000Z" }
    });

    expect(captured).toMatchObject({ ok: true, route_outcome: "lead_created" });
    expect(captured.lead).toMatchObject({
      source: "im:seatalk",
      raw_content: "checkout timeout needs a clear owner"
    });
    expect(captured.lead?.meta.capture_source_ref).toMatchObject({
      provider: "seatalk",
      workspace_id: "workspace-1",
      conversation_id: "group-1",
      sender_id: "user-1",
      message_id: "m-1"
    });
    expect(store.listSeaTalkSubscriptions("group")[0].last_event_at).toBe("2026-05-23T10:00:00.000Z");
  });

  it("requires the configured secret for bot message subscriptions", async () => {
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

    const captured = await seatalk.ingestBotMessage(
      {
        bot: { id: "bot-1", name: "Team Bot" },
        sender_name: "SeaTalk Bot",
        message: { id: "b-1", text: "/lead bot payload", timestamp: "2026-05-23T11:00:00.000Z" }
      },
      "seatalk-secret"
    );

    expect(captured).toMatchObject({ ok: true, route_outcome: "lead_created" });
    expect(captured.lead).toMatchObject({
      source: "im:seatalk",
      raw_content: "bot payload"
    });
  });
});
