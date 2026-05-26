import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { CaptureIngestionService } from "./capture-ingestion-service";
import { TaskManager } from "./task-manager";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-capture-task-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("TaskManager", () => {
  it("persists task lifecycle and handler results", async () => {
    const store = makeStore();
    const tasks = new TaskManager(store);
    tasks.register("capture.echo", (job) => ({ ok: true, source: job.payload.source }));

    const run = await tasks.runNow({
      type: "capture.echo",
      trigger_source: "manual",
      payload: { source: "seatalk" }
    });

    expect(run.job).toMatchObject({
      type: "capture.echo",
      status: "succeeded",
      attempts: 1,
      result: { ok: true, source: "seatalk" }
    });
    expect(tasks.list({ type: "capture.echo" })).toHaveLength(1);
  });

  it("marks ok:false task results as failed while preserving diagnostics", async () => {
    const store = makeStore();
    const tasks = new TaskManager(store);
    tasks.register("capture.fail", () => ({ ok: false, error: "connector_cycle_failed", skipped: true }));

    const run = await tasks.runNow({
      type: "capture.fail",
      trigger_source: "schedule",
      payload: { source: "telegram" },
      max_attempts: 1
    });

    expect(run.job).toMatchObject({
      type: "capture.fail",
      status: "failed",
      attempts: 1,
      error: "connector_cycle_failed",
      result: { ok: false, error: "connector_cycle_failed", skipped: true }
    });
  });

  it("marks interrupted running tasks as failed on startup", async () => {
    const store = makeStore();
    const firstManager = new TaskManager(store);
    const queued = firstManager.enqueue({
      type: "capture.interrupted",
      trigger_source: "schedule"
    });
    store.updateTaskJob(queued.id, {
      status: "running",
      started_at: new Date().toISOString(),
      progress: { stage: "running" }
    });

    const nextManager = new TaskManager(store);
    const recovered = nextManager.get(queued.id);

    expect(recovered).toMatchObject({
      status: "failed",
      progress: { stage: "interrupted" },
      error: "task_interrupted_by_restart"
    });
  });

  it("skips a scheduled task when the same lock key is already running", async () => {
    const store = makeStore();
    const tasks = new TaskManager(store);

    const running = tasks.enqueue({
      type: "seatalk.group.sync",
      trigger_source: "manual",
      payload: { lock_key: "seatalk:reader", group_id: "group-1" }
    });
    store.updateTaskJob(running.id, {
      status: "running",
      started_at: new Date().toISOString(),
      progress: { stage: "running" }
    });

    const run = await tasks.runSingleFlight(
      {
        type: "seatalk.group.sync",
        trigger_source: "schedule",
        payload: { lock_key: "seatalk:reader", group_id: "group-1" },
        max_attempts: 1
      },
      "seatalk:reader",
      () => ({ ok: true })
    );

    expect(run.job).toMatchObject({
      status: "failed",
      error: "task_conflict_active:seatalk:reader",
      result: {
        ok: false,
        skipped: true,
        conflict: true,
        active_job_id: running.id,
        error: "task_conflict_active:seatalk:reader"
      }
    });
  });
});

describe("CaptureIngestionService", () => {
  it("deduplicates capture events and preserves inbox-first review policy", async () => {
    const store = makeStore();
    const capture = new CaptureIngestionService(store);

    const held = await capture.ingestEvent({
      source_type: "im:office",
      source_id: "m-1",
      sender: "Office Bot",
      body: "Review this later",
      dedupe_key: "office:m-1",
      route: { route_mode: "capture", requested_target_type: "follow_up", review_policy: "inbox_first" }
    });

    expect(held).toMatchObject({ created: true, routed: false });
    expect(store.listLeads()).toHaveLength(0);

    const routed = await capture.ingestEvent({
      source_type: "im:office",
      source_id: "m-1",
      sender: "Office Bot",
      body: "Review this later",
      dedupe_key: "office:m-1",
      route: { route_mode: "capture", requested_target_type: "follow_up" }
    });

    expect(routed).toMatchObject({ created: false, routed: true });
    expect(routed.lead?.status).toBe("inbox");
    expect(store.listLeads()).toHaveLength(1);
    expect(routed.lead?.meta.capture_route_request).toMatchObject({ requested_target_type: "follow_up" });
  });

  it("preserves capture input mode and source refs in inbound raw payload", async () => {
    const store = makeStore();
    const capture = new CaptureIngestionService(store);

    const result = await capture.ingestEvent({
      source_type: "agent:codex",
      source_id: "codex-session-1",
      input_mode: "push_api",
      sender: "Codex",
      body: "Turn this agent finding into a follow-up.",
      dedupe_key: "codex:session-1:item-1",
      source_ref: {
        provider: "codex",
        conversation_id: "session-1",
        message_id: "item-1",
        timestamp: "2026-05-25T12:00:00.000Z"
      },
      route: {
        route_mode: "capture",
        requested_target_type: "follow_up",
        review_policy: "inbox_first"
      }
    });

    expect(result).toMatchObject({ created: true, routed: false });
    expect(result.inbound.raw_payload).toMatchObject({
      capture_protocol_version: "capture-v1",
      capture_input_mode: "push_api",
      capture_source_ref: {
        provider: "codex",
        conversation_id: "session-1",
        message_id: "item-1"
      },
      capture_route_request: {
        requested_target_type: "follow_up",
        review_policy: "inbox_first"
      }
    });
  });
});
