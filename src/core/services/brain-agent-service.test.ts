import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { BrainRuntimeRecord } from "../../shared/types";
import { MemoryStore } from "../db";
import { BrainAgentService } from "./brain-agent-service";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-brain-agent-service-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

const chatRuntime: BrainRuntimeRecord = {
  id: "runtime.provider.custom",
  kind: "brain_provider",
  name: "Custom Provider",
  provider: "custom",
  hostId: "local",
  detectionSource: "config",
  health: "online",
  capabilities: ["chat"],
  models: [{ id: "model.custom.default", displayName: "Default", providerModelId: "default", default: true }],
  actions: ["test"],
  lastCheckedAt: "2026-05-25T00:00:00.000Z"
};

describe("BrainAgentService", () => {
  it("builds a compile preview with Soul, instructions, skills, and output contract layers", () => {
    const store = makeStore();
    const service = new BrainAgentService(store, {
      runtimeProvider: () => [chatRuntime],
      now: () => "2026-05-25T00:00:00.000Z"
    });
    const agent = store.getBrainAgent("agent.spa-default");
    expect(agent).toBeDefined();

    const plan = service.compilePreview(agent!.id);

    expect(plan.layers.map((layer) => layer.kind)).toEqual(
      expect.arrayContaining(["product_guardrail", "soul", "instruction", "skill", "output_contract"])
    );
    expect(plan.fingerprint).toMatch(/^sha256:/);
  });

  it("returns a blocking warning when a skill requires a missing capability", () => {
    const store = makeStore();
    const service = new BrainAgentService(store, {
      runtimeProvider: () => [chatRuntime],
      now: () => "2026-05-25T00:00:00.000Z"
    });
    const plan = service.compilePreview("agent.spa-default", {
      runtimeId: "runtime.provider.custom",
      skillIds: ["skill.metrics_sync"]
    });

    expect(plan.warnings).toContainEqual({
      code: "missing_runtime_capability:tool_calling",
      message: "Metrics Sync requires runtime capability tool_calling.",
      blocking: true
    });
  });
});
