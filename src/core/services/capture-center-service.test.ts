import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { buildCaptureCenterSummary } from "./capture-center-service";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-capture-center-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("buildCaptureCenterSummary", () => {
  it("returns roadmap-ordered capture sources and recent runs", () => {
    const store = makeStore();
    store.createTaskJob({
      type: "seatalk.later.sync",
      trigger_source: "manual",
      payload: { source: "seatalk" }
    });

    const summary = buildCaptureCenterSummary(store);

    expect(summary.sources.map((source) => source.id)).toEqual(["agent", "seatalk", "clipboard", "merge_portal", "telegram"]);
    expect(summary.sources.find((source) => source.id === "agent")).toMatchObject({
      roadmap_order: 1,
      input_mode: "push_first",
      default_route: "inbox_first"
    });
    expect(summary.sources.find((source) => source.id === "seatalk")).toMatchObject({
      roadmap_order: 2,
      input_mode: "mixed"
    });
    expect(summary.recent_runs).toHaveLength(1);
  });

  it("marks SeaTalk ready when self-chat capture is configured", () => {
    const store = makeStore();
    store.updateSeaTalkLaterIntegrationConfig({
      self_chat_enabled: true,
      self_chat_conversation_id: "self-1"
    });
    store.recordSeaTalkSelfChatEvent({ last_event_at: "2026-05-26T12:00:00.000Z" });

    const summary = buildCaptureCenterSummary(store);

    expect(summary.sources.find((source) => source.id === "seatalk")).toMatchObject({
      status: "ready",
      enabled: true,
      configured: true,
      last_run_at: "2026-05-26T12:00:00.000Z"
    });
  });
});
