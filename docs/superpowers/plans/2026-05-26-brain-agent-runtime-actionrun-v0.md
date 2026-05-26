# Brain Agent Runtime ActionRun V0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Brain V0 surfaces for Runtimes, Agents, Skills, and Runs, with ActionRun-backed AI action state.

**Architecture:** Add shared contracts and deterministic built-in registries first, then persist ActionRun records in SQLite, expose local API endpoints, and replace the current monolithic Brain panel with focused Brain subpages. Existing Brain provider config becomes `Model API Provider` fallback; Codex CLI and Claude Code CLI are modeled as local agent runtimes without executing arbitrary commands until paired.

**Tech Stack:** TypeScript, React, Express/Zod local API, SQLite via `better-sqlite3`, Vitest, existing TaskManager and Brain provider plumbing.

---

## File Structure

- Create `src/shared/brain-agent.ts`
  - Own built-in Runtime/Agent/Skill registries and pure selection helpers.
- Create `src/shared/brain-agent.test.ts`
  - Verify runtime ordering, no user-facing `Local SPA Core`, built-in Agent/Skill catalog, and compatibility warnings.
- Modify `src/shared/types.ts`
  - Add Brain runtime, Agent Profile, Skill Manifest, ActionRun, and AgentRun/trace contracts.
- Modify `src/renderer/types.ts`
  - Re-export the new Brain contracts for renderer feature imports.
- Modify `src/core/db.ts`
  - Add `action_runs` table and CRUD methods.
- Create `src/core/action-runs.test.ts`
  - Persist/list/update/retry-focused ActionRun tests.
- Create `src/core/services/action-run-service.ts`
  - Normalize ActionRun creation/update and map existing TaskJob links.
- Create `src/core/brain-agent-registry.ts`
  - Core adapter that combines shared static registry, current Brain provider config, and safe CLI detection.
- Create `src/core/brain-agent-api.test.ts`
  - Local API tests for runtimes, agents, skills, and runs.
- Modify `src/core/server.ts`
  - Add `/brain/runtimes`, `/brain/agents`, `/brain/skills`, `/brain/runs`, `/brain/runs/:id`, and ActionRun start/update helpers for selected AI actions.
- Modify `src/renderer/api.ts`
  - Add Brain V0 API functions and ActionRun-aware response types.
- Create `src/renderer/features/agent/brain-workspace.tsx`
  - New Brain IA shell for `Runtimes`, `Agents`, `Skills`, `Runs`, and legacy model provider config.
- Create `src/renderer/features/agent/brain-workspace.test.tsx`
  - Renderer tests for the Brain IA and lightweight Agent/Skill/Runs UX.
- Modify `src/renderer/features/agent/agent-workspace.tsx`
  - Replace inline `BrainPanel` with `BrainWorkspace` and keep Integrations/Capture untouched.
- Create `src/renderer/features/agent/use-action-run-state.ts`
  - Shared hook for deriving button disabled/spinner/retry state from `action_key + target_ref`.
- Modify `src/renderer/App.tsx`
  - Wrap existing Lead Compile with ActionRun state and refresh behavior.
- Modify `src/renderer/features/topics/topic-workspace.tsx`
  - Wrap Topic AI Highlight and report draft generation with ActionRun state.
- Modify `src/renderer/styles.css`
  - Add compact styles for Brain V0 tabs, runtime cards, Agent Profile cards, Skill Detail, Runs list/detail, and advanced diagnostics.
- Modify `prd/change-log.md`
  - Record implementation completion after code lands.

---

### Task 1: Shared Brain Contracts And Built-In Registry

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/renderer/types.ts`
- Create: `src/shared/brain-agent.ts`
- Create: `src/shared/brain-agent.test.ts`

- [ ] **Step 1: Write failing registry tests**

Create `src/shared/brain-agent.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  builtInBrainAgentProfiles,
  builtInBrainSkillManifests,
  buildBrainRuntimeCatalog,
  selectRecommendedBrainRuntime
} from "./brain-agent";

describe("brain agent registry", () => {
  it("orders Codex CLI before Claude Code CLI before Model API Provider", () => {
    const runtimes = buildBrainRuntimeCatalog({
      codexDetected: true,
      claudeCodeDetected: true,
      modelProviderConfigured: true,
      modelProviderName: "OpenAI",
      model: "gpt-5"
    });

    expect(runtimes.map((runtime) => runtime.id)).toEqual(["codex-cli", "claude-code-cli", "model-api-provider"]);
    expect(selectRecommendedBrainRuntime(runtimes)?.id).toBe("codex-cli");
  });

  it("does not expose Local SPA Core as a user-facing runtime", () => {
    const runtimes = buildBrainRuntimeCatalog({
      codexDetected: false,
      claudeCodeDetected: false,
      modelProviderConfigured: true,
      modelProviderName: "Custom",
      model: "local-model"
    });

    expect(runtimes.some((runtime) => runtime.name.includes("SPA Core"))).toBe(false);
    expect(selectRecommendedBrainRuntime(runtimes)?.id).toBe("model-api-provider");
  });

  it("ships the three built-in Agent Profiles", () => {
    expect(builtInBrainAgentProfiles.map((agent) => agent.id)).toEqual([
      "spa-default-agent",
      "inbox-compile-agent",
      "topic-report-editor-agent"
    ]);
  });

  it("ships skill manifests for the compile and topic report workflows", () => {
    expect(builtInBrainSkillManifests.map((skill) => skill.id)).toEqual(
      expect.arrayContaining([
        "source-normalize",
        "modality-understand",
        "route-transform",
        "materialize-trace",
        "topic-report-draft"
      ])
    );
  });
});
```

- [ ] **Step 2: Run the failing test**

Run:

```bash
npm test -- src/shared/brain-agent.test.ts
```

Expected: FAIL because `src/shared/brain-agent.ts` does not exist.

- [ ] **Step 3: Add shared Brain contracts**

In `src/shared/types.ts`, after the existing Brain provider/prompt types, add:

```ts
export const brainRuntimeKinds = ["local_agent", "model_api"] as const;
export const brainRuntimeStatuses = ["ready", "detected", "not_detected", "needs_setup", "error"] as const;
export const brainRuntimeCapabilities = [
  "chat",
  "structured_output",
  "vision",
  "filesystem",
  "coding",
  "browser",
  "mcp",
  "long_context",
  "local_only"
] as const;
export const brainAgentProfileIds = ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"] as const;
export const brainSkillManifestIds = [
  "source-normalize",
  "modality-understand",
  "route-transform",
  "materialize-trace",
  "topic-report-draft",
  "topic-ai-highlight",
  "skill-test"
] as const;
export const actionRunStatuses = ["idle", "starting", "running", "succeeded", "failed", "cancelled", "stale"] as const;
export const actionRunExecutionModes = ["inline", "task"] as const;

export type BrainRuntimeKind = (typeof brainRuntimeKinds)[number];
export type BrainRuntimeStatus = (typeof brainRuntimeStatuses)[number];
export type BrainRuntimeCapability = (typeof brainRuntimeCapabilities)[number];
export type BrainAgentProfileId = (typeof brainAgentProfileIds)[number];
export type BrainSkillManifestId = (typeof brainSkillManifestIds)[number];
export type ActionRunStatus = (typeof actionRunStatuses)[number];
export type ActionRunExecutionMode = (typeof actionRunExecutionModes)[number];

export interface BrainRuntime {
  id: "codex-cli" | "claude-code-cli" | "model-api-provider" | string;
  name: string;
  kind: BrainRuntimeKind;
  status: BrainRuntimeStatus;
  recommended: boolean;
  source: "safe_cli_detection" | "provider_config" | "manual";
  model?: string;
  provider?: BrainProvider;
  capabilities: BrainRuntimeCapability[];
  assigned_agent_ids: BrainAgentProfileId[];
  detail: string;
  last_checked_at?: string;
  warning?: string;
}

export interface BrainAgentProfile {
  id: BrainAgentProfileId;
  name: string;
  summary: string;
  default_runtime_id: BrainRuntime["id"];
  fallback_runtime_id?: BrainRuntime["id"];
  trigger_summary: string;
  output_summary: string;
  skill_ids: BrainSkillManifestId[];
  advanced_entrypoints: Array<"view_prompt" | "open_with" | "reveal_folder">;
}

export interface BrainSkillManifest {
  id: BrainSkillManifestId;
  name: string;
  summary: string;
  source: "factory" | "cloud" | "local";
  version: string;
  required_capabilities: BrainRuntimeCapability[];
  used_by_agent_ids: BrainAgentProfileId[];
  local_path?: string;
  common_failure?: string;
}

export interface ActionRun {
  id: string;
  created_at: string;
  updated_at: string;
  action_key: string;
  target_ref: string;
  agent_id: BrainAgentProfileId;
  runtime_id: BrainRuntime["id"];
  skill_ids: BrainSkillManifestId[];
  status: ActionRunStatus;
  execution_mode: ActionRunExecutionMode;
  trigger_source: "manual" | "schedule" | "connector_event" | "retry" | "system";
  task_job_id?: string;
  started_at?: string;
  completed_at?: string;
  result_ref?: string;
  input_summary?: string;
  compact_trace: string[];
  advanced_diagnostics: Record<string, unknown>;
  error?: string;
}

export interface ActionRunInput {
  action_key: string;
  target_ref: string;
  agent_id: BrainAgentProfileId;
  runtime_id: BrainRuntime["id"];
  skill_ids?: BrainSkillManifestId[];
  execution_mode?: ActionRunExecutionMode;
  trigger_source?: ActionRun["trigger_source"];
  task_job_id?: string;
  input_summary?: string;
  compact_trace?: string[];
  advanced_diagnostics?: Record<string, unknown>;
}

export interface ActionRunPatch {
  status?: ActionRunStatus;
  runtime_id?: BrainRuntime["id"];
  task_job_id?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  result_ref?: string | null;
  compact_trace?: string[];
  advanced_diagnostics?: Record<string, unknown>;
  error?: string | null;
}

export interface ActionRunFilters {
  action_key?: string;
  target_ref?: string;
  agent_id?: BrainAgentProfileId;
  runtime_id?: BrainRuntime["id"];
  status?: ActionRunStatus;
  limit?: number;
}

export interface BrainRuntimeCatalogResponse {
  runtimes: BrainRuntime[];
}

export interface BrainAgentProfilesResponse {
  agents: BrainAgentProfile[];
}

export interface BrainSkillsResponse {
  skills: BrainSkillManifest[];
}

export interface BrainRunsResponse {
  runs: ActionRun[];
}
```

- [ ] **Step 4: Re-export contracts to renderer**

In `src/renderer/types.ts`, include the new types in the existing import/export block:

```ts
ActionRun,
ActionRunFilters,
ActionRunInput,
ActionRunPatch,
BrainAgentProfile,
BrainAgentProfilesResponse,
BrainRuntime,
BrainRuntimeCatalogResponse,
BrainSkillManifest,
BrainSkillsResponse,
BrainRunsResponse,
```

- [ ] **Step 5: Implement the built-in registry**

Create `src/shared/brain-agent.ts`:

```ts
import type {
  BrainAgentProfile,
  BrainRuntime,
  BrainRuntimeCapability,
  BrainRuntimeCatalogResponse,
  BrainSkillManifest
} from "./types";

export interface BrainRuntimeCatalogInput {
  codexDetected: boolean;
  claudeCodeDetected: boolean;
  modelProviderConfigured: boolean;
  modelProviderName: string;
  model: string;
  provider?: BrainRuntime["provider"];
  checkedAt?: string;
}

export const builtInBrainAgentProfiles: BrainAgentProfile[] = [
  {
    id: "spa-default-agent",
    name: "SPA Default Agent",
    summary: "General assistant for chat, lightweight thinking, and default product actions.",
    default_runtime_id: "codex-cli",
    fallback_runtime_id: "model-api-provider",
    trigger_summary: "Manual chat and lightweight product actions.",
    output_summary: "Assistant reply, suggested next action, or product action result.",
    skill_ids: ["skill-test"],
    advanced_entrypoints: ["view_prompt", "open_with", "reveal_folder"]
  },
  {
    id: "inbox-compile-agent",
    name: "Inbox Compile Agent",
    summary: "Converts raw leads into follow-up, badcase, goodcase, idea, or verification artifacts.",
    default_runtime_id: "codex-cli",
    fallback_runtime_id: "model-api-provider",
    trigger_summary: "Run Triage or optional auto compile.",
    output_summary: "One primary artifact while the source Lead remains traceable.",
    skill_ids: ["source-normalize", "modality-understand", "route-transform", "materialize-trace"],
    advanced_entrypoints: ["view_prompt", "open_with", "reveal_folder"]
  },
  {
    id: "topic-report-editor-agent",
    name: "Topic Report Editor Agent",
    summary: "Drafts topic reports from selected signals and report focus notes.",
    default_runtime_id: "codex-cli",
    fallback_runtime_id: "model-api-provider",
    trigger_summary: "Topic AI Highlight, report draft generation, and AI rewrite.",
    output_summary: "Editable report draft with human approval before push.",
    skill_ids: ["topic-ai-highlight", "topic-report-draft"],
    advanced_entrypoints: ["view_prompt", "open_with", "reveal_folder"]
  }
];

export const builtInBrainSkillManifests: BrainSkillManifest[] = [
  {
    id: "source-normalize",
    name: "Source normalize",
    summary: "Preserves provenance and normalizes SeaTalk, Telegram, Clipboard, Agent, and Merge Portal source semantics.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"]
  },
  {
    id: "modality-understand",
    name: "Modality understand",
    summary: "Understands text directly and requires vision for image or screenshot leads.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "vision", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"],
    common_failure: "Image leads stay retryable when the selected runtime lacks confirmed vision capability."
  },
  {
    id: "route-transform",
    name: "Route + transform",
    summary: "Chooses a target artifact and converts source content into that target's lean structure.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"]
  },
  {
    id: "materialize-trace",
    name: "Materialize + trace",
    summary: "Creates the artifact, preserves source refs, and records correction-friendly trace.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"]
  },
  {
    id: "topic-ai-highlight",
    name: "Topic AI Highlight",
    summary: "Manually ranks and annotates recent Topic signals without auto-selecting or mutating them.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["topic-report-editor-agent"]
  },
  {
    id: "topic-report-draft",
    name: "Topic report draft",
    summary: "Combines selected signals, focus notes, and templates into an editable report draft.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["topic-report-editor-agent"]
  },
  {
    id: "skill-test",
    name: "Skill test",
    summary: "Runs golden examples and captures prompt-quality diagnostics for a selected Skill.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["spa-default-agent"]
  }
];

const localAgentCapabilities: BrainRuntimeCapability[] = ["chat", "structured_output", "filesystem", "coding", "local_only"];

export function buildBrainRuntimeCatalog(input: BrainRuntimeCatalogInput): BrainRuntime[] {
  const checkedAt = input.checkedAt ?? new Date().toISOString();
  const runtimes: BrainRuntime[] = [
    {
      id: "codex-cli",
      name: "Codex CLI",
      kind: "local_agent",
      status: input.codexDetected ? "detected" : "not_detected",
      recommended: input.codexDetected,
      source: "safe_cli_detection",
      capabilities: localAgentCapabilities,
      assigned_agent_ids: ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"],
      detail: input.codexDetected
        ? "Recommended default local agent runtime when paired."
        : "Install or pair Codex CLI to use it as the default local agent runtime.",
      last_checked_at: checkedAt
    },
    {
      id: "claude-code-cli",
      name: "Claude Code CLI",
      kind: "local_agent",
      status: input.claudeCodeDetected ? "detected" : "not_detected",
      recommended: !input.codexDetected && input.claudeCodeDetected,
      source: "safe_cli_detection",
      capabilities: localAgentCapabilities,
      assigned_agent_ids: ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"],
      detail: "Explicit local-agent alternative for users who prefer Claude Code.",
      last_checked_at: checkedAt
    },
    {
      id: "model-api-provider",
      name: "Model API Provider",
      kind: "model_api",
      status: input.modelProviderConfigured ? "ready" : "needs_setup",
      recommended: !input.codexDetected && !input.claudeCodeDetected && input.modelProviderConfigured,
      source: "provider_config",
      provider: input.provider,
      model: input.model,
      capabilities: ["chat", "structured_output"],
      assigned_agent_ids: ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"],
      detail: `${input.modelProviderName} provider fallback for lighter inline AI actions.`,
      last_checked_at: checkedAt
    }
  ];

  return runtimes;
}

export function selectRecommendedBrainRuntime(runtimes: BrainRuntime[]): BrainRuntime | undefined {
  return runtimes.find((runtime) => runtime.recommended) ?? runtimes.find((runtime) => runtime.status === "ready" || runtime.status === "detected");
}

export function buildBrainRuntimeCatalogResponse(input: BrainRuntimeCatalogInput): BrainRuntimeCatalogResponse {
  return { runtimes: buildBrainRuntimeCatalog(input) };
}
```

- [ ] **Step 6: Run shared tests**

Run:

```bash
npm test -- src/shared/brain-agent.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit Task 1**

```bash
git add src/shared/types.ts src/renderer/types.ts src/shared/brain-agent.ts src/shared/brain-agent.test.ts
git commit -m "feat: add brain agent shared contracts"
```

---

### Task 2: ActionRun Persistence

**Files:**
- Modify: `src/core/db.ts`
- Create: `src/core/action-runs.test.ts`

- [ ] **Step 1: Write failing persistence tests**

Create `src/core/action-runs.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the failing test**

Run:

```bash
npm test -- src/core/action-runs.test.ts
```

Expected: FAIL because `MemoryStore.createActionRun` is not defined.

- [ ] **Step 3: Add `action_runs` table**

In `src/core/db.ts`, add this table near `task_jobs` in the schema initialization:

```ts
CREATE TABLE IF NOT EXISTS action_runs (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  action_key TEXT NOT NULL,
  target_ref TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  runtime_id TEXT NOT NULL,
  skill_ids_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL,
  execution_mode TEXT NOT NULL DEFAULT 'inline',
  trigger_source TEXT NOT NULL DEFAULT 'manual',
  task_job_id TEXT,
  started_at TEXT,
  completed_at TEXT,
  result_ref TEXT,
  input_summary TEXT NOT NULL DEFAULT '',
  compact_trace_json TEXT NOT NULL DEFAULT '[]',
  advanced_diagnostics_json TEXT NOT NULL DEFAULT '{}',
  error TEXT
);
```

Also add indexes:

```ts
CREATE INDEX IF NOT EXISTS idx_action_runs_action_target ON action_runs(action_key, target_ref);
CREATE INDEX IF NOT EXISTS idx_action_runs_status ON action_runs(status);
CREATE INDEX IF NOT EXISTS idx_action_runs_created_at ON action_runs(created_at);
```

- [ ] **Step 4: Add ActionRun CRUD methods**

In `src/core/db.ts`, import the new types:

```ts
ActionRun,
ActionRunFilters,
ActionRunInput,
ActionRunPatch,
```

Add these methods near the existing task job methods:

```ts
createActionRun(input: ActionRunInput): ActionRun {
  const now = new Date().toISOString();
  const run: ActionRun = {
    id: randomUUID(),
    created_at: now,
    updated_at: now,
    action_key: input.action_key.trim(),
    target_ref: input.target_ref.trim(),
    agent_id: input.agent_id,
    runtime_id: input.runtime_id,
    skill_ids: input.skill_ids ?? [],
    status: "starting",
    execution_mode: input.execution_mode ?? "inline",
    trigger_source: input.trigger_source ?? "manual",
    task_job_id: input.task_job_id,
    input_summary: input.input_summary ?? "",
    compact_trace: input.compact_trace ?? [],
    advanced_diagnostics: input.advanced_diagnostics ?? {}
  };
  if (!run.action_key) throw new Error("action run action_key is required");
  if (!run.target_ref) throw new Error("action run target_ref is required");

  this.db
    .prepare(
      `INSERT INTO action_runs (
        id, created_at, updated_at, action_key, target_ref, agent_id, runtime_id,
        skill_ids_json, status, execution_mode, trigger_source, task_job_id,
        started_at, completed_at, result_ref, input_summary, compact_trace_json,
        advanced_diagnostics_json, error
      ) VALUES (
        @id, @created_at, @updated_at, @action_key, @target_ref, @agent_id, @runtime_id,
        @skill_ids_json, @status, @execution_mode, @trigger_source, @task_job_id,
        NULL, NULL, NULL, @input_summary, @compact_trace_json,
        @advanced_diagnostics_json, NULL
      )`
    )
    .run({
      ...run,
      skill_ids_json: JSON.stringify(run.skill_ids),
      compact_trace_json: JSON.stringify(run.compact_trace),
      advanced_diagnostics_json: JSON.stringify(run.advanced_diagnostics),
      task_job_id: run.task_job_id ?? null
    });

  return this.getActionRun(run.id) as ActionRun;
}

getActionRun(id: string): ActionRun | undefined {
  const row = this.db.prepare("SELECT * FROM action_runs WHERE id = ?").get(id) as ActionRunRow | undefined;
  return row ? hydrateActionRun(row) : undefined;
}

listActionRuns(filters: ActionRunFilters = {}): ActionRun[] {
  const clauses: string[] = [];
  const params: Record<string, unknown> = {
    limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
  };
  if (filters.action_key?.trim()) {
    clauses.push("action_key = @action_key");
    params.action_key = filters.action_key.trim();
  }
  if (filters.target_ref?.trim()) {
    clauses.push("target_ref = @target_ref");
    params.target_ref = filters.target_ref.trim();
  }
  if (filters.agent_id) {
    clauses.push("agent_id = @agent_id");
    params.agent_id = filters.agent_id;
  }
  if (filters.runtime_id?.trim()) {
    clauses.push("runtime_id = @runtime_id");
    params.runtime_id = filters.runtime_id.trim();
  }
  if (filters.status) {
    clauses.push("status = @status");
    params.status = filters.status;
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = this.db
    .prepare(`SELECT * FROM action_runs ${where} ORDER BY created_at DESC LIMIT @limit`)
    .all(params) as ActionRunRow[];
  return rows.map(hydrateActionRun);
}

updateActionRun(id: string, patch: ActionRunPatch): ActionRun {
  const existing = this.getActionRun(id);
  if (!existing) throw new Error(`action run not found: ${id}`);
  const next: ActionRun = {
    ...existing,
    updated_at: new Date().toISOString(),
    status: patch.status ?? existing.status,
    runtime_id: patch.runtime_id ?? existing.runtime_id,
    task_job_id: patch.task_job_id === undefined ? existing.task_job_id : patch.task_job_id ?? undefined,
    started_at: patch.started_at === undefined ? existing.started_at : patch.started_at ?? undefined,
    completed_at: patch.completed_at === undefined ? existing.completed_at : patch.completed_at ?? undefined,
    result_ref: patch.result_ref === undefined ? existing.result_ref : patch.result_ref ?? undefined,
    compact_trace: patch.compact_trace ?? existing.compact_trace,
    advanced_diagnostics: patch.advanced_diagnostics ?? existing.advanced_diagnostics,
    error: patch.error === undefined ? existing.error : patch.error ?? undefined
  };
  this.db
    .prepare(
      `UPDATE action_runs
        SET updated_at = @updated_at,
            status = @status,
            runtime_id = @runtime_id,
            task_job_id = @task_job_id,
            started_at = @started_at,
            completed_at = @completed_at,
            result_ref = @result_ref,
            compact_trace_json = @compact_trace_json,
            advanced_diagnostics_json = @advanced_diagnostics_json,
            error = @error
        WHERE id = @id`
    )
    .run({
      id,
      updated_at: next.updated_at,
      status: next.status,
      runtime_id: next.runtime_id,
      task_job_id: next.task_job_id ?? null,
      started_at: next.started_at ?? null,
      completed_at: next.completed_at ?? null,
      result_ref: next.result_ref ?? null,
      compact_trace_json: JSON.stringify(next.compact_trace),
      advanced_diagnostics_json: JSON.stringify(next.advanced_diagnostics),
      error: next.error ?? null
    });
  return this.getActionRun(id) as ActionRun;
}
```

Add an `ActionRunRow` type and hydrator near the other row hydrators:

```ts
interface ActionRunRow {
  id: string;
  created_at: string;
  updated_at: string;
  action_key: string;
  target_ref: string;
  agent_id: ActionRun["agent_id"];
  runtime_id: string;
  skill_ids_json: string;
  status: ActionRun["status"];
  execution_mode: ActionRun["execution_mode"];
  trigger_source: ActionRun["trigger_source"];
  task_job_id: string | null;
  started_at: string | null;
  completed_at: string | null;
  result_ref: string | null;
  input_summary: string;
  compact_trace_json: string;
  advanced_diagnostics_json: string;
  error: string | null;
}

function hydrateActionRun(row: ActionRunRow): ActionRun {
  return {
    id: row.id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    action_key: row.action_key,
    target_ref: row.target_ref,
    agent_id: row.agent_id,
    runtime_id: row.runtime_id,
    skill_ids: parseJsonArray(row.skill_ids_json) as ActionRun["skill_ids"],
    status: row.status,
    execution_mode: row.execution_mode,
    trigger_source: row.trigger_source,
    task_job_id: row.task_job_id ?? undefined,
    started_at: row.started_at ?? undefined,
    completed_at: row.completed_at ?? undefined,
    result_ref: row.result_ref ?? undefined,
    input_summary: row.input_summary,
    compact_trace: parseJsonArray(row.compact_trace_json) as string[],
    advanced_diagnostics: parseJsonObject(row.advanced_diagnostics_json),
    error: row.error ?? undefined
  };
}
```

- [ ] **Step 5: Run ActionRun persistence tests**

Run:

```bash
npm test -- src/core/action-runs.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit Task 2**

```bash
git add src/core/db.ts src/core/action-runs.test.ts
git commit -m "feat: persist brain action runs"
```

---

### Task 3: Core Registry Adapter And API Endpoints

**Files:**
- Create: `src/core/brain-agent-registry.ts`
- Create: `src/core/brain-agent-api.test.ts`
- Modify: `src/core/server.ts`

- [ ] **Step 1: Write failing API tests**

Create `src/core/brain-agent-api.test.ts`:

```ts
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { createServer } from "./server";
import type { BrainAgentProfilesResponse, BrainRunsResponse, BrainRuntimeCatalogResponse, BrainSkillsResponse } from "../shared/types";

async function withBrainApi(run: (context: { baseUrl: string; store: MemoryStore }) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-brain-api-test-"));
  const store = new MemoryStore(path.join(dir, "spa.sqlite"));
  const { app } = createServer(store);
  const server = await new Promise<Server>((resolve) => {
    const nextServer = app.listen(0, "127.0.0.1", () => resolve(nextServer));
  });
  const address = server.address() as AddressInfo;
  try {
    await run({ baseUrl: `http://127.0.0.1:${address.port}`, store });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function readJson<T>(response: Response): Promise<T> {
  return response.json() as Promise<T>;
}

describe("Brain agent API", () => {
  afterEach(() => {
    delete process.env.SPA_CODEX_CLI_PATH;
    delete process.env.SPA_CLAUDE_CODE_CLI_PATH;
  });

  it("returns runtime catalog with Model API fallback and no Local SPA Core", async () => {
    await withBrainApi(async ({ baseUrl, store }) => {
      store.updateBrainConfig({
        openai: { base_url: "https://brain.test/v1", api_key: "key", model: "gpt-5", enabled: true }
      });

      const body = await readJson<BrainRuntimeCatalogResponse>(await fetch(`${baseUrl}/brain/runtimes`));

      expect(body.runtimes.map((runtime) => runtime.id)).toContain("model-api-provider");
      expect(body.runtimes.some((runtime) => runtime.name.includes("SPA Core"))).toBe(false);
    });
  });

  it("returns built-in agents and skills", async () => {
    await withBrainApi(async ({ baseUrl }) => {
      const agents = await readJson<BrainAgentProfilesResponse>(await fetch(`${baseUrl}/brain/agents`));
      const skills = await readJson<BrainSkillsResponse>(await fetch(`${baseUrl}/brain/skills`));

      expect(agents.agents.map((agent) => agent.id)).toEqual([
        "spa-default-agent",
        "inbox-compile-agent",
        "topic-report-editor-agent"
      ]);
      expect(skills.skills.some((skill) => skill.id === "modality-understand")).toBe(true);
    });
  });

  it("returns recent ActionRuns", async () => {
    await withBrainApi(async ({ baseUrl, store }) => {
      store.createActionRun({
        action_key: "lead.compile",
        target_ref: "lead:one",
        agent_id: "inbox-compile-agent",
        runtime_id: "codex-cli",
        skill_ids: ["source-normalize"]
      });

      const body = await readJson<BrainRunsResponse>(await fetch(`${baseUrl}/brain/runs?action_key=lead.compile`));

      expect(body.runs).toHaveLength(1);
      expect(body.runs[0]?.target_ref).toBe("lead:one");
    });
  });
});
```

- [ ] **Step 2: Run failing API tests**

Run:

```bash
npm test -- src/core/brain-agent-api.test.ts
```

Expected: FAIL because the new API endpoints do not exist.

- [ ] **Step 3: Add core registry adapter**

Create `src/core/brain-agent-registry.ts`:

```ts
import { accessSync, constants } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  buildBrainRuntimeCatalog,
  builtInBrainAgentProfiles,
  builtInBrainSkillManifests
} from "../shared/brain-agent";
import type { BrainAgentProfilesResponse, BrainRuntimeCatalogResponse, BrainSkillsResponse } from "../shared/types";
import type { MemoryStore } from "./db";

function canRunConfiguredCli(envName: string, executableName: string): boolean {
  const configuredPath = process.env[envName];
  if (configuredPath?.trim()) {
    try {
      accessSync(configuredPath.trim(), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }
  try {
    execFileSync("which", [executableName], { stdio: "ignore", timeout: 1000 });
    return true;
  } catch {
    return false;
  }
}

export function buildBrainRuntimes(store: MemoryStore): BrainRuntimeCatalogResponse {
  const config = store.getBrainConfig();
  const activeProvider = Object.values(config.providers).find((provider) => provider.enabled && provider.configured);
  return {
    runtimes: buildBrainRuntimeCatalog({
      codexDetected: canRunConfiguredCli("SPA_CODEX_CLI_PATH", "codex"),
      claudeCodeDetected: canRunConfiguredCli("SPA_CLAUDE_CODE_CLI_PATH", "claude"),
      modelProviderConfigured: Boolean(activeProvider),
      modelProviderName: activeProvider?.provider ?? "Model API",
      model: activeProvider?.model ?? "",
      provider: activeProvider?.provider
    })
  };
}

export function buildBrainAgents(): BrainAgentProfilesResponse {
  return { agents: builtInBrainAgentProfiles };
}

export function buildBrainSkills(): BrainSkillsResponse {
  return { skills: builtInBrainSkillManifests };
}
```

- [ ] **Step 4: Add server endpoints**

In `src/core/server.ts`, import the registry helpers:

```ts
import { buildBrainAgents, buildBrainRuntimes, buildBrainSkills } from "./brain-agent-registry";
```

Add query schema near existing Brain schemas:

```ts
const brainRunsQuerySchema = z.object({
  action_key: z.string().optional(),
  target_ref: z.string().optional(),
  agent_id: z.enum(brainAgentProfileIds).optional(),
  runtime_id: z.string().optional(),
  status: z.enum(actionRunStatuses).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional()
});
```

Ensure `brainAgentProfileIds` and `actionRunStatuses` are imported from `../shared/types`.

Add endpoints near existing `/brain/config` routes:

```ts
app.get("/brain/runtimes", (_request, response) => {
  response.json(buildBrainRuntimes(store));
});

app.get("/brain/agents", (_request, response) => {
  response.json(buildBrainAgents());
});

app.get("/brain/skills", (_request, response) => {
  response.json(buildBrainSkills());
});

app.get("/brain/runs", (request, response, next) => {
  try {
    response.json({ runs: store.listActionRuns(brainRunsQuerySchema.parse(request.query)) });
  } catch (error) {
    next(error);
  }
});

app.get("/brain/runs/:id", (request, response) => {
  const run = store.getActionRun(request.params.id);
  if (!run) {
    response.status(404).json({ error: `action run not found: ${request.params.id}` });
    return;
  }
  response.json(run);
});
```

- [ ] **Step 5: Run API tests**

Run:

```bash
npm test -- src/core/brain-agent-api.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit Task 3**

```bash
git add src/core/brain-agent-registry.ts src/core/brain-agent-api.test.ts src/core/server.ts
git commit -m "feat: expose brain agent registry api"
```

---

### Task 4: Renderer API And Brain Workspace Shell

**Files:**
- Modify: `src/renderer/api.ts`
- Modify: `src/renderer/features/agent/agent-workspace.tsx`
- Create: `src/renderer/features/agent/brain-workspace.tsx`
- Create: `src/renderer/features/agent/brain-workspace.test.tsx`

- [ ] **Step 1: Write failing Brain workspace test**

Create `src/renderer/features/agent/brain-workspace.test.tsx`:

```tsx
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import { BrainWorkspace } from "./brain-workspace";

const api = vi.hoisted(() => ({
  loadBrainAgents: vi.fn(),
  loadBrainConfig: vi.fn(),
  loadBrainPrompts: vi.fn(),
  loadBrainRuntimes: vi.fn(),
  loadBrainRuns: vi.fn(),
  loadBrainSkills: vi.fn(),
  loadProductSettings: vi.fn(),
  testBrain: vi.fn(),
  updateBrainConfigs: vi.fn(),
  updateBrainPrompt: vi.fn(),
  updateProductSettings: vi.fn()
}));

vi.mock("../../api", () => api);

function mockBrainApi() {
  api.loadBrainRuntimes.mockResolvedValue({
    runtimes: [
      {
        id: "codex-cli",
        name: "Codex CLI",
        kind: "local_agent",
        status: "detected",
        recommended: true,
        source: "safe_cli_detection",
        capabilities: ["chat", "structured_output", "filesystem", "coding"],
        assigned_agent_ids: ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"],
        detail: "Recommended default local agent runtime."
      }
    ]
  });
  api.loadBrainAgents.mockResolvedValue({
    agents: [
      {
        id: "inbox-compile-agent",
        name: "Inbox Compile Agent",
        summary: "Converts raw leads.",
        default_runtime_id: "codex-cli",
        fallback_runtime_id: "model-api-provider",
        trigger_summary: "Run Triage.",
        output_summary: "One primary artifact.",
        skill_ids: ["source-normalize"],
        advanced_entrypoints: ["view_prompt", "open_with", "reveal_folder"]
      }
    ]
  });
  api.loadBrainSkills.mockResolvedValue({
    skills: [
      {
        id: "source-normalize",
        name: "Source normalize",
        summary: "Preserves provenance.",
        source: "factory",
        version: "1.0.0",
        required_capabilities: ["chat", "structured_output"],
        used_by_agent_ids: ["inbox-compile-agent"]
      }
    ]
  });
  api.loadBrainRuns.mockResolvedValue({ runs: [] });
  api.loadBrainConfig.mockResolvedValue({
    providers: {
      openai: { provider: "openai", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
      deepseek: { provider: "deepseek", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
      glm: { provider: "glm", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
      custom: { provider: "custom", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false }
    }
  });
  api.loadBrainPrompts.mockResolvedValue({ prompts: {} });
  api.loadProductSettings.mockResolvedValue({ auto_compile_new_leads: false, archive_vault_path: "" });
}

describe("BrainWorkspace", () => {
  beforeEach(() => {
    mockBrainApi();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows Brain V0 surfaces and recommended Codex runtime", async () => {
    render(<BrainWorkspace t={createTranslator("en")} />);

    expect(await screen.findByRole("button", { name: "Runtimes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Agents" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skills" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Runs" })).toBeTruthy();
    expect(await screen.findByText("Codex CLI")).toBeTruthy();
    expect(screen.getByText("Recommended")).toBeTruthy();
  });

  it("keeps Agent Profile lightweight and exposes advanced file actions", async () => {
    const user = userEvent.setup();
    render(<BrainWorkspace t={createTranslator("en")} />);

    await user.click(await screen.findByRole("button", { name: "Agents" }));
    const detail = await screen.findByLabelText("Agent detail");

    expect(within(detail).getByText("Inbox Compile Agent")).toBeTruthy();
    expect(within(detail).getByText("Open with...")).toBeTruthy();
    expect(within(detail).queryByText("stage JSON")).toBeNull();
  });
});
```

- [ ] **Step 2: Run failing renderer test**

Run:

```bash
npm test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: FAIL because `BrainWorkspace` does not exist.

- [ ] **Step 3: Add renderer API functions**

In `src/renderer/api.ts`, import the new response types and add:

```ts
export async function loadBrainRuntimes(): Promise<BrainRuntimeCatalogResponse> {
  return apiGet("/brain/runtimes");
}

export async function loadBrainAgents(): Promise<BrainAgentProfilesResponse> {
  return apiGet("/brain/agents");
}

export async function loadBrainSkills(): Promise<BrainSkillsResponse> {
  return apiGet("/brain/skills");
}

export async function loadBrainRuns(filters: ActionRunFilters = {}): Promise<BrainRunsResponse> {
  return apiGet(`/brain/runs${buildQuery(filters)}`);
}

export async function loadBrainRun(id: string): Promise<ActionRun> {
  return apiGet(`/brain/runs/${id}`);
}
```

- [ ] **Step 4: Create Brain workspace shell**

Create `src/renderer/features/agent/brain-workspace.tsx`:

```tsx
import { BrainCircuit, FileText, PlayCircle, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import {
  loadBrainAgents,
  loadBrainRuns,
  loadBrainRuntimes,
  loadBrainSkills
} from "../../api";
import type { Translator } from "../../i18n";
import type { ActionRun, BrainAgentProfile, BrainRuntime, BrainSkillManifest } from "../../types";

type BrainWorkspaceTab = "runtimes" | "agents" | "skills" | "runs" | "model";

export function BrainWorkspace({ t }: { t: Translator }) {
  const [activeTab, setActiveTab] = useState<BrainWorkspaceTab>("runtimes");
  const [runtimes, setRuntimes] = useState<BrainRuntime[]>([]);
  const [agents, setAgents] = useState<BrainAgentProfile[]>([]);
  const [skills, setSkills] = useState<BrainSkillManifest[]>([]);
  const [runs, setRuns] = useState<ActionRun[]>([]);
  const [message, setMessage] = useState<string | undefined>();

  async function load() {
    setMessage(undefined);
    try {
      const [runtimeResponse, agentResponse, skillResponse, runResponse] = await Promise.all([
        loadBrainRuntimes(),
        loadBrainAgents(),
        loadBrainSkills(),
        loadBrainRuns({ limit: 50 })
      ]);
      setRuntimes(runtimeResponse.runtimes);
      setAgents(agentResponse.agents);
      setSkills(skillResponse.skills);
      setRuns(runResponse.runs);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to load Brain workspace.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="brain-v0-panel">
      <div className="brain-v0-head">
        <div>
          <span className="type-pill type-gap">Brain</span>
          <h2>Agent workbench</h2>
          <p>Built-in agents, local runtimes, managed skills, and AI action runs.</p>
        </div>
        <button className="mini-button" type="button" onClick={() => void load()}>
          <RefreshCw size={16} />
          <span>{t("common.refresh")}</span>
        </button>
      </div>
      {message ? <div className="info-banner warning">{message}</div> : null}
      <div className="brain-v0-tabs" role="tablist" aria-label="Brain sections">
        {[
          ["runtimes", "Runtimes", BrainCircuit],
          ["agents", "Agents", Sparkles],
          ["skills", "Skills", FileText],
          ["runs", "Runs", PlayCircle]
        ].map(([key, label, Icon]) => (
          <button
            key={key as string}
            className={activeTab === key ? "active" : ""}
            type="button"
            onClick={() => setActiveTab(key as BrainWorkspaceTab)}
          >
            <Icon size={16} />
            <span>{label as string}</span>
          </button>
        ))}
      </div>
      {activeTab === "runtimes" ? <RuntimeList runtimes={runtimes} /> : null}
      {activeTab === "agents" ? <AgentProfiles agents={agents} skills={skills} /> : null}
      {activeTab === "skills" ? <SkillLibrary skills={skills} /> : null}
      {activeTab === "runs" ? <RunsList runs={runs} /> : null}
    </div>
  );
}

function RuntimeList({ runtimes }: { runtimes: BrainRuntime[] }) {
  return (
    <div className="brain-v0-grid">
      {runtimes.map((runtime) => (
        <article className="brain-v0-card" key={runtime.id}>
          <div className="brain-v0-card-head">
            <strong>{runtime.name}</strong>
            <span>{runtime.recommended ? "Recommended" : runtime.status}</span>
          </div>
          <p>{runtime.detail}</p>
          <div className="brain-v0-chip-row">
            {runtime.capabilities.map((capability) => (
              <span key={capability}>{capability.replaceAll("_", " ")}</span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function AgentProfiles({ agents, skills }: { agents: BrainAgentProfile[]; skills: BrainSkillManifest[] }) {
  const selected = agents.find((agent) => agent.id === "inbox-compile-agent") ?? agents[0];
  const selectedSkills = skills.filter((skill) => selected?.skill_ids.includes(skill.id));
  return (
    <div className="brain-v0-detail-layout">
      <div className="brain-v0-list">
        {agents.map((agent) => (
          <article className={agent.id === selected?.id ? "brain-v0-list-item active" : "brain-v0-list-item"} key={agent.id}>
            <strong>{agent.name}</strong>
            <p>{agent.summary}</p>
          </article>
        ))}
      </div>
      {selected ? (
        <section className="brain-v0-detail" aria-label="Agent detail">
          <h3>{selected.name}</h3>
          <p>{selected.summary}</p>
          <div className="pipeline-strip">
            <div><span>Runtime</span><strong>{selected.default_runtime_id}</strong></div>
            <div><span>Trigger</span><strong>{selected.trigger_summary}</strong></div>
            <div><span>Output</span><strong>{selected.output_summary}</strong></div>
          </div>
          <h4>Skill set</h4>
          <div className="brain-v0-chip-row">
            {selectedSkills.map((skill) => (
              <span key={skill.id}>{skill.name}</span>
            ))}
          </div>
          <div className="brain-v0-advanced">
            <strong>Advanced</strong>
            <button className="mini-button" type="button">View prompt</button>
            <button className="mini-button" type="button">Open with...</button>
            <button className="mini-button" type="button">Reveal folder</button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SkillLibrary({ skills }: { skills: BrainSkillManifest[] }) {
  return (
    <div className="brain-v0-grid">
      {skills.map((skill) => (
        <article className="brain-v0-card" key={skill.id}>
          <strong>{skill.name}</strong>
          <p>{skill.summary}</p>
          <small>{skill.source} · v{skill.version}</small>
        </article>
      ))}
    </div>
  );
}

function RunsList({ runs }: { runs: ActionRun[] }) {
  return (
    <div className="brain-v0-grid">
      {runs.length === 0 ? <div className="empty-detail">No AI runs yet.</div> : null}
      {runs.map((run) => (
        <article className="brain-v0-card" key={run.id}>
          <div className="brain-v0-card-head">
            <strong>{run.action_key}</strong>
            <span>{run.status}</span>
          </div>
          <p>{run.input_summary || run.target_ref}</p>
        </article>
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Replace inline BrainPanel usage**

In `src/renderer/features/agent/agent-workspace.tsx`, import `BrainWorkspace`:

```ts
import { BrainWorkspace } from "./brain-workspace";
```

Then replace:

```tsx
<BrainPanel t={t} />
```

with:

```tsx
<BrainWorkspace t={t} />
```

Leave the legacy `BrainPanel` function in place during this task if removing it creates a large diff. Remove it in Task 5 after the new workspace has equivalent model-provider config access.

- [ ] **Step 6: Run renderer test**

Run:

```bash
npm test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Commit Task 4**

```bash
git add src/renderer/api.ts src/renderer/features/agent/agent-workspace.tsx src/renderer/features/agent/brain-workspace.tsx src/renderer/features/agent/brain-workspace.test.tsx
git commit -m "feat: add brain workspace shell"
```

---

### Task 5: Skills And Model Provider Detail UX

**Files:**
- Modify: `src/renderer/features/agent/brain-workspace.tsx`
- Modify: `src/renderer/features/agent/brain-workspace.test.tsx`
- Modify: `src/renderer/features/agent/agent-workspace.tsx`

- [ ] **Step 1: Add failing tests for Skill actions and legacy model config access**

Append to `src/renderer/features/agent/brain-workspace.test.tsx`:

```tsx
it("shows Skill Detail with local-file editing actions", async () => {
  const user = userEvent.setup();
  render(<BrainWorkspace t={createTranslator("en")} />);

  await user.click(await screen.findByRole("button", { name: "Skills" }));
  const skillCard = await screen.findByText("Source normalize");

  expect(skillCard).toBeTruthy();
  expect(screen.getByRole("button", { name: "Open with..." })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reveal folder" })).toBeTruthy();
});

it("keeps Model API Provider configuration reachable without making it the Brain default", async () => {
  const user = userEvent.setup();
  render(<BrainWorkspace t={createTranslator("en")} />);

  await user.click(await screen.findByRole("button", { name: "Model API" }));

  expect(screen.getByText("Model API Provider")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Save config/i })).toBeTruthy();
});
```

- [ ] **Step 2: Run failing tests**

Run:

```bash
npm test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: FAIL because `Model API` and Skill local-file actions are not fully implemented.

- [ ] **Step 3: Move model-provider config into `BrainWorkspace`**

Copy the provider config state and handlers from the old `BrainPanel` into a `ModelProviderConfig` child component inside `src/renderer/features/agent/brain-workspace.tsx`. Keep the visible heading as `Model API Provider`, not `Active Brain Provider`.

The component signature should be:

```tsx
function ModelProviderConfig({ t }: { t: Translator }) {
  // use loadBrainConfig, loadBrainPrompts, loadProductSettings, testBrain,
  // updateBrainConfigs, updateBrainPrompt, updateProductSettings
}
```

Use the current `BrainPanel` field labels and save/test behavior so existing provider settings keep working.

- [ ] **Step 4: Add `Model API` tab**

In the `BrainWorkspaceTab` union add `"model"` and include a tab button:

```tsx
["model", "Model API", BrainCircuit],
```

Render:

```tsx
{activeTab === "model" ? <ModelProviderConfig t={t} /> : null}
```

- [ ] **Step 5: Make Skill Detail local-file actions explicit**

Update `SkillLibrary` in `brain-workspace.tsx` so each card includes:

```tsx
<div className="brain-v0-card-actions">
  <button className="mini-button" type="button">Open detail</button>
  <button className="mini-button" type="button">Open with...</button>
  <button className="mini-button" type="button">Reveal folder</button>
</div>
```

No OS file launching is required in this task. Buttons are visible product affordances. Actual desktop bridge wiring can happen after Wails/native file-open APIs are available.

- [ ] **Step 6: Remove old inline `BrainPanel` from `agent-workspace.tsx`**

Delete the old `BrainPanel` function only after `ModelProviderConfig` is in `brain-workspace.tsx` and tests pass. Keep imports tidy by removing unused BrainPanel-only imports from `agent-workspace.tsx`.

- [ ] **Step 7: Run focused renderer tests**

Run:

```bash
npm test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 8: Commit Task 5**

```bash
git add src/renderer/features/agent/brain-workspace.tsx src/renderer/features/agent/brain-workspace.test.tsx src/renderer/features/agent/agent-workspace.tsx
git commit -m "feat: add brain skills and model provider views"
```

---

### Task 6: ActionRun Service And Existing AI Action Wrappers

**Files:**
- Create: `src/core/services/action-run-service.ts`
- Modify: `src/core/server.ts`
- Modify: `src/core/services/ai-compile-service.test.ts`
- Modify: `src/core/services/ai-compile-service.ts`

- [ ] **Step 1: Write failing service test around Lead Compile ActionRun**

Append to `src/core/services/ai-compile-service.test.ts`:

```ts
it("records ActionRun state for lead distribution compile failures", async () => {
  const { dir, store } = makeStore();
  try {
    store.updateBrainConfig({
      openai: {
        base_url: "https://brain.test/v1",
        api_key: "",
        model: "vision-test",
        enabled: true
      }
    });
    const lead = store.createLead({
      source: "im:telegram",
      content: "Captured photo from telegram",
      summary: "Captured photo from telegram",
      meta: { modality: "image" }
    });
    const service = new AiCompileService(store);

    await service.compileLeadDistribution(lead.id);

    const runs = store.listActionRuns({ action_key: "lead.compile", target_ref: `lead:${lead.id}` });
    expect(runs[0]).toMatchObject({
      agent_id: "inbox-compile-agent",
      status: "failed"
    });
    expect(runs[0]?.compact_trace.join(" ")).toContain("technical failure");
  } finally {
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
```

- [ ] **Step 2: Run failing test**

Run:

```bash
npm test -- src/core/services/ai-compile-service.test.ts
```

Expected: FAIL because `AiCompileService` does not create ActionRuns.

- [ ] **Step 3: Add ActionRun service helper**

Create `src/core/services/action-run-service.ts`:

```ts
import type { ActionRun, ActionRunInput, ActionRunPatch } from "../../shared/types";
import type { MemoryStore } from "../db";

export class ActionRunService {
  constructor(private readonly store: MemoryStore) {}

  start(input: ActionRunInput): ActionRun {
    const run = this.store.createActionRun(input);
    return this.store.updateActionRun(run.id, {
      status: input.execution_mode === "task" ? "starting" : "running",
      started_at: new Date().toISOString()
    });
  }

  succeed(id: string, patch: Pick<ActionRunPatch, "result_ref" | "compact_trace" | "advanced_diagnostics"> = {}): ActionRun {
    return this.store.updateActionRun(id, {
      ...patch,
      status: "succeeded",
      completed_at: new Date().toISOString(),
      error: null
    });
  }

  fail(id: string, error: string, patch: Pick<ActionRunPatch, "compact_trace" | "advanced_diagnostics"> = {}): ActionRun {
    return this.store.updateActionRun(id, {
      ...patch,
      status: "failed",
      completed_at: new Date().toISOString(),
      error
    });
  }
}
```

- [ ] **Step 4: Wrap lead distribution compile**

In `src/core/services/ai-compile-service.ts`, import `ActionRunService` and create a run after the existing Lead lookup/skip checks have resolved `lead`, before the provider call:

```ts
const actionRuns = new ActionRunService(this.store);
const actionRun = actionRuns.start({
  action_key: "lead.compile",
  target_ref: `lead:${leadId}`,
  agent_id: "inbox-compile-agent",
  runtime_id: "model-api-provider",
  skill_ids: ["source-normalize", "modality-understand", "route-transform", "materialize-trace"],
  input_summary: lead.summary || lead.content || "Lead compile"
});
```

On successful compile, call:

```ts
actionRuns.succeed(actionRun.id, {
  result_ref: `lead:${leadId}`,
  compact_trace: ["Normalize: lead source preserved", "Understand: source content analyzed", "Route+Transform: target decision stored", "Materialize: artifact creation prepared"]
});
```

On technical failure, call:

```ts
actionRuns.fail(actionRun.id, error instanceof Error ? error.message : "lead_distribution_compile_failed", {
  compact_trace: ["Normalize: lead source preserved", "Understand: technical failure", "Result: kept as retryable Lead"]
});
```

Keep existing `compile_failed` Lead metadata behavior unchanged.

- [ ] **Step 5: Run AI compile tests**

Run:

```bash
npm test -- src/core/services/ai-compile-service.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit Task 6**

```bash
git add src/core/services/action-run-service.ts src/core/services/ai-compile-service.ts src/core/services/ai-compile-service.test.ts
git commit -m "feat: record lead compile action runs"
```

---

### Task 7: Renderer ActionRun Hook And Lead Button State

**Files:**
- Create: `src/renderer/features/agent/use-action-run-state.ts`
- Create: `src/renderer/features/agent/use-action-run-state.test.ts`
- Modify: `src/renderer/App.tsx`
- Modify: `src/renderer/features/inbox/lead-panel.tsx`

- [ ] **Step 1: Write failing hook tests**

Create `src/renderer/features/agent/use-action-run-state.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { deriveActionRunButtonState } from "./use-action-run-state";
import type { ActionRun } from "../../types";

function run(status: ActionRun["status"]): ActionRun {
  return {
    id: `run-${status}`,
    created_at: "2026-05-26T00:00:00.000Z",
    updated_at: "2026-05-26T00:00:00.000Z",
    action_key: "lead.compile",
    target_ref: "lead:one",
    agent_id: "inbox-compile-agent",
    runtime_id: "codex-cli",
    skill_ids: ["source-normalize"],
    status,
    execution_mode: "inline",
    trigger_source: "manual",
    input_summary: "",
    compact_trace: [],
    advanced_diagnostics: {}
  };
}

describe("deriveActionRunButtonState", () => {
  it("disables while starting or running", () => {
    expect(deriveActionRunButtonState(run("starting")).disabled).toBe(true);
    expect(deriveActionRunButtonState(run("running")).disabled).toBe(true);
  });

  it("offers retry copy after failure", () => {
    expect(deriveActionRunButtonState(run("failed")).label).toBe("Retry");
    expect(deriveActionRunButtonState(run("failed")).disabled).toBe(false);
  });

  it("falls back to the default label without an active run", () => {
    expect(deriveActionRunButtonState(undefined, "Run Triage")).toEqual({
      disabled: false,
      label: "Run Triage",
      spinning: false
    });
  });
});
```

- [ ] **Step 2: Run failing hook tests**

Run:

```bash
npm test -- src/renderer/features/agent/use-action-run-state.test.ts
```

Expected: FAIL because the hook module does not exist.

- [ ] **Step 3: Implement ActionRun state helper**

Create `src/renderer/features/agent/use-action-run-state.ts`:

```ts
import type { ActionRun } from "../../types";

export interface ActionRunButtonState {
  disabled: boolean;
  label: string;
  spinning: boolean;
}

export function deriveActionRunButtonState(run: ActionRun | undefined, defaultLabel = "Run"): ActionRunButtonState {
  if (!run) return { disabled: false, label: defaultLabel, spinning: false };
  if (run.status === "starting") return { disabled: true, label: "Starting", spinning: true };
  if (run.status === "running") return { disabled: true, label: "Running", spinning: true };
  if (run.status === "failed") return { disabled: false, label: "Retry", spinning: false };
  if (run.status === "cancelled") return { disabled: false, label: "Retry", spinning: false };
  return { disabled: false, label: defaultLabel, spinning: false };
}

export function findActiveActionRun(runs: ActionRun[], actionKey: string, targetRef: string): ActionRun | undefined {
  return runs.find((run) => run.action_key === actionKey && run.target_ref === targetRef);
}
```

- [ ] **Step 4: Add recent runs to App state**

In `src/renderer/App.tsx`, import `loadBrainRuns` and `ActionRun`, then add:

```ts
const [actionRuns, setActionRuns] = useState<ActionRun[]>([]);
```

Inside the main refresh flow, add:

```ts
const brainRuns = await loadBrainRuns({ limit: 100 });
setActionRuns(brainRuns.runs);
```

If the refresh function currently has a fixed `Promise.all`, add `loadBrainRuns({ limit: 100 })` to that list and assign its result alongside leads/threads/settings.

- [ ] **Step 5: Pass active Lead ActionRun into LeadPanel**

In `src/renderer/App.tsx`, when rendering `LeadPanel`, compute:

```ts
const selectedLeadActionRun = selectedLead ? actionRuns.find((run) => run.action_key === "lead.compile" && run.target_ref === `lead:${selectedLead.id}`) : undefined;
```

Pass:

```tsx
actionRun={selectedLeadActionRun}
```

- [ ] **Step 6: Update LeadPanel buttons**

In `src/renderer/features/inbox/lead-panel.tsx`, import:

```ts
import { deriveActionRunButtonState } from "../agent/use-action-run-state";
import type { ActionRun } from "../../types";
```

Add prop:

```ts
actionRun?: ActionRun;
```

Inside the component:

```ts
const runTriageState = deriveActionRunButtonState(actionRun, t("common.runTriage"));
```

Use it for the Run Pipeline and Run Triage buttons:

```tsx
<button className="mini-button" disabled={disabled || runTriageState.disabled} type="button" onClick={() => void onProcess(draft)}>
  {runTriageState.spinning ? <Loader2 size={16} className="spin" /> : <BrainCircuit size={16} />}
  <span>{runTriageState.label}</span>
</button>
```

- [ ] **Step 7: Run focused tests**

Run:

```bash
npm test -- src/renderer/features/agent/use-action-run-state.test.ts
npm test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 8: Commit Task 7**

```bash
git add src/renderer/features/agent/use-action-run-state.ts src/renderer/features/agent/use-action-run-state.test.ts src/renderer/App.tsx src/renderer/features/inbox/lead-panel.tsx
git commit -m "feat: derive lead ai button state from action runs"
```

---

### Task 8: Runs Detail UX And Styles

**Files:**
- Modify: `src/renderer/features/agent/brain-workspace.tsx`
- Modify: `src/renderer/features/agent/brain-workspace.test.tsx`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Add failing Runs detail test**

Append to `src/renderer/features/agent/brain-workspace.test.tsx`:

```tsx
it("shows failed Run recovery and collapsed advanced diagnostics", async () => {
  api.loadBrainRuns.mockResolvedValueOnce({
    runs: [
      {
        id: "run-failed",
        created_at: "2026-05-26T00:00:00.000Z",
        updated_at: "2026-05-26T00:00:01.000Z",
        action_key: "lead.compile",
        target_ref: "lead:tg_418",
        agent_id: "inbox-compile-agent",
        runtime_id: "codex-cli",
        skill_ids: ["source-normalize", "modality-understand"],
        status: "failed",
        execution_mode: "inline",
        trigger_source: "manual",
        input_summary: "Telegram image lead",
        compact_trace: ["Normalize: Telegram photo lead", "Understand: blocked by missing vision"],
        advanced_diagnostics: { prompt_fingerprint: "abc123", stderr: "vision unavailable" },
        error: "missing_vision_runtime"
      }
    ]
  });
  const user = userEvent.setup();
  render(<BrainWorkspace t={createTranslator("en")} />);

  await user.click(await screen.findByRole("button", { name: "Runs" }));

  expect(await screen.findByText("lead.compile")).toBeTruthy();
  expect(screen.getByText("missing_vision_runtime")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Retry with compatible runtime" })).toBeTruthy();
  expect(screen.queryByText("abc123")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Advanced diagnostics" }));
  expect(screen.getByText("abc123")).toBeTruthy();
});
```

- [ ] **Step 2: Run failing test**

Run:

```bash
npm test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: FAIL because Runs detail is still minimal.

- [ ] **Step 3: Implement Runs detail**

In `brain-workspace.tsx`, update `RunsList` to keep selected run state and render detail:

```tsx
function RunsList({ runs }: { runs: ActionRun[] }) {
  const [selectedRunId, setSelectedRunId] = useState<string | undefined>(runs[0]?.id);
  const selectedRun = runs.find((run) => run.id === selectedRunId) ?? runs[0];
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  return (
    <div className="brain-v0-detail-layout">
      <div className="brain-v0-list">
        {runs.length === 0 ? <div className="empty-detail">No AI runs yet.</div> : null}
        {runs.map((run) => (
          <button
            className={run.id === selectedRun?.id ? "brain-v0-list-item active" : "brain-v0-list-item"}
            key={run.id}
            type="button"
            onClick={() => {
              setSelectedRunId(run.id);
              setDiagnosticsOpen(false);
            }}
          >
            <strong>{run.action_key}</strong>
            <p>{run.input_summary || run.target_ref}</p>
            <span>{run.status}</span>
          </button>
        ))}
      </div>
      {selectedRun ? (
        <section className="brain-v0-detail" aria-label="Run detail">
          <h3>{selectedRun.action_key}</h3>
          <p>{selectedRun.error ?? selectedRun.input_summary ?? selectedRun.target_ref}</p>
          <div className="pipeline-strip">
            <div><span>Target</span><strong>{selectedRun.target_ref}</strong></div>
            <div><span>Agent</span><strong>{selectedRun.agent_id}</strong></div>
            <div><span>Runtime</span><strong>{selectedRun.runtime_id}</strong></div>
          </div>
          {selectedRun.status === "failed" ? (
            <div className="info-banner warning">
              <strong>Recovery</strong>
              <p>This AI action failed and can be retried without overwriting the failed run.</p>
              <button className="mini-button" type="button">Retry with compatible runtime</button>
            </div>
          ) : null}
          <h4>User-facing trace</h4>
          <ul className="brain-v0-trace">
            {selectedRun.compact_trace.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <button className="mini-button" type="button" onClick={() => setDiagnosticsOpen((open) => !open)}>
            Advanced diagnostics
          </button>
          {diagnosticsOpen ? (
            <pre className="brain-v0-diagnostics">{JSON.stringify(selectedRun.advanced_diagnostics, null, 2)}</pre>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 4: Add styles**

In `src/renderer/styles.css`, add:

```css
.brain-v0-panel {
  display: grid;
  gap: 16px;
}

.brain-v0-head,
.brain-v0-card-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.brain-v0-tabs,
.brain-v0-chip-row,
.brain-v0-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.brain-v0-tabs button,
.brain-v0-list-item {
  border: 1px solid var(--line);
  background: var(--panel);
  border-radius: 14px;
  padding: 10px 12px;
}

.brain-v0-tabs button.active,
.brain-v0-list-item.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.brain-v0-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}

.brain-v0-card,
.brain-v0-detail,
.brain-v0-list {
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--panel);
  padding: 16px;
}

.brain-v0-detail-layout {
  display: grid;
  grid-template-columns: minmax(260px, 340px) 1fr;
  gap: 14px;
}

.brain-v0-list {
  display: grid;
  gap: 10px;
  align-content: start;
}

.brain-v0-chip-row span {
  padding: 6px 9px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 700;
}

.brain-v0-advanced {
  margin-top: 14px;
  padding: 12px;
  border: 1px dashed var(--line);
  border-radius: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.brain-v0-trace {
  margin: 10px 0;
  padding-left: 18px;
  color: var(--muted);
}

.brain-v0-diagnostics {
  max-height: 260px;
  overflow: auto;
  border-radius: 14px;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
}
```

- [ ] **Step 5: Run renderer tests**

Run:

```bash
npm test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 6: Commit Task 8**

```bash
git add src/renderer/features/agent/brain-workspace.tsx src/renderer/features/agent/brain-workspace.test.tsx src/renderer/styles.css
git commit -m "feat: add brain runs recovery view"
```

---

### Task 9: Topic AI Actions And Full Verification

**Files:**
- Modify: `src/core/server.ts`
- Modify: `src/renderer/features/topics/topic-workspace.tsx`
- Modify: `src/renderer/features/topics/topic-report-composer.test.tsx`
- Modify: `prd/change-log.md`

- [ ] **Step 1: Add Topic ActionRun coverage**

In `src/core/brain-agent-api.test.ts`, add:

```ts
it("records ActionRun for topic AI highlight", async () => {
  await withBrainApi(async ({ baseUrl, store }) => {
    store.createThread({
      type: "idea",
      title: "Metrics admin launch",
      description: "Metrics admin workbench shipped.",
      classification_tags: ["Metrics"],
      knowledge_tags: []
    });

    const response = await fetch(`${baseUrl}/topics/${encodeURIComponent("Metrics")}/report-highlight`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signal_ids: [] })
    });
    expect(response.ok).toBe(true);

    const runs = store.listActionRuns({ action_key: "topic.ai_highlight", target_ref: "topic:Metrics" });
    expect(runs[0]).toMatchObject({
      agent_id: "topic-report-editor-agent",
      status: "succeeded"
    });
  });
});
```

- [ ] **Step 2: Run failing API test**

Run:

```bash
npm test -- src/core/brain-agent-api.test.ts
```

Expected: FAIL because topic highlight does not create ActionRun records yet.

- [ ] **Step 3: Wrap topic highlight endpoint**

In `src/core/server.ts`, inside `/topics/:name/report-highlight`, create an ActionRun before AI/fallback logic:

```ts
const actionRuns = new ActionRunService(store);
const actionRun = actionRuns.start({
  action_key: "topic.ai_highlight",
  target_ref: `topic:${topicName}`,
  agent_id: "topic-report-editor-agent",
  runtime_id: selected.configured ? "model-api-provider" : "model-api-provider",
  skill_ids: ["topic-ai-highlight"],
  input_summary: `Highlight ${selectedSignals.length} signal(s) for ${topicName}`
});
```

After response run is built successfully:

```ts
actionRuns.succeed(actionRun.id, {
  result_ref: `topic:${topicName}`,
  compact_trace: [
    `Selected ${selectedSignals.length} signal(s)`,
    run.source === "llm" ? "AI highlight completed" : `Fallback highlight: ${run.reason ?? "provider unavailable"}`
  ],
  advanced_diagnostics: { highlight_run_id: run.run_id, source: run.source, reason: run.reason }
});
```

In the `catch` branch, call:

```ts
actionRuns.fail(actionRun.id, error instanceof Error ? error.message : "topic_ai_highlight_failed", {
  compact_trace: [`Selected ${selectedSignals.length} signal(s)`, "AI highlight failed", "Fallback result returned when available"]
});
```

- [ ] **Step 4: Add renderer ActionRun refresh after topic actions**

In `src/renderer/features/topics/topic-workspace.tsx`, after `highlightTopicReportSignals` and `createWeeklyDraft` complete, call the existing parent refresh or a local `loadBrainRuns({ limit: 100 })` if TopicWorkspace owns its own action state. Keep UI button state local in this task if plumbing global ActionRun state would make the diff too large; the Brain Runs page must still show the new records after refresh.

- [ ] **Step 5: Run focused tests**

Run:

```bash
npm test -- src/core/brain-agent-api.test.ts
npm test -- src/renderer/features/topics/topic-report-composer.test.tsx
```

Expected: PASS.

- [ ] **Step 6: Update change log**

Add to `prd/change-log.md` under `2026-05-26`:

```md
- Implemented Brain V0 foundations: runtime/agent/skill registry APIs, ActionRun persistence, Brain Agents/Skills/Runs UI, and ActionRun-backed Lead Compile plus Topic AI Highlight observability.
```

- [ ] **Step 7: Run full verification**

Run:

```bash
npm test
npm run typecheck
```

Expected: both PASS.

- [ ] **Step 8: Commit Task 9**

```bash
git add src/core/server.ts src/core/brain-agent-api.test.ts src/renderer/features/topics/topic-workspace.tsx src/renderer/features/topics/topic-report-composer.test.tsx prd/change-log.md
git commit -m "feat: track topic ai action runs"
```

---

## Self-Review

- Spec coverage: Runtime defaults, `Local SPA Core` diagnostics-only rule, built-in Agents, Skill management, ActionRun lifecycle, Brain Runs boundary, failure recovery, and advanced diagnostics are each covered by at least one task.
- Intentional deferral: Actual OS-level `Open with...` / `Reveal folder` bridge is not wired in this plan because Wails/native file-open API design is separate shell work. V0 still exposes the product entry points and keeps editing local-file based.
- Connector boundary: Telegram/SeaTalk sync jobs are not moved into Brain Runs. The plan only links AI actions that may be triggered by connector-created Leads or Topic workflows.
- Testing: Each major slice starts with a failing test and ends with focused tests plus a final full-suite/typecheck pass.
