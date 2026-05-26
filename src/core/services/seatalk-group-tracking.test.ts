import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { buildSeaTalkGroupReadPlan, runSeaTalkGroupSyncScaffold } from "./seatalk-group-tracking";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-seatalk-group-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("SeaTalk focused group tracking", () => {
  it("builds a bounded read plan from a focused group subscription", () => {
    const store = makeStore();
    const group = store.createSeaTalkSubscription({
      kind: "group",
      name: "Release Marketplace Buyer",
      workspace_id: "workspace-1",
      conversation_id: "group-1",
      conversation_name: "Release Marketplace Buyer",
      capture_mode: "all_messages"
    });

    const plan = buildSeaTalkGroupReadPlan(group, "manual");

    expect(plan).toEqual({
      kind: "group_delta",
      subscription_id: group.id,
      group_id: "group-1",
      group_name: "Release Marketplace Buyer",
      workspace_id: "workspace-1",
      since: undefined,
      limit: 200,
      columns: ["message_id", "sender", "text", "timestamp", "reply_ref"],
      trigger_source: "manual"
    });
  });

  it("returns a visible not-configured result before a safe local reader exists", async () => {
    const store = makeStore();
    const group = store.createSeaTalkSubscription({
      kind: "group",
      name: "Release Marketplace Buyer",
      conversation_id: "group-1"
    });

    const result = await runSeaTalkGroupSyncScaffold(store, group.id, "manual");

    expect(result).toMatchObject({
      ok: false,
      messages_seen: 0,
      digest_items_created: 0,
      leads_created: 0,
      skipped: true,
      warning: "seatalk_group_reader_not_configured",
      error: "seatalk_group_reader_not_configured",
      read_plan: {
        kind: "group_delta",
        group_id: "group-1",
        limit: 200
      }
    });
  });
});
