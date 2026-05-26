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
});
