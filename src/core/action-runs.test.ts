import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-action-run-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("ActionRun persistence", () => {
  it("creates, updates, and lists ActionRuns by newest first", () => {
    const store = makeStore();
    const run = store.createActionRun({
      action_key: "lead.compile",
      target_ref: "lead:one",
      agent_id: "inbox-compile-agent",
      runtime_id: "codex-cli",
      skill_ids: ["source-normalize", "modality-understand"],
      input_summary: "Telegram image lead"
    });

    expect(run.status).toBe("starting");
    expect(run.execution_mode).toBe("inline");
    expect(run.compact_trace).toEqual([]);

    const updated = store.updateActionRun(run.id, {
      status: "failed",
      error: "missing_vision_runtime",
      compact_trace: ["Normalize: Telegram image", "Understand: blocked by missing vision"]
    });

    expect(updated).toMatchObject({
      status: "failed",
      error: "missing_vision_runtime",
      compact_trace: ["Normalize: Telegram image", "Understand: blocked by missing vision"]
    });
    expect(store.listActionRuns({ action_key: "lead.compile" }).map((item) => item.id)).toEqual([run.id]);
  });

  it("filters by active action key and target ref", () => {
    const store = makeStore();
    const first = store.createActionRun({
      action_key: "topic.ai_highlight",
      target_ref: "topic:metrics",
      agent_id: "topic-report-editor-agent",
      runtime_id: "model-api-provider"
    });
    store.createActionRun({
      action_key: "lead.compile",
      target_ref: "lead:two",
      agent_id: "inbox-compile-agent",
      runtime_id: "codex-cli"
    });

    expect(store.listActionRuns({ action_key: "topic.ai_highlight", target_ref: "topic:metrics" })).toHaveLength(1);
    expect(store.getActionRun(first.id)?.target_ref).toBe("topic:metrics");
  });
});
