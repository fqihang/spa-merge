import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-brain-agent-store-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("Brain agent store", () => {
  it("materializes built-in Souls, skills, and default SPA Agent", () => {
    const store = makeStore();
    const souls = store.listBrainSouls();
    const skills = store.listBrainSkills();
    const agents = store.listBrainAgents();

    expect(souls.map((soul) => soul.id)).toContain("soul.spa-default");
    expect(skills.map((skill) => skill.id)).toEqual(expect.arrayContaining(["skill.ai_compile", "skill.capture"]));
    expect(agents.find((agent) => agent.id === "agent.spa-default")).toMatchObject({
      builtIn: true,
      visibility: "personal",
      soulId: "soul.spa-default"
    });
  });

  it("persists a custom personal agent and keeps built-in agents intact", () => {
    const store = makeStore();
    const created = store.saveBrainAgent({
      name: "Research Agent",
      description: "Explores local knowledge for research synthesis.",
      icon: "search",
      runtime_id: "runtime.spa-local",
      model_id: "model.default",
      soul_id: "soul.spa-default",
      instructions: "Synthesize evidence and identify open questions.",
      skill_ids: ["skill.ai_compile"],
      context_scope: { inbox: "read", topics: "read", metrics: "none", reports: "none", connectors: [] },
      run_policy: { approval: "before_write", maxRuntimeSeconds: 90, logging: "standard" },
      enabled: true
    });

    expect(created).toMatchObject({ name: "Research Agent", builtIn: false });
    expect(store.listBrainAgents().map((agent) => agent.id)).toEqual(
      expect.arrayContaining(["agent.spa-default", created.id])
    );
  });

  it("persists compile plans and agent run metadata", () => {
    const store = makeStore();
    const plan = store.saveBrainPromptCompilePlan({
      agent_id: "agent.spa-default",
      runtime_id: "runtime.spa-local",
      model_id: "model.default",
      layers: [{ kind: "soul", sourceId: "soul.spa-default", textPreview: "Use local knowledge.", version: "2026-05-25" }],
      warnings: [],
      fingerprint: "compile:fingerprint"
    });
    const run = store.createBrainAgentRun({
      agent_id: "agent.spa-default",
      runtime_id: "runtime.spa-local",
      model_id: "model.default",
      skill_ids: ["skill.ai_compile"],
      prompt_compile_plan_id: plan.id,
      prompt_fingerprint: plan.fingerprint,
      task_job_id: "task-1",
      status: "queued"
    });

    expect(store.listBrainPromptCompilePlans({ agent_id: "agent.spa-default" })[0]).toMatchObject({
      fingerprint: "compile:fingerprint"
    });
    expect(store.listBrainAgentRuns({ agent_id: "agent.spa-default" })[0]).toMatchObject({
      id: run.id,
      status: "queued"
    });
  });
});
