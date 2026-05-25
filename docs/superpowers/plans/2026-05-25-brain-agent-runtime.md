# Brain Agent Runtime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Brain AI Runtime Registry, Agent Builder contracts, Skill Library manifests, Prompt Compile Preview, and run metadata while preserving existing Brain provider/prompt behavior.

**Architecture:** Add shared JSON-compatible contracts first, then persist agent/runtime/skill data in the existing SQLite-backed `MemoryStore`. Runtime scanning and prompt compile planning live in focused core services, exposed through `/brain/*` APIs and rendered in the existing Agent workspace without touching legacy Electron shell code.

**Tech Stack:** TypeScript, React, Express, Zod, better-sqlite3, Vitest, Wails shell boundary scripts.

---

## Scope Check

This plan implements one coherent feature area: Brain AI as an agent control plane. It does touch shared contracts, persistence, services, APIs, and UI, but each task produces independently testable behavior. Workspace agents, remote runtimes, runtime installation, marketplace skills, and deep Claude/Codex/Cursor session control are outside this plan.

## File Structure

- Create `src/shared/brain-agent-runtime.ts`: shared contracts, constants, and built-in skill/Soul definitions.
- Modify `src/shared/types.ts`: re-export Brain runtime contracts so existing import patterns remain available.
- Modify `src/renderer/types.ts`: expose the new shared types to renderer modules.
- Create `src/shared/brain-agent-runtime.test.ts`: contract and manifest invariants.
- Modify `src/core/db.ts`: SQLite tables and store methods for agents, Souls, runtime scan snapshots, compile plans, and agent runs.
- Create `src/core/brain-agent-store.test.ts`: persistence and default materialization tests.
- Create `src/core/services/brain-runtime-registry.ts`: runtime detection and compatibility validation helpers.
- Create `src/core/services/brain-runtime-registry.test.ts`: provider, SPA local, CLI, app presence, and timeout detection tests.
- Create `src/core/services/brain-agent-service.ts`: default SPA Agent materialization, skill lookup, compile preview, and AgentRun creation.
- Create `src/core/services/brain-agent-service.test.ts`: compile preview and warning tests.
- Modify `src/core/server.ts`: Zod schemas and `/brain/runtimes`, `/brain/agents`, `/brain/skills`, `/brain/prompt-packs`, `/brain/agent-runs` routes.
- Create `src/core/brain-agent-api.test.ts`: API route tests.
- Modify `src/renderer/api.ts`: client wrappers for new Brain APIs.
- Modify `src/renderer/app-constants.ts`: product skill display metadata if the UI needs local labels.
- Create `src/renderer/features/agent/brain-workspace.tsx`: Runtimes, Agents, Skills, Prompt Packs UI.
- Modify `src/renderer/features/agent/agent-workspace.tsx`: replace the old inline `BrainPanel` with the new Brain workspace while preserving provider/prompt editing under Prompt Packs.
- Modify `src/renderer/styles.css`: layout and state styles for the Brain workbench.
- Create `src/renderer/features/agent/brain-workspace.test.tsx`: renderer state and compatibility warning tests.
- Modify `prd/change-log.md`: record implementation completion when tasks land.

## Task 1: Shared Contracts And Built-In Manifests

**Files:**
- Create: `src/shared/brain-agent-runtime.ts`
- Modify: `src/shared/types.ts`
- Modify: `src/renderer/types.ts`
- Test: `src/shared/brain-agent-runtime.test.ts`

- [ ] **Step 1: Write the failing contract test**

Create `src/shared/brain-agent-runtime.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  builtInBrainProductSkills,
  builtInBrainSouls,
  brainRuntimeCapabilities,
  createDefaultSpaAgent,
  isRuntimeCapability
} from "./brain-agent-runtime";

describe("brain agent runtime contracts", () => {
  it("defines stable runtime capabilities and rejects unknown values", () => {
    expect(isRuntimeCapability("vision")).toBe(true);
    expect(isRuntimeCapability("private_session_scrape")).toBe(false);
    expect(brainRuntimeCapabilities).toContain("tool_calling");
  });

  it("ships product skills backed by prompt functions", () => {
    const aiCompile = builtInBrainProductSkills.find((skill) => skill.id === "skill.ai_compile");
    expect(aiCompile).toMatchObject({
      kind: "product_skill",
      source: "built_in",
      approval: "before_write"
    });
    expect(aiCompile?.promptFunctionKeys).toEqual(
      expect.arrayContaining(["lead_triage", "lead_distribution_compile", "follow_up_compile", "idea_compile"])
    );
  });

  it("materializes the default SPA Agent using built-in Soul and AI Compile skills", () => {
    const agent = createDefaultSpaAgent("runtime.spa-local", "model.default");
    expect(agent).toMatchObject({
      id: "agent.spa-default",
      builtIn: true,
      visibility: "personal",
      runtimeId: "runtime.spa-local",
      modelId: "model.default",
      soulId: "soul.spa-default"
    });
    expect(agent.skillIds).toEqual(expect.arrayContaining(["skill.ai_compile", "skill.capture"]));
  });
});
```

- [ ] **Step 2: Run the contract test and verify it fails**

Run:

```bash
npx vitest run src/shared/brain-agent-runtime.test.ts
```

Expected: FAIL because `src/shared/brain-agent-runtime.ts` does not exist.

- [ ] **Step 3: Add shared Brain runtime contracts and built-ins**

Create `src/shared/brain-agent-runtime.ts`:

```ts
import type { BrainPromptKey, BrainProvider } from "./types";

export const brainRuntimeCapabilities = [
  "chat",
  "vision",
  "tool_calling",
  "structured_output",
  "streaming",
  "filesystem",
  "browser",
  "coding",
  "mcp",
  "long_context",
  "background_tasks",
  "local_only"
] as const;

export type BrainRuntimeCapability = (typeof brainRuntimeCapabilities)[number];

export function isRuntimeCapability(value: string): value is BrainRuntimeCapability {
  return (brainRuntimeCapabilities as readonly string[]).includes(value);
}

export type BrainRuntimeKind = "spa_local" | "brain_provider" | "desktop_agent" | "mcp_runtime";
export type BrainRuntimeProvider = BrainProvider | "claude" | "codex" | "cursor";
export type BrainRuntimeDetectionSource = "config" | "wails" | "cli" | "app" | "manifest" | "manual";
export type BrainRuntimeHealth = "online" | "offline" | "degraded" | "not_configured" | "error";
export type BrainRuntimeAction = "test" | "view_logs" | "rescan" | "enable" | "disable" | "restart" | "stop";

export interface BrainRuntimeModel {
  id: string;
  displayName: string;
  providerModelId: string;
  default?: boolean;
  contextWindow?: number;
  capabilities?: BrainRuntimeCapability[];
}

export interface BrainRuntimeRecord {
  id: string;
  kind: BrainRuntimeKind;
  name: string;
  provider?: BrainRuntimeProvider;
  hostId: string;
  detectionSource: BrainRuntimeDetectionSource;
  health: BrainRuntimeHealth;
  capabilities: BrainRuntimeCapability[];
  models: BrainRuntimeModel[];
  version?: string;
  workload?: { activeRuns: number; status: "idle" | "busy" | "unknown" };
  actions: BrainRuntimeAction[];
  lastCheckedAt: string;
  errorCode?: string;
  errorMessage?: string;
}

export type BrainAgentVisibility = "personal";

export interface BrainAgentContextScope {
  inbox: "none" | "read";
  topics: "none" | "read";
  metrics: "none" | "read" | "read_write";
  reports: "none" | "read" | "read_write";
  connectors: Array<{ connectorId: string; mode: "none" | "read" }>;
}

export interface BrainAgentRunPolicy {
  approval: "none" | "before_external_action" | "before_write" | "always";
  maxRuntimeSeconds?: number;
  logging: "minimal" | "standard" | "debug";
}

export interface BrainAgentRecord {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  visibility: BrainAgentVisibility;
  runtimeId: string;
  modelId?: string;
  soulId: string;
  instructions: string;
  skillIds: string[];
  contextScope: BrainAgentContextScope;
  runPolicy: BrainAgentRunPolicy;
  enabled: boolean;
  builtIn?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BrainSoulRecord {
  id: string;
  name: string;
  description: string;
  prompt: string;
  source: "built_in" | "local_custom" | "workspace";
  version: string;
  createdAt: string;
  updatedAt: string;
}

export interface BrainSkillPermission {
  resource: "inbox" | "topic" | "metric" | "report" | "connector" | "filesystem" | "browser";
  access: "read" | "write" | "execute";
}

export type BrainSkillTrigger = "manual" | "capture_event" | "schedule" | "connector_event" | "api" | "mcp" | "chat_command";

export interface BrainSkillManifest {
  id: string;
  name: string;
  kind: "product_skill" | "prompt_function";
  description: string;
  requiredCapabilities: BrainRuntimeCapability[];
  promptFunctionKeys: BrainPromptKey[];
  tools: string[];
  permissions: BrainSkillPermission[];
  approval: BrainAgentRunPolicy["approval"];
  triggers: BrainSkillTrigger[];
  source: "built_in" | "local_custom" | "workspace";
  version: string;
}

export interface BrainPromptCompileLayer {
  kind: "product_guardrail" | "soul" | "instruction" | "skill" | "runtime_constraint" | "context" | "output_contract";
  sourceId: string;
  textPreview: string;
  version?: string;
}

export interface BrainPromptCompileWarning {
  code: string;
  message: string;
  blocking: boolean;
}

export interface BrainPromptCompilePlan {
  id: string;
  agentId: string;
  runtimeId: string;
  modelId?: string;
  layers: BrainPromptCompileLayer[];
  warnings: BrainPromptCompileWarning[];
  fingerprint: string;
  createdAt: string;
}

export interface BrainAgentRunRecord {
  id: string;
  agentId: string;
  runtimeId: string;
  modelId?: string;
  skillIds: string[];
  promptCompilePlanId: string;
  promptFingerprint: string;
  taskJobId?: string;
  status: "queued" | "running" | "succeeded" | "failed" | "canceled";
  errorCode?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export const builtInBrainSouls: BrainSoulRecord[] = [
  {
    id: "soul.spa-default",
    name: "SPA Default Soul",
    description: "Local-first personal work intelligence assistant grounded in user-owned knowledge.",
    prompt:
      "You are SPA, a local-first personal work intelligence assistant. Preserve source truth, separate evidence from inference, respect configured privacy boundaries, and help turn captured work signals into reviewable knowledge.",
    source: "built_in",
    version: "2026-05-25",
    createdAt: "2026-05-25T00:00:00.000Z",
    updatedAt: "2026-05-25T00:00:00.000Z"
  }
];

export const builtInBrainProductSkills: BrainSkillManifest[] = [
  {
    id: "skill.ai_compile",
    name: "AI Compile",
    kind: "product_skill",
    description: "Turn raw Leads into reviewable follow-up, badcase, goodcase, idea, or insight artifacts.",
    requiredCapabilities: ["chat", "structured_output"],
    promptFunctionKeys: ["lead_triage", "lead_distribution_compile", "follow_up_compile", "badcase_compile", "goodcase_compile", "idea_compile", "verification_compile"],
    tools: ["spa.leads", "spa.threads"],
    permissions: [
      { resource: "inbox", access: "read" },
      { resource: "inbox", access: "write" }
    ],
    approval: "before_write",
    triggers: ["manual", "capture_event", "api", "mcp"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.capture",
    name: "Capture",
    kind: "product_skill",
    description: "Accept explicit capture events and preserve provenance before optional AI Compile.",
    requiredCapabilities: ["chat"],
    promptFunctionKeys: ["clipboard_judge", "lead_triage"],
    tools: ["spa.capture", "spa.leads"],
    permissions: [{ resource: "inbox", access: "write" }],
    approval: "none",
    triggers: ["capture_event", "api", "mcp"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.topic_prep",
    name: "Topic Prep",
    kind: "product_skill",
    description: "Prepare Topic-ready signals and report material without creating Topics automatically.",
    requiredCapabilities: ["chat", "structured_output"],
    promptFunctionKeys: ["lead_distribution_compile", "merge_knowledge"],
    tools: ["spa.topics", "spa.merge_portal"],
    permissions: [{ resource: "topic", access: "read" }],
    approval: "before_external_action",
    triggers: ["manual", "api", "mcp"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.metrics_sync",
    name: "Metrics Sync",
    kind: "product_skill",
    description: "Read or update Metrics through the permission-checked Metrics APIs.",
    requiredCapabilities: ["tool_calling"],
    promptFunctionKeys: [],
    tools: ["metrics_query", "metric_set_read", "metric_value_update"],
    permissions: [
      { resource: "metric", access: "read" },
      { resource: "metric", access: "write" }
    ],
    approval: "before_write",
    triggers: ["manual", "api", "mcp"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.report_draft",
    name: "Report Draft",
    kind: "product_skill",
    description: "Draft reports from selected local evidence and Topic context.",
    requiredCapabilities: ["chat", "structured_output"],
    promptFunctionKeys: ["weekly_draft"],
    tools: ["spa.reports"],
    permissions: [
      { resource: "report", access: "read" },
      { resource: "report", access: "write" }
    ],
    approval: "before_write",
    triggers: ["manual", "schedule"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.spa_session_capture",
    name: "SPA Session Capture",
    kind: "product_skill",
    description: "Let coding agents explicitly send selected session points into SPA Inbox.",
    requiredCapabilities: ["mcp"],
    promptFunctionKeys: ["lead_triage"],
    tools: ["capture_lead", "capture_memory"],
    permissions: [{ resource: "inbox", access: "write" }],
    approval: "none",
    triggers: ["mcp", "api"],
    source: "built_in",
    version: "2026-05-25"
  }
];

export function createDefaultSpaAgent(runtimeId: string, modelId?: string, now = "2026-05-25T00:00:00.000Z"): BrainAgentRecord {
  return {
    id: "agent.spa-default",
    name: "SPA Agent",
    description: "Default local-first personal assistant for capture, compile, review, and report workflows.",
    icon: "brain",
    visibility: "personal",
    runtimeId,
    modelId,
    soulId: "soul.spa-default",
    instructions: "Use SPA's configured local knowledge, prompts, and product rules to help the user compile and review work signals.",
    skillIds: ["skill.ai_compile", "skill.capture", "skill.topic_prep", "skill.report_draft"],
    contextScope: {
      inbox: "read",
      topics: "read",
      metrics: "read",
      reports: "read_write",
      connectors: []
    },
    runPolicy: {
      approval: "before_write",
      maxRuntimeSeconds: 120,
      logging: "standard"
    },
    enabled: true,
    builtIn: true,
    createdAt: now,
    updatedAt: now
  };
}
```

- [ ] **Step 4: Export the shared contracts from existing barrels**

Add this line near the bottom of `src/shared/types.ts`:

```ts
export * from "./brain-agent-runtime";
```

Add the new Brain runtime types to `src/renderer/types.ts` by importing and exporting them from `../../shared/types` in the same style as existing shared renderer types:

```ts
  BrainAgentRecord,
  BrainAgentRunRecord,
  BrainPromptCompilePlan,
  BrainPromptCompileWarning,
  BrainRuntimeCapability,
  BrainRuntimeRecord,
  BrainSkillManifest,
  BrainSoulRecord,
```

- [ ] **Step 5: Run the contract test**

Run:

```bash
npx vitest run src/shared/brain-agent-runtime.test.ts
```

Expected: PASS.

- [ ] **Step 6: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit Task 1**

```bash
git add src/shared/brain-agent-runtime.ts src/shared/brain-agent-runtime.test.ts src/shared/types.ts src/renderer/types.ts
git commit -m "feat: add Brain agent runtime contracts"
```

## Task 2: Store Persistence And Default SPA Agent Materialization

**Files:**
- Modify: `src/core/db.ts`
- Test: `src/core/brain-agent-store.test.ts`

- [ ] **Step 1: Write the failing store tests**

Create `src/core/brain-agent-store.test.ts`:

```ts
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
    expect(store.listBrainAgents().map((agent) => agent.id)).toEqual(expect.arrayContaining(["agent.spa-default", created.id]));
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

    expect(store.listBrainPromptCompilePlans({ agent_id: "agent.spa-default" })[0]).toMatchObject({ fingerprint: "compile:fingerprint" });
    expect(store.listBrainAgentRuns({ agent_id: "agent.spa-default" })[0]).toMatchObject({ id: run.id, status: "queued" });
  });
});
```

- [ ] **Step 2: Run the store test and verify it fails**

Run:

```bash
npx vitest run src/core/brain-agent-store.test.ts
```

Expected: FAIL because `MemoryStore` does not have Brain agent methods.

- [ ] **Step 3: Add imports to `src/core/db.ts`**

Add these types and built-ins to the existing import blocks:

```ts
  BrainAgentRecord,
  BrainAgentRunRecord,
  BrainPromptCompileLayer,
  BrainPromptCompileWarning,
  BrainPromptCompilePlan,
  BrainSkillManifest,
  BrainSoulRecord,
  builtInBrainProductSkills,
  builtInBrainSouls,
  createDefaultSpaAgent,
```

- [ ] **Step 4: Add SQLite tables in `initialize()`**

Inside the schema setup in `src/core/db.ts`, add:

```sql
      CREATE TABLE IF NOT EXISTS brain_souls (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        prompt TEXT NOT NULL,
        source TEXT NOT NULL,
        version TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_skills (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        required_capabilities_json TEXT NOT NULL DEFAULT '[]',
        prompt_function_keys_json TEXT NOT NULL DEFAULT '[]',
        tools_json TEXT NOT NULL DEFAULT '[]',
        permissions_json TEXT NOT NULL DEFAULT '[]',
        approval TEXT NOT NULL,
        triggers_json TEXT NOT NULL DEFAULT '[]',
        source TEXT NOT NULL,
        version TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_agents (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '',
        visibility TEXT NOT NULL,
        runtime_id TEXT NOT NULL,
        model_id TEXT,
        soul_id TEXT NOT NULL,
        instructions TEXT NOT NULL DEFAULT '',
        skill_ids_json TEXT NOT NULL DEFAULT '[]',
        context_scope_json TEXT NOT NULL DEFAULT '{}',
        run_policy_json TEXT NOT NULL DEFAULT '{}',
        enabled INTEGER NOT NULL DEFAULT 1,
        built_in INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_prompt_compile_plans (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        runtime_id TEXT NOT NULL,
        model_id TEXT,
        layers_json TEXT NOT NULL DEFAULT '[]',
        warnings_json TEXT NOT NULL DEFAULT '[]',
        fingerprint TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_agent_runs (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        runtime_id TEXT NOT NULL,
        model_id TEXT,
        skill_ids_json TEXT NOT NULL DEFAULT '[]',
        prompt_compile_plan_id TEXT NOT NULL,
        prompt_fingerprint TEXT NOT NULL,
        task_job_id TEXT,
        status TEXT NOT NULL,
        error_code TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
```

- [ ] **Step 5: Seed built-ins after schema initialization**

At the end of the `MemoryStore` initialization path, call:

```ts
this.ensureBrainBuiltIns();
```

Add this method to `MemoryStore`:

```ts
private ensureBrainBuiltIns(): void {
  const now = new Date().toISOString();
  const saveSoul = this.db.prepare(
    `INSERT INTO brain_souls (id, name, description, prompt, source, version, created_at, updated_at)
     VALUES (@id, @name, @description, @prompt, @source, @version, @created_at, @updated_at)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       prompt = excluded.prompt,
       source = excluded.source,
       version = excluded.version,
       updated_at = excluded.updated_at`
  );
  const saveSkill = this.db.prepare(
    `INSERT INTO brain_skills (
      id, name, kind, description, required_capabilities_json, prompt_function_keys_json,
      tools_json, permissions_json, approval, triggers_json, source, version
    ) VALUES (
      @id, @name, @kind, @description, @required_capabilities_json, @prompt_function_keys_json,
      @tools_json, @permissions_json, @approval, @triggers_json, @source, @version
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      kind = excluded.kind,
      description = excluded.description,
      required_capabilities_json = excluded.required_capabilities_json,
      prompt_function_keys_json = excluded.prompt_function_keys_json,
      tools_json = excluded.tools_json,
      permissions_json = excluded.permissions_json,
      approval = excluded.approval,
      triggers_json = excluded.triggers_json,
      source = excluded.source,
      version = excluded.version`
  );

  for (const soul of builtInBrainSouls) {
    saveSoul.run({ ...soul, created_at: soul.createdAt, updated_at: now });
  }
  for (const skill of builtInBrainProductSkills) {
    saveSkill.run({
      ...skill,
      required_capabilities_json: JSON.stringify(skill.requiredCapabilities),
      prompt_function_keys_json: JSON.stringify(skill.promptFunctionKeys),
      tools_json: JSON.stringify(skill.tools),
      permissions_json: JSON.stringify(skill.permissions),
      triggers_json: JSON.stringify(skill.triggers)
    });
  }
  if (!this.db.prepare("SELECT id FROM brain_agents WHERE id = ?").get("agent.spa-default")) {
    const defaultAgent = createDefaultSpaAgent("runtime.spa-local", "model.default", now);
    this.insertBrainAgent(defaultAgent);
  }
}
```

- [ ] **Step 6: Add store methods and hydration helpers**

Add these public methods to `MemoryStore`:

```ts
listBrainSouls(): BrainSoulRecord[] {
  return (this.db.prepare("SELECT * FROM brain_souls ORDER BY source, name").all() as BrainSoulRow[]).map(hydrateBrainSoul);
}

listBrainSkills(): BrainSkillManifest[] {
  return (this.db.prepare("SELECT * FROM brain_skills ORDER BY kind, name").all() as BrainSkillRow[]).map(hydrateBrainSkill);
}

listBrainAgents(): BrainAgentRecord[] {
  return (this.db.prepare("SELECT * FROM brain_agents ORDER BY built_in DESC, updated_at DESC").all() as BrainAgentRow[]).map(hydrateBrainAgent);
}

getBrainAgent(id: string): BrainAgentRecord | undefined {
  const row = this.db.prepare("SELECT * FROM brain_agents WHERE id = ?").get(id) as BrainAgentRow | undefined;
  return row ? hydrateBrainAgent(row) : undefined;
}

saveBrainAgent(input: {
  id?: string;
  name: string;
  description?: string;
  icon?: string;
  runtime_id: string;
  model_id?: string;
  soul_id: string;
  instructions: string;
  skill_ids: string[];
  context_scope: BrainAgentRecord["contextScope"];
  run_policy: BrainAgentRecord["runPolicy"];
  enabled: boolean;
}): BrainAgentRecord {
  const now = new Date().toISOString();
  const agent: BrainAgentRecord = {
    id: input.id ?? randomUUID(),
    name: input.name.trim(),
    description: input.description?.trim(),
    icon: input.icon?.trim(),
    visibility: "personal",
    runtimeId: input.runtime_id,
    modelId: input.model_id,
    soulId: input.soul_id,
    instructions: input.instructions,
    skillIds: input.skill_ids,
    contextScope: input.context_scope,
    runPolicy: input.run_policy,
    enabled: input.enabled,
    builtIn: false,
    createdAt: now,
    updatedAt: now
  };
  this.insertBrainAgent(agent);
  return agent;
}

saveBrainPromptCompilePlan(input: {
  agent_id: string;
  runtime_id: string;
  model_id?: string;
  layers: BrainPromptCompileLayer[];
  warnings: BrainPromptCompileWarning[];
  fingerprint: string;
}): BrainPromptCompilePlan {
  const plan: BrainPromptCompilePlan = {
    id: randomUUID(),
    agentId: input.agent_id,
    runtimeId: input.runtime_id,
    modelId: input.model_id,
    layers: input.layers,
    warnings: input.warnings,
    fingerprint: input.fingerprint,
    createdAt: new Date().toISOString()
  };
  this.db.prepare(
    `INSERT INTO brain_prompt_compile_plans (id, agent_id, runtime_id, model_id, layers_json, warnings_json, fingerprint, created_at)
     VALUES (@id, @agent_id, @runtime_id, @model_id, @layers_json, @warnings_json, @fingerprint, @created_at)`
  ).run({
    id: plan.id,
    agent_id: plan.agentId,
    runtime_id: plan.runtimeId,
    model_id: plan.modelId,
    layers_json: JSON.stringify(plan.layers),
    warnings_json: JSON.stringify(plan.warnings),
    fingerprint: plan.fingerprint,
    created_at: plan.createdAt
  });
  return plan;
}

listBrainPromptCompilePlans(filters: { agent_id?: string } = {}): BrainPromptCompilePlan[] {
  const rows = filters.agent_id
    ? (this.db.prepare("SELECT * FROM brain_prompt_compile_plans WHERE agent_id = ? ORDER BY created_at DESC").all(filters.agent_id) as BrainPromptCompilePlanRow[])
    : (this.db.prepare("SELECT * FROM brain_prompt_compile_plans ORDER BY created_at DESC").all() as BrainPromptCompilePlanRow[]);
  return rows.map(hydrateBrainPromptCompilePlan);
}

createBrainAgentRun(input: {
  agent_id: string;
  runtime_id: string;
  model_id?: string;
  skill_ids: string[];
  prompt_compile_plan_id: string;
  prompt_fingerprint: string;
  task_job_id?: string;
  status: BrainAgentRunRecord["status"];
  error_code?: string;
  error_message?: string;
}): BrainAgentRunRecord {
  const now = new Date().toISOString();
  const run: BrainAgentRunRecord = {
    id: randomUUID(),
    agentId: input.agent_id,
    runtimeId: input.runtime_id,
    modelId: input.model_id,
    skillIds: input.skill_ids,
    promptCompilePlanId: input.prompt_compile_plan_id,
    promptFingerprint: input.prompt_fingerprint,
    taskJobId: input.task_job_id,
    status: input.status,
    errorCode: input.error_code,
    errorMessage: input.error_message,
    createdAt: now,
    updatedAt: now
  };
  this.db.prepare(
    `INSERT INTO brain_agent_runs (
      id, agent_id, runtime_id, model_id, skill_ids_json, prompt_compile_plan_id,
      prompt_fingerprint, task_job_id, status, error_code, error_message, created_at, updated_at
    ) VALUES (
      @id, @agent_id, @runtime_id, @model_id, @skill_ids_json, @prompt_compile_plan_id,
      @prompt_fingerprint, @task_job_id, @status, @error_code, @error_message, @created_at, @updated_at
    )`
  ).run({
    id: run.id,
    agent_id: run.agentId,
    runtime_id: run.runtimeId,
    model_id: run.modelId,
    skill_ids_json: JSON.stringify(run.skillIds),
    prompt_compile_plan_id: run.promptCompilePlanId,
    prompt_fingerprint: run.promptFingerprint,
    task_job_id: run.taskJobId,
    status: run.status,
    error_code: run.errorCode,
    error_message: run.errorMessage,
    created_at: run.createdAt,
    updated_at: run.updatedAt
  });
  return run;
}

listBrainAgentRuns(filters: { agent_id?: string; runtime_id?: string } = {}): BrainAgentRunRecord[] {
  const rows = this.db
    .prepare(
      `SELECT * FROM brain_agent_runs
       WHERE (@agent_id IS NULL OR agent_id = @agent_id)
         AND (@runtime_id IS NULL OR runtime_id = @runtime_id)
       ORDER BY created_at DESC`
    )
    .all({ agent_id: filters.agent_id ?? null, runtime_id: filters.runtime_id ?? null }) as BrainAgentRunRow[];
  return rows.map(hydrateBrainAgentRun);
}

private insertBrainAgent(agent: BrainAgentRecord): void {
  this.db.prepare(
    `INSERT INTO brain_agents (
      id, name, description, icon, visibility, runtime_id, model_id, soul_id, instructions,
      skill_ids_json, context_scope_json, run_policy_json, enabled, built_in, created_at, updated_at
    ) VALUES (
      @id, @name, @description, @icon, @visibility, @runtime_id, @model_id, @soul_id, @instructions,
      @skill_ids_json, @context_scope_json, @run_policy_json, @enabled, @built_in, @created_at, @updated_at
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      icon = excluded.icon,
      runtime_id = excluded.runtime_id,
      model_id = excluded.model_id,
      soul_id = excluded.soul_id,
      instructions = excluded.instructions,
      skill_ids_json = excluded.skill_ids_json,
      context_scope_json = excluded.context_scope_json,
      run_policy_json = excluded.run_policy_json,
      enabled = excluded.enabled,
      updated_at = excluded.updated_at`
  ).run({
    id: agent.id,
    name: agent.name,
    description: agent.description ?? "",
    icon: agent.icon ?? "",
    visibility: agent.visibility,
    runtime_id: agent.runtimeId,
    model_id: agent.modelId,
    soul_id: agent.soulId,
    instructions: agent.instructions,
    skill_ids_json: JSON.stringify(agent.skillIds),
    context_scope_json: JSON.stringify(agent.contextScope),
    run_policy_json: JSON.stringify(agent.runPolicy),
    enabled: agent.enabled ? 1 : 0,
    built_in: agent.builtIn ? 1 : 0,
    created_at: agent.createdAt,
    updated_at: agent.updatedAt
  });
}
```

Add these row types and hydration helpers near the other row helpers in `src/core/db.ts`:

```ts
interface BrainSoulRow {
  id: string;
  name: string;
  description: string;
  prompt: string;
  source: BrainSoulRecord["source"];
  version: string;
  created_at: string;
  updated_at: string;
}

interface BrainSkillRow {
  id: string;
  name: string;
  kind: BrainSkillManifest["kind"];
  description: string;
  required_capabilities_json: string;
  prompt_function_keys_json: string;
  tools_json: string;
  permissions_json: string;
  approval: BrainSkillManifest["approval"];
  triggers_json: string;
  source: BrainSkillManifest["source"];
  version: string;
}

interface BrainAgentRow {
  id: string;
  name: string;
  description: string;
  icon: string;
  visibility: BrainAgentRecord["visibility"];
  runtime_id: string;
  model_id?: string;
  soul_id: string;
  instructions: string;
  skill_ids_json: string;
  context_scope_json: string;
  run_policy_json: string;
  enabled: number;
  built_in: number;
  created_at: string;
  updated_at: string;
}

interface BrainPromptCompilePlanRow {
  id: string;
  agent_id: string;
  runtime_id: string;
  model_id?: string;
  layers_json: string;
  warnings_json: string;
  fingerprint: string;
  created_at: string;
}

interface BrainAgentRunRow {
  id: string;
  agent_id: string;
  runtime_id: string;
  model_id?: string;
  skill_ids_json: string;
  prompt_compile_plan_id: string;
  prompt_fingerprint: string;
  task_job_id?: string;
  status: BrainAgentRunRecord["status"];
  error_code?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
}

function hydrateBrainSoul(row: BrainSoulRow): BrainSoulRecord {
  return { id: row.id, name: row.name, description: row.description, prompt: row.prompt, source: row.source, version: row.version, createdAt: row.created_at, updatedAt: row.updated_at };
}

function hydrateBrainSkill(row: BrainSkillRow): BrainSkillManifest {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    description: row.description,
    requiredCapabilities: readJson(row.required_capabilities_json, []),
    promptFunctionKeys: readJson(row.prompt_function_keys_json, []),
    tools: readJson(row.tools_json, []),
    permissions: readJson(row.permissions_json, []),
    approval: row.approval,
    triggers: readJson(row.triggers_json, []),
    source: row.source,
    version: row.version
  };
}

function hydrateBrainAgent(row: BrainAgentRow): BrainAgentRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description || undefined,
    icon: row.icon || undefined,
    visibility: row.visibility,
    runtimeId: row.runtime_id,
    modelId: row.model_id || undefined,
    soulId: row.soul_id,
    instructions: row.instructions,
    skillIds: readJson(row.skill_ids_json, []),
    contextScope: readJson(row.context_scope_json, { inbox: "none", topics: "none", metrics: "none", reports: "none", connectors: [] }),
    runPolicy: readJson(row.run_policy_json, { approval: "before_write", logging: "standard" }),
    enabled: Boolean(row.enabled),
    builtIn: Boolean(row.built_in),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function hydrateBrainPromptCompilePlan(row: BrainPromptCompilePlanRow): BrainPromptCompilePlan {
  return {
    id: row.id,
    agentId: row.agent_id,
    runtimeId: row.runtime_id,
    modelId: row.model_id || undefined,
    layers: readJson(row.layers_json, []),
    warnings: readJson(row.warnings_json, []),
    fingerprint: row.fingerprint,
    createdAt: row.created_at
  };
}

function hydrateBrainAgentRun(row: BrainAgentRunRow): BrainAgentRunRecord {
  return {
    id: row.id,
    agentId: row.agent_id,
    runtimeId: row.runtime_id,
    modelId: row.model_id || undefined,
    skillIds: readJson(row.skill_ids_json, []),
    promptCompilePlanId: row.prompt_compile_plan_id,
    promptFingerprint: row.prompt_fingerprint,
    taskJobId: row.task_job_id || undefined,
    status: row.status,
    errorCode: row.error_code || undefined,
    errorMessage: row.error_message || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function readJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
```

- [ ] **Step 7: Run the store test**

Run:

```bash
npx vitest run src/core/brain-agent-store.test.ts
```

Expected: PASS.

- [ ] **Step 8: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 9: Commit Task 2**

```bash
git add src/core/db.ts src/core/brain-agent-store.test.ts
git commit -m "feat: persist Brain agents and skills"
```

## Task 3: Runtime Registry Service And Safe Detectors

**Files:**
- Create: `src/core/services/brain-runtime-registry.ts`
- Test: `src/core/services/brain-runtime-registry.test.ts`

- [ ] **Step 1: Write failing runtime registry tests**

Create `src/core/services/brain-runtime-registry.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { BrainRuntimeRegistry } from "./brain-runtime-registry";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function makeStore(): { dir: string; store: MemoryStore } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-brain-runtime-test-"));
  return { dir, store: new MemoryStore(path.join(dir, "spa.sqlite")) };
}

describe("BrainRuntimeRegistry", () => {
  it("exposes SPA local runtime and configured provider runtime", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainConfig({ openai: { base_url: "https://api.openai.com/v1", model: "gpt-5-mini", api_key: "sk-test", enabled: true } });
      const registry = new BrainRuntimeRegistry(store, {
        now: () => "2026-05-25T00:00:00.000Z",
        runCommand: async () => ({ ok: false, stdout: "", stderr: "", code: 127 }),
        appExists: () => false
      });
      const runtimes = await registry.scan();
      expect(runtimes.map((runtime) => runtime.id)).toEqual(expect.arrayContaining(["runtime.spa-local", "runtime.provider.openai"]));
      expect(runtimes.find((runtime) => runtime.id === "runtime.provider.openai")).toMatchObject({ health: "online", provider: "openai" });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("marks CLI runtime online when the command responds", async () => {
    const { dir, store } = makeStore();
    try {
      const registry = new BrainRuntimeRegistry(store, {
        now: () => "2026-05-25T00:00:00.000Z",
        runCommand: async (command) => ({ ok: command === "claude", stdout: "1.2.3", stderr: "", code: command === "claude" ? 0 : 127 }),
        appExists: () => false
      });
      const runtimes = await registry.scan();
      expect(runtimes.find((runtime) => runtime.id === "runtime.desktop.claude")).toMatchObject({
        health: "online",
        version: "1.2.3",
        detectionSource: "cli"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("marks app-only runtime as not configured", async () => {
    const { dir, store } = makeStore();
    try {
      const registry = new BrainRuntimeRegistry(store, {
        now: () => "2026-05-25T00:00:00.000Z",
        runCommand: async () => ({ ok: false, stdout: "", stderr: "", code: 127 }),
        appExists: (name) => name === "Cursor"
      });
      const runtimes = await registry.scan();
      expect(runtimes.find((runtime) => runtime.id === "runtime.desktop.cursor")).toMatchObject({
        health: "not_configured",
        errorCode: "cli_not_found"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
```

- [ ] **Step 2: Run the runtime registry test and verify it fails**

Run:

```bash
npx vitest run src/core/services/brain-runtime-registry.test.ts
```

Expected: FAIL because `BrainRuntimeRegistry` does not exist.

- [ ] **Step 3: Implement the runtime registry service**

Create `src/core/services/brain-runtime-registry.ts`:

```ts
import { execFile } from "node:child_process";
import fs from "node:fs";
import { promisify } from "node:util";
import type { MemoryStore } from "../db";
import type { BrainRuntimeRecord, BrainRuntimeCapability } from "../../shared/types";
import { brainProviderTypes } from "../../shared/types";

const execFileAsync = promisify(execFile);

export interface CommandResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  code: number;
}

export interface BrainRuntimeRegistryDeps {
  now?: () => string;
  runCommand?: (command: string, args: string[], timeoutMs: number) => Promise<CommandResult>;
  appExists?: (name: "Claude" | "Cursor") => boolean;
}

export class BrainRuntimeRegistry {
  private readonly now: () => string;
  private readonly runCommand: (command: string, args: string[], timeoutMs: number) => Promise<CommandResult>;
  private readonly appExists: (name: "Claude" | "Cursor") => boolean;
  private lastScan: BrainRuntimeRecord[] | undefined;

  constructor(private readonly store: MemoryStore, deps: BrainRuntimeRegistryDeps = {}) {
    this.now = deps.now ?? (() => new Date().toISOString());
    this.runCommand = deps.runCommand ?? defaultRunCommand;
    this.appExists = deps.appExists ?? defaultAppExists;
  }

  async scan(): Promise<BrainRuntimeRecord[]> {
    this.lastScan = [this.buildSpaRuntime(), ...this.buildProviderRuntimes(), ...(await this.buildDesktopRuntimes())];
    return this.lastScan;
  }

  scanCached(): BrainRuntimeRecord[] {
    return this.lastScan ?? [this.buildSpaRuntime(), ...this.buildProviderRuntimes()];
  }

  private buildSpaRuntime(): BrainRuntimeRecord {
    return {
      id: "runtime.spa-local",
      kind: "spa_local",
      name: "SPA Local Runtime",
      provider: undefined,
      hostId: "local",
      detectionSource: "wails",
      health: "online",
      capabilities: ["chat", "structured_output", "tool_calling", "mcp", "background_tasks", "local_only"],
      models: [{ id: "model.default", displayName: "Default Brain Provider", providerModelId: "default", default: true }],
      workload: { activeRuns: 0, status: "idle" },
      actions: ["test", "view_logs", "rescan"],
      lastCheckedAt: this.now()
    };
  }

  private buildProviderRuntimes(): BrainRuntimeRecord[] {
    return brainProviderTypes.map((provider) => {
      const config = this.store.getBrainProviderConfig(provider);
      const configured = Boolean(config.base_url.trim() && config.model.trim() && config.api_key.trim());
      const missing = !config.api_key.trim() ? "auth_missing" : !config.base_url.trim() ? "endpoint_unreachable" : !config.model.trim() ? "model_unavailable" : undefined;
      return {
        id: `runtime.provider.${provider}`,
        kind: "brain_provider",
        name: `${provider.toUpperCase()} Provider`,
        provider,
        hostId: "local",
        detectionSource: "config",
        health: configured ? "online" : "not_configured",
        capabilities: providerCapabilities(provider),
        models: config.model.trim()
          ? [{ id: `model.${provider}.${config.model}`, displayName: config.model, providerModelId: config.model, default: config.enabled }]
          : [],
        workload: { activeRuns: 0, status: "idle" },
        actions: ["test", "rescan", config.enabled ? "disable" : "enable"],
        lastCheckedAt: this.now(),
        errorCode: missing
      };
    });
  }

  private async buildDesktopRuntimes(): Promise<BrainRuntimeRecord[]> {
    const configs = [
      { id: "runtime.desktop.claude", name: "Claude", provider: "claude" as const, command: "claude", args: ["--version"], app: "Claude" as const, capabilities: ["chat", "filesystem", "coding", "tool_calling"] as BrainRuntimeCapability[] },
      { id: "runtime.desktop.codex", name: "Codex", provider: "codex" as const, command: "codex", args: ["--version"], app: undefined, capabilities: ["chat", "filesystem", "coding", "tool_calling", "mcp"] as BrainRuntimeCapability[] },
      { id: "runtime.desktop.cursor", name: "Cursor", provider: "cursor" as const, command: "cursor", args: ["--version"], app: "Cursor" as const, capabilities: ["chat", "filesystem", "coding"] as BrainRuntimeCapability[] }
    ];
    return Promise.all(
      configs.map(async (config) => {
        const result = await this.runCommand(config.command, config.args, 3000);
        const appPresent = config.app ? this.appExists(config.app) : false;
        const version = result.stdout.trim().split(/\s+/)[0] || undefined;
        return {
          id: config.id,
          kind: "desktop_agent",
          name: config.name,
          provider: config.provider,
          hostId: "local",
          detectionSource: result.ok ? "cli" : appPresent ? "app" : "cli",
          health: result.ok ? "online" : appPresent ? "not_configured" : "offline",
          capabilities: result.ok ? config.capabilities : [],
          models: result.ok ? [{ id: `model.${config.provider}.default`, displayName: "Default", providerModelId: "default", default: true }] : [],
          version,
          workload: { activeRuns: 0, status: "idle" },
          actions: ["test", "rescan"],
          lastCheckedAt: this.now(),
          errorCode: result.ok ? undefined : "cli_not_found"
        } satisfies BrainRuntimeRecord;
      })
    );
  }
}

function providerCapabilities(provider: string): BrainRuntimeCapability[] {
  return provider === "openai" ? ["chat", "vision", "structured_output", "streaming"] : ["chat", "structured_output", "streaming"];
}

async function defaultRunCommand(command: string, args: string[], timeoutMs: number): Promise<CommandResult> {
  try {
    const { stdout, stderr } = await execFileAsync(command, args, { timeout: timeoutMs });
    return { ok: true, stdout, stderr, code: 0 };
  } catch (error) {
    const maybe = error as { stdout?: string; stderr?: string; code?: number };
    return { ok: false, stdout: maybe.stdout ?? "", stderr: maybe.stderr ?? "", code: typeof maybe.code === "number" ? maybe.code : 1 };
  }
}

function defaultAppExists(name: "Claude" | "Cursor"): boolean {
  return fs.existsSync(`/Applications/${name}.app`);
}
```

- [ ] **Step 4: Run the runtime registry test**

Run:

```bash
npx vitest run src/core/services/brain-runtime-registry.test.ts
```

Expected: PASS.

- [ ] **Step 5: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit Task 3**

```bash
git add src/core/services/brain-runtime-registry.ts src/core/services/brain-runtime-registry.test.ts
git commit -m "feat: detect Brain runtimes"
```

## Task 4: Agent Service, Skill Compatibility, And Compile Preview

**Files:**
- Create: `src/core/services/brain-agent-service.ts`
- Test: `src/core/services/brain-agent-service.test.ts`

- [ ] **Step 1: Write failing agent service tests**

Create `src/core/services/brain-agent-service.test.ts`:

```ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { BrainAgentService } from "./brain-agent-service";
import type { BrainRuntimeRecord } from "../../shared/types";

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
    const service = new BrainAgentService(store, { runtimeProvider: () => [chatRuntime], now: () => "2026-05-25T00:00:00.000Z" });
    const agent = store.getBrainAgent("agent.spa-default");
    expect(agent).toBeDefined();

    const plan = service.compilePreview(agent!.id);

    expect(plan.layers.map((layer) => layer.kind)).toEqual(expect.arrayContaining(["product_guardrail", "soul", "instruction", "skill", "output_contract"]));
    expect(plan.fingerprint).toMatch(/^sha256:/);
  });

  it("returns a blocking warning when a skill requires a missing capability", () => {
    const store = makeStore();
    const service = new BrainAgentService(store, { runtimeProvider: () => [chatRuntime], now: () => "2026-05-25T00:00:00.000Z" });
    const plan = service.compilePreview("agent.spa-default", { runtimeId: "runtime.provider.custom", skillIds: ["skill.metrics_sync"] });

    expect(plan.warnings).toContainEqual({
      code: "missing_runtime_capability:tool_calling",
      message: "Metrics Sync requires runtime capability tool_calling.",
      blocking: true
    });
  });
});
```

- [ ] **Step 2: Run the service test and verify it fails**

Run:

```bash
npx vitest run src/core/services/brain-agent-service.test.ts
```

Expected: FAIL because `BrainAgentService` does not exist.

- [ ] **Step 3: Implement the agent service**

Create `src/core/services/brain-agent-service.ts`:

```ts
import { createHash } from "node:crypto";
import type { MemoryStore } from "../db";
import type {
  BrainAgentRecord,
  BrainPromptCompileLayer,
  BrainPromptCompilePlan,
  BrainPromptCompileWarning,
  BrainRuntimeRecord
} from "../../shared/types";

export interface BrainAgentServiceDeps {
  runtimeProvider: () => BrainRuntimeRecord[];
  now?: () => string;
}

export class BrainAgentService {
  private readonly now: () => string;

  constructor(private readonly store: MemoryStore, private readonly deps: BrainAgentServiceDeps) {
    this.now = deps.now ?? (() => new Date().toISOString());
  }

  compilePreview(
    agentId: string,
    overrides: { runtimeId?: string; modelId?: string; skillIds?: string[]; instructions?: string } = {}
  ): BrainPromptCompilePlan {
    const agent = this.store.getBrainAgent(agentId);
    if (!agent) throw new Error(`Brain agent not found: ${agentId}`);

    const runtimes = this.resolveRuntimes();
    const runtimeId = overrides.runtimeId ?? agent.runtimeId;
    const runtime = runtimes.find((item) => item.id === runtimeId);
    if (!runtime) throw new Error(`Brain runtime not found: ${runtimeId}`);

    const soul = this.store.listBrainSouls().find((item) => item.id === agent.soulId);
    if (!soul) throw new Error(`Brain Soul not found: ${agent.soulId}`);

    const skills = this.store.listBrainSkills().filter((skill) => (overrides.skillIds ?? agent.skillIds).includes(skill.id));
    const warnings = validateSkillCompatibility(runtime, skills);
    const layers: BrainPromptCompileLayer[] = [
      {
        kind: "product_guardrail",
        sourceId: "brain.guardrails.v1",
        textPreview: "Preserve source truth, separate evidence from inference, and respect local-first privacy.",
        version: "2026-05-25"
      },
      { kind: "soul", sourceId: soul.id, textPreview: soul.prompt, version: soul.version },
      { kind: "instruction", sourceId: agent.id, textPreview: overrides.instructions ?? agent.instructions },
      ...skills.map((skill) => ({
        kind: "skill" as const,
        sourceId: skill.id,
        textPreview: `${skill.name}: ${skill.description}`,
        version: skill.version
      })),
      {
        kind: "runtime_constraint",
        sourceId: runtime.id,
        textPreview: `Runtime capabilities: ${runtime.capabilities.join(", ") || "none"}.`,
        version: runtime.version
      },
      {
        kind: "output_contract",
        sourceId: "brain.output-contract.v1",
        textPreview: "Return concise, source-backed output using the selected skill's schema and warnings when context is insufficient.",
        version: "2026-05-25"
      }
    ];
    const fingerprint = fingerprintPlan({ agentId: agent.id, runtimeId: runtime.id, modelId: overrides.modelId ?? agent.modelId, layers, warnings });

    return this.store.saveBrainPromptCompilePlan({
      agent_id: agent.id,
      runtime_id: runtime.id,
      model_id: overrides.modelId ?? agent.modelId,
      layers,
      warnings,
      fingerprint
    });
  }

  private resolveRuntimes(): BrainRuntimeRecord[] {
    return this.deps.runtimeProvider();
  }
}

function validateSkillCompatibility(runtime: BrainRuntimeRecord, skills: ReturnType<MemoryStore["listBrainSkills"]>): BrainPromptCompileWarning[] {
  const warnings: BrainPromptCompileWarning[] = [];
  for (const skill of skills) {
    for (const capability of skill.requiredCapabilities) {
      if (!runtime.capabilities.includes(capability)) {
        warnings.push({
          code: `missing_runtime_capability:${capability}`,
          message: `${skill.name} requires runtime capability ${capability}.`,
          blocking: true
        });
      }
    }
  }
  return warnings;
}

function fingerprintPlan(value: unknown): string {
  return `sha256:${createHash("sha256").update(JSON.stringify(value)).digest("hex")}`;
}
```

- [ ] **Step 4: Run the agent service test**

Run:

```bash
npx vitest run src/core/services/brain-agent-service.test.ts
```

Expected: PASS.

- [ ] **Step 5: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit Task 4**

```bash
git add src/core/services/brain-agent-service.ts src/core/services/brain-agent-service.test.ts
git commit -m "feat: compile Brain agent previews"
```

## Task 5: Brain Runtime And Agent HTTP APIs

**Files:**
- Modify: `src/core/server.ts`
- Test: `src/core/brain-agent-api.test.ts`

- [ ] **Step 1: Write failing API tests**

Create `src/core/brain-agent-api.test.ts`:

```ts
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { createServer } from "./server";
import type { BrainAgentRecord, BrainPromptCompilePlan, BrainRuntimeRecord, BrainSkillManifest } from "../shared/types";

async function withBrainApi(run: (context: { baseUrl: string; store: MemoryStore }) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-brain-agent-api-test-"));
  const store = new MemoryStore(path.join(dir, "spa.sqlite"));
  const { app } = createServer(store);
  const server = await new Promise<Server>((resolve) => {
    const nextServer = app.listen(0, "127.0.0.1", () => resolve(nextServer));
  });
  const address = server.address() as AddressInfo;
  try {
    await run({ baseUrl: `http://127.0.0.1:${address.port}`, store });
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function readJson<T>(response: Response): Promise<T> {
  return response.json() as Promise<T>;
}

describe("Brain agent APIs", () => {
  it("returns runtimes, agents, and skills", async () => {
    await withBrainApi(async ({ baseUrl }) => {
      const runtimesResponse = await fetch(`${baseUrl}/brain/runtimes`);
      const agentsResponse = await fetch(`${baseUrl}/brain/agents`);
      const skillsResponse = await fetch(`${baseUrl}/brain/skills`);

      const runtimes = await readJson<BrainRuntimeRecord[]>(runtimesResponse);
      const agents = await readJson<BrainAgentRecord[]>(agentsResponse);
      const skills = await readJson<BrainSkillManifest[]>(skillsResponse);

      expect(runtimesResponse.status).toBe(200);
      expect(runtimes.map((runtime) => runtime.id)).toContain("runtime.spa-local");
      expect(agents.map((agent) => agent.id)).toContain("agent.spa-default");
      expect(skills.map((skill) => skill.id)).toContain("skill.ai_compile");
    });
  });

  it("creates a personal agent and returns a compile preview with warnings", async () => {
    await withBrainApi(async ({ baseUrl }) => {
      const createResponse = await fetch(`${baseUrl}/brain/agents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Metrics Agent",
          runtime_id: "runtime.spa-local",
          model_id: "model.default",
          soul_id: "soul.spa-default",
          instructions: "Read and update selected metrics after approval.",
          skill_ids: ["skill.metrics_sync"],
          context_scope: { inbox: "none", topics: "none", metrics: "read_write", reports: "none", connectors: [] },
          run_policy: { approval: "before_write", logging: "standard" },
          enabled: true
        })
      });
      const agent = await readJson<BrainAgentRecord>(createResponse);
      expect(createResponse.status).toBe(201);
      expect(agent.name).toBe("Metrics Agent");

      const previewResponse = await fetch(`${baseUrl}/brain/agents/${agent.id}/compile-preview`, { method: "POST" });
      const preview = await readJson<BrainPromptCompilePlan>(previewResponse);
      expect(previewResponse.status).toBe(200);
      expect(preview.layers.map((layer) => layer.kind)).toContain("soul");
      expect(preview.fingerprint).toMatch(/^sha256:/);
    });
  });
});
```

- [ ] **Step 2: Run the API test and verify it fails**

Run:

```bash
npx vitest run src/core/brain-agent-api.test.ts
```

Expected: FAIL because the new `/brain/*` routes do not exist.

- [ ] **Step 3: Add imports and schemas to `src/core/server.ts`**

Add imports:

```ts
import { BrainAgentService } from "./services/brain-agent-service";
import { BrainRuntimeRegistry } from "./services/brain-runtime-registry";
```

Add Zod schemas near existing Brain schemas:

```ts
const brainAgentContextScopeSchema = z
  .object({
    inbox: z.enum(["none", "read"]),
    topics: z.enum(["none", "read"]),
    metrics: z.enum(["none", "read", "read_write"]),
    reports: z.enum(["none", "read", "read_write"]),
    connectors: z.array(z.object({ connectorId: z.string(), mode: z.enum(["none", "read"]) }).strict())
  })
  .strict();

const brainAgentRunPolicySchema = z
  .object({
    approval: z.enum(["none", "before_external_action", "before_write", "always"]),
    maxRuntimeSeconds: z.number().int().positive().optional(),
    logging: z.enum(["minimal", "standard", "debug"])
  })
  .strict();

const brainAgentInputSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().optional(),
    icon: z.string().optional(),
    runtime_id: z.string().min(1),
    model_id: z.string().optional(),
    soul_id: z.string().min(1),
    instructions: z.string().min(1),
    skill_ids: z.array(z.string().min(1)),
    context_scope: brainAgentContextScopeSchema,
    run_policy: brainAgentRunPolicySchema,
    enabled: z.boolean()
  })
  .strict();

const brainCompilePreviewSchema = z
  .object({
    runtime_id: z.string().optional(),
    model_id: z.string().optional(),
    skill_ids: z.array(z.string()).optional(),
    instructions: z.string().optional()
  })
  .strict()
  .optional();
```

- [ ] **Step 4: Instantiate services in `createServer`**

Inside `createServer(store)`, after TaskManager setup, add:

```ts
  const brainRuntimeRegistry = new BrainRuntimeRegistry(store);
  const brainAgentService = new BrainAgentService(store, {
    runtimeProvider: () => brainRuntimeRegistry.scanCached()
  });
```

- [ ] **Step 5: Add routes**

Add routes near existing `/brain/config` and `/brain/prompts` endpoints:

```ts
  app.get("/brain/runtimes", async (_request, response, next) => {
    try {
      response.json(await brainRuntimeRegistry.scan());
    } catch (error) {
      next(error);
    }
  });

  app.post("/brain/runtimes/scan", async (_request, response, next) => {
    try {
      response.json(await brainRuntimeRegistry.scan());
    } catch (error) {
      next(error);
    }
  });

  app.post("/brain/runtimes/:id/test", async (_request, response, next) => {
    try {
      const runtimes = await brainRuntimeRegistry.scan();
      const runtime = runtimes.find((item) => item.id === _request.params.id);
      if (!runtime) {
        response.status(404).json({ error: "runtime_not_found" });
        return;
      }
      response.json(runtime);
    } catch (error) {
      next(error);
    }
  });

  app.get("/brain/agents", (_request, response) => {
    response.json(store.listBrainAgents());
  });

  app.post("/brain/agents", (request, response, next) => {
    try {
      response.status(201).json(store.saveBrainAgent(brainAgentInputSchema.parse(request.body)));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/brain/agents/:id", (request, response, next) => {
    try {
      response.json(store.saveBrainAgent({ ...brainAgentInputSchema.parse(request.body), id: request.params.id }));
    } catch (error) {
      next(error);
    }
  });

  app.post("/brain/agents/:id/compile-preview", (request, response, next) => {
    try {
      const input = brainCompilePreviewSchema.parse(request.body) ?? {};
      response.json(brainAgentService.compilePreview(request.params.id, {
        runtimeId: input.runtime_id,
        modelId: input.model_id,
        skillIds: input.skill_ids,
        instructions: input.instructions
      }));
    } catch (error) {
      next(error);
    }
  });

  app.get("/brain/skills", (_request, response) => {
    response.json(store.listBrainSkills());
  });

  app.get("/brain/prompt-packs", (_request, response) => {
    response.json({ prompts: store.getBrainPrompts().prompts, souls: store.listBrainSouls() });
  });

  app.get("/brain/agent-runs", (request, response) => {
    response.json(store.listBrainAgentRuns({
      agent_id: typeof request.query.agent_id === "string" ? request.query.agent_id : undefined,
      runtime_id: typeof request.query.runtime_id === "string" ? request.query.runtime_id : undefined
    }));
  });
```

- [ ] **Step 6: Run the API tests**

Run:

```bash
npx vitest run src/core/brain-agent-api.test.ts
```

Expected: PASS.

- [ ] **Step 7: Run service and type tests**

Run:

```bash
npx vitest run src/core/services/brain-agent-service.test.ts src/core/services/brain-runtime-registry.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 8: Commit Task 5**

```bash
git add src/core/server.ts src/core/brain-agent-api.test.ts src/core/services/brain-runtime-registry.ts
git commit -m "feat: expose Brain agent APIs"
```

## Task 6: Renderer API Client

**Files:**
- Modify: `src/renderer/api.ts`
- Test: covered through Task 7 renderer tests

- [ ] **Step 1: Add renderer API imports**

In `src/renderer/api.ts`, add these types to the existing type import list:

```ts
  BrainAgentRecord,
  BrainAgentRunRecord,
  BrainPromptCompilePlan,
  BrainRuntimeRecord,
  BrainSkillManifest,
```

- [ ] **Step 2: Add Brain Agent API client functions**

Add these functions below existing Brain prompt functions:

```ts
export async function loadBrainRuntimes(): Promise<BrainRuntimeRecord[]> {
  return apiGet("/brain/runtimes");
}

export async function scanBrainRuntimes(): Promise<BrainRuntimeRecord[]> {
  return apiSend("/brain/runtimes/scan", "POST", {});
}

export async function testBrainRuntime(id: string): Promise<BrainRuntimeRecord> {
  return apiSend(`/brain/runtimes/${encodeURIComponent(id)}/test`, "POST", {});
}

export async function loadBrainAgents(): Promise<BrainAgentRecord[]> {
  return apiGet("/brain/agents");
}

export type BrainAgentInput = {
  name: string;
  description?: string;
  icon?: string;
  runtime_id: string;
  model_id?: string;
  soul_id: string;
  instructions: string;
  skill_ids: string[];
  context_scope: BrainAgentRecord["contextScope"];
  run_policy: BrainAgentRecord["runPolicy"];
  enabled: boolean;
};

export async function createBrainAgent(input: BrainAgentInput): Promise<BrainAgentRecord> {
  return apiSend("/brain/agents", "POST", input);
}

export async function updateBrainAgent(id: string, input: BrainAgentInput): Promise<BrainAgentRecord> {
  return apiSend(`/brain/agents/${encodeURIComponent(id)}`, "PATCH", input);
}

export async function compileBrainAgentPreview(
  id: string,
  input: { runtime_id?: string; model_id?: string; skill_ids?: string[]; instructions?: string } = {}
): Promise<BrainPromptCompilePlan> {
  return apiSend(`/brain/agents/${encodeURIComponent(id)}/compile-preview`, "POST", input);
}

export async function loadBrainSkills(): Promise<BrainSkillManifest[]> {
  return apiGet("/brain/skills");
}

export async function loadBrainAgentRuns(input: { agent_id?: string; runtime_id?: string } = {}): Promise<BrainAgentRunRecord[]> {
  return apiGet(`/brain/agent-runs${buildQuery(input)}`);
}
```

- [ ] **Step 3: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 4: Commit Task 6**

```bash
git add src/renderer/api.ts
git commit -m "feat: add Brain agent API client"
```

## Task 7: Brain Workbench UI

**Files:**
- Create: `src/renderer/features/agent/brain-workspace.tsx`
- Modify: `src/renderer/features/agent/agent-workspace.tsx`
- Modify: `src/renderer/styles.css`
- Test: `src/renderer/features/agent/brain-workspace.test.tsx`

- [ ] **Step 1: Write failing renderer tests**

Create `src/renderer/features/agent/brain-workspace.test.tsx`:

```tsx
import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BrainWorkspace } from "./brain-workspace";

vi.mock("../../api", () => ({
  loadBrainRuntimes: vi.fn(async () => [
    {
      id: "runtime.spa-local",
      kind: "spa_local",
      name: "SPA Local Runtime",
      hostId: "local",
      detectionSource: "wails",
      health: "online",
      capabilities: ["chat", "structured_output"],
      models: [{ id: "model.default", displayName: "Default", providerModelId: "default", default: true }],
      actions: ["test", "rescan"],
      lastCheckedAt: "2026-05-25T00:00:00.000Z"
    }
  ]),
  scanBrainRuntimes: vi.fn(async () => []),
  testBrainRuntime: vi.fn(async (id: string) => ({ id, name: "SPA Local Runtime", health: "online" })),
  loadBrainAgents: vi.fn(async () => [
    {
      id: "agent.spa-default",
      name: "SPA Agent",
      visibility: "personal",
      runtimeId: "runtime.spa-local",
      modelId: "model.default",
      soulId: "soul.spa-default",
      instructions: "Default",
      skillIds: ["skill.ai_compile"],
      contextScope: { inbox: "read", topics: "read", metrics: "read", reports: "read_write", connectors: [] },
      runPolicy: { approval: "before_write", logging: "standard" },
      enabled: true,
      builtIn: true,
      createdAt: "2026-05-25T00:00:00.000Z",
      updatedAt: "2026-05-25T00:00:00.000Z"
    }
  ]),
  loadBrainSkills: vi.fn(async () => [
    {
      id: "skill.ai_compile",
      name: "AI Compile",
      kind: "product_skill",
      description: "Compile Leads",
      requiredCapabilities: ["chat", "structured_output"],
      promptFunctionKeys: ["lead_triage"],
      tools: ["spa.leads"],
      permissions: [{ resource: "inbox", access: "write" }],
      approval: "before_write",
      triggers: ["manual"],
      source: "built_in",
      version: "2026-05-25"
    }
  ]),
  compileBrainAgentPreview: vi.fn(async () => ({
    id: "plan-1",
    agentId: "agent.spa-default",
    runtimeId: "runtime.spa-local",
    layers: [{ kind: "soul", sourceId: "soul.spa-default", textPreview: "Soul", version: "2026-05-25" }],
    warnings: [],
    fingerprint: "sha256:test",
    createdAt: "2026-05-25T00:00:00.000Z"
  }))
}));

describe("BrainWorkspace", () => {
  it("renders runtimes, agents, skills, and prompt packs tabs", async () => {
    render(<BrainWorkspace />);
    expect(await screen.findByText("SPA Local Runtime")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Agents" }));
    expect(await screen.findByText("SPA Agent")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Skills" }));
    expect(await screen.findByText("AI Compile")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Prompt Packs" }));
    expect(await screen.findByText("Provider and prompt settings remain available during migration.")).toBeInTheDocument();
  });

  it("opens compile preview for default SPA Agent", async () => {
    render(<BrainWorkspace />);
    await userEvent.click(await screen.findByRole("button", { name: "Agents" }));
    await userEvent.click(await screen.findByRole("button", { name: "Compile preview" }));
    await waitFor(() => expect(screen.getByText("sha256:test")).toBeInTheDocument());
  });
});
```

- [ ] **Step 2: Run renderer test and verify it fails**

Run:

```bash
npx vitest run src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: FAIL because `BrainWorkspace` does not exist.

- [ ] **Step 3: Create `BrainWorkspace`**

Create `src/renderer/features/agent/brain-workspace.tsx`:

```tsx
import { useEffect, useState } from "react";
import { BrainCircuit, Loader2, RefreshCw, Save } from "lucide-react";
import {
  compileBrainAgentPreview,
  loadBrainAgents,
  loadBrainRuntimes,
  loadBrainSkills,
  scanBrainRuntimes
} from "../../api";
import type { BrainAgentRecord, BrainPromptCompilePlan, BrainRuntimeRecord, BrainSkillManifest } from "../../types";

type BrainTab = "runtimes" | "agents" | "skills" | "prompt-packs";

export function BrainWorkspace() {
  const [tab, setTab] = useState<BrainTab>("runtimes");
  const [runtimes, setRuntimes] = useState<BrainRuntimeRecord[]>([]);
  const [agents, setAgents] = useState<BrainAgentRecord[]>([]);
  const [skills, setSkills] = useState<BrainSkillManifest[]>([]);
  const [preview, setPreview] = useState<BrainPromptCompilePlan | undefined>();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | undefined>();

  async function load() {
    setLoading(true);
    setMessage(undefined);
    try {
      const [nextRuntimes, nextAgents, nextSkills] = await Promise.all([loadBrainRuntimes(), loadBrainAgents(), loadBrainSkills()]);
      setRuntimes(nextRuntimes);
      setAgents(nextAgents);
      setSkills(nextSkills);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to load Brain AI.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function scan() {
    setLoading(true);
    try {
      setRuntimes(await scanBrainRuntimes());
    } finally {
      setLoading(false);
    }
  }

  async function showCompilePreview(agentId: string) {
    setPreview(await compileBrainAgentPreview(agentId));
  }

  return (
    <div className="brain-workbench">
      <div className="brain-workbench-tabs" role="tablist">
        {(["runtimes", "agents", "skills", "prompt-packs"] as BrainTab[]).map((item) => (
          <button className={tab === item ? "active" : ""} key={item} type="button" onClick={() => setTab(item)}>
            {tabLabel(item)}
          </button>
        ))}
      </div>

      {message ? <div className="info-banner">{message}</div> : null}
      {loading ? (
        <div className="empty-detail"><Loader2 className="spin" size={24} /> Loading Brain AI...</div>
      ) : tab === "runtimes" ? (
        <RuntimePanel runtimes={runtimes} onScan={() => void scan()} />
      ) : tab === "agents" ? (
        <AgentPanel agents={agents} preview={preview} onPreview={(id) => void showCompilePreview(id)} />
      ) : tab === "skills" ? (
        <SkillPanel skills={skills} />
      ) : (
        <PromptPackPanel />
      )}
    </div>
  );
}

function RuntimePanel({ runtimes, onScan }: { runtimes: BrainRuntimeRecord[]; onScan: () => void }) {
  return (
    <section className="brain-section">
      <div className="brain-section-head">
        <div><span className="type-pill type-gap">Runtimes</span><h2>Runtime Registry</h2></div>
        <button className="primary-button" type="button" onClick={onScan}><RefreshCw size={16} /> Scan runtimes</button>
      </div>
      <div className="brain-runtime-table">
        {runtimes.map((runtime) => (
          <div className="brain-runtime-row" key={runtime.id}>
            <BrainCircuit size={18} />
            <strong>{runtime.name}</strong>
            <span>{runtime.health}</span>
            <span>{runtime.capabilities.join(", ") || "no capabilities"}</span>
            <span>{runtime.models.map((model) => model.displayName).join(", ") || "no models"}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function AgentPanel({
  agents,
  preview,
  onPreview
}: {
  agents: BrainAgentRecord[];
  preview?: BrainPromptCompilePlan;
  onPreview: (agentId: string) => void;
}) {
  return (
    <section className="brain-section">
      <div className="brain-section-head"><div><span className="type-pill type-decision">Agents</span><h2>Agent Builder</h2></div></div>
      {agents.map((agent) => (
        <article className="brain-agent-card" key={agent.id}>
          <h3>{agent.name}</h3>
          <p>{agent.description}</p>
          <button className="mini-button" type="button" onClick={() => onPreview(agent.id)}><Save size={16} /> Compile preview</button>
        </article>
      ))}
      {preview ? (
        <div className="compile-preview">
          <h3>Compile Preview</h3>
          <strong>{preview.fingerprint}</strong>
          {preview.warnings.map((warning) => <p key={warning.code}>{warning.message}</p>)}
        </div>
      ) : null}
    </section>
  );
}

function SkillPanel({ skills }: { skills: BrainSkillManifest[] }) {
  return (
    <section className="brain-section">
      <div className="brain-section-head"><div><span className="type-pill type-decision">Skills</span><h2>Skill Library</h2></div></div>
      <div className="brain-skill-grid">
        {skills.map((skill) => (
          <article className="brain-skill-card" key={skill.id}>
            <h3>{skill.name}</h3>
            <p>{skill.description}</p>
            <small>{skill.requiredCapabilities.join(", ") || "no runtime requirement"}</small>
          </article>
        ))}
      </div>
    </section>
  );
}

function PromptPackPanel() {
  return (
    <section className="brain-section">
      <div className="brain-section-head"><div><span className="type-pill type-gap">Prompt Packs</span><h2>Prompt Packs</h2></div></div>
      <p>Provider and prompt settings remain available during migration.</p>
    </section>
  );
}

function tabLabel(tab: BrainTab): string {
  return tab === "prompt-packs" ? "Prompt Packs" : tab[0].toUpperCase() + tab.slice(1);
}
```

- [ ] **Step 4: Replace old BrainPanel usage**

In `src/renderer/features/agent/agent-workspace.tsx`, import the new component:

```ts
import { BrainWorkspace } from "./brain-workspace";
```

Change the Brain tab render branch from:

```tsx
<BrainPanel t={t} />
```

to:

```tsx
<BrainWorkspace />
```

Keep the old `BrainPanel` in the file until the Prompt Packs migration is complete, or move it into `brain-workspace.tsx` as `LegacyPromptPackPanel` if typecheck shows unused imports. Remove imports that become unused.

- [ ] **Step 5: Add minimal styles**

Add to `src/renderer/styles.css`:

```css
.brain-workbench {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.brain-workbench-tabs {
  display: flex;
  gap: 8px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 8px;
}

.brain-workbench-tabs button {
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--text);
  border-radius: 8px;
  padding: 8px 12px;
}

.brain-workbench-tabs button.active {
  border-color: var(--text);
  font-weight: 700;
}

.brain-runtime-table,
.brain-skill-grid {
  display: grid;
  gap: 10px;
}

.brain-runtime-row,
.brain-agent-card,
.brain-skill-card,
.compile-preview {
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 12px;
  background: var(--panel);
}

.brain-runtime-row {
  display: grid;
  grid-template-columns: 24px minmax(180px, 1fr) 120px 1.5fr 1fr;
  gap: 10px;
  align-items: center;
}
```

- [ ] **Step 6: Run renderer test**

Run:

```bash
npx vitest run src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 8: Commit Task 7**

```bash
git add src/renderer/features/agent/brain-workspace.tsx src/renderer/features/agent/brain-workspace.test.tsx src/renderer/features/agent/agent-workspace.tsx src/renderer/styles.css
git commit -m "feat: add Brain AI workbench UI"
```

## Task 8: End-To-End Verification, PRD Log, And Shell Boundary Gate

**Files:**
- Modify: `prd/change-log.md`

- [ ] **Step 1: Run focused tests**

Run:

```bash
npx vitest run \
  src/shared/brain-agent-runtime.test.ts \
  src/core/brain-agent-store.test.ts \
  src/core/services/brain-runtime-registry.test.ts \
  src/core/services/brain-agent-service.test.ts \
  src/core/brain-agent-api.test.ts \
  src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 2: Run full typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 3: Run shell boundary guard**

Run:

```bash
npm run shell:guard
```

Expected: PASS. This verifies no legacy Electron runtime-detection work was added.

- [ ] **Step 4: Run Wails verification if shell/native runtime detection changed**

Run this when the implementation touches `wails/`, `scripts/run-wails.cjs`, or Wails verification scripts:

```bash
npm run wails:verify
```

Expected: PASS. If the task did not touch Wails files, record `not run: no Wails shell files changed` in the final implementation summary.

- [ ] **Step 5: Update PRD change log**

Add this bullet under `## 2026-05-25` in `prd/change-log.md`:

```md
- Implemented Brain AI Runtime Registry and Agent Builder V0 foundations: shared Runtime/Agent/Soul/Skill/PromptCompilePlan contracts, built-in product skill manifests, default SPA Agent materialization, safe local runtime detection for configured Brain provider plus SPA/Claude/Codex/Cursor, compile preview warnings/fingerprints, new Brain APIs, and the first Runtimes/Agents/Skills/Prompt Packs workbench UI.
```

- [ ] **Step 6: Run PRD diff sanity check**

Run:

```bash
git diff -- prd/change-log.md
```

Expected: diff contains only the new Brain AI implementation bullet in the 2026-05-25 section.

- [ ] **Step 7: Commit Task 8**

```bash
git add prd/change-log.md
git commit -m "docs: record Brain agent runtime implementation"
```

## Final Verification Checklist

- [ ] `npm run typecheck` passes.
- [ ] Focused Brain runtime tests pass.
- [ ] `npm run shell:guard` passes.
- [ ] `npm run wails:verify` passes or is explicitly not run because Wails files were not changed.
- [ ] No files under `src/electron/` or `scripts/run-spa-electron.cjs` changed.
- [ ] Existing `/brain/config`, `/brain/prompts`, and `/brain/test` routes still work.
- [ ] Default SPA Agent appears without user migration steps.
- [ ] Runtimes tab shows at least SPA Local Runtime and configured provider runtime.
- [ ] Skills tab shows AI Compile, Capture, Topic Prep, Metrics Sync, Report Draft, and SPA Session Capture.
- [ ] Compile Preview shows layers, warnings, and a `sha256:` fingerprint.
