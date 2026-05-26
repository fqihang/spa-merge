# Inbox Compile Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the lean Inbox Compile workflow where one Lead becomes one primary artifact, AI performs source-aware understanding and transformation, successful Leads leave active Inbox as `materialized`, and user corrections become local prompt-quality feedback.

**Architecture:** Keep the existing `Lead` and `Thread` tables as the durable core, and layer lean artifact cards into `thread.meta.lean_artifact` for compatibility instead of adding many schema columns. Compile is a four-stage pipeline: normalize source, understand content, route plus transform, then materialize. Technical failures keep the Lead retryable; business ambiguity becomes a `follow_up`.

**Tech Stack:** TypeScript, SQLite via `MemoryStore`, Express API, Zod-compatible shared contracts, Vitest, React renderer, Wails-compatible JSON API contracts.

---

## Scope Boundary

Included:

- Add `materialized` Lead status and hide materialized Leads from active Inbox.
- Define a lean artifact contract for `follow_up`, `badcase`, `goodcase`, `idea`, and `verification` as product-facing `Insight`.
- Convert existing `Thread` fields to and from lean artifact cards through shared helpers.
- Update Lead distribution compile to request one primary artifact and store a four-stage compact trace.
- Treat technical/model/asset/vision/JSON failures as retryable Lead compile failures.
- Treat uncertain business/content classification as `follow_up`.
- Update artifact detail view from a form-first layout to an assistant note layout.
- Store correction events locally and expose a simple "Mark wrong" and "Recompile as" path.
- Update Topic workspace into a lightweight newest-first Focus Feed with lenses.
- Update PRD files after behavior changes are implemented.

Not included:

- New database tables for analytics-grade feedback aggregation.
- External upload of prompt-quality feedback.
- Full Admin prompt review workspace changes.
- Any Electron shell work.

## File Structure

- Create `src/shared/lean-artifacts.ts`: lean artifact types, artifact-card validators, legacy `Thread` mapping helpers, and compact compile trace helpers.
- Create `src/shared/lean-artifacts.test.ts`: unit coverage for mapping and defensive fallbacks.
- Modify `src/shared/types.ts`: add `materialized` to `leadStatuses` and add shared feedback event types if they are kept in the existing shared type barrel.
- Modify `src/core/services/ai-compile-service.ts`: parse new Lead distribution output, normalize legacy output, write `compile_failed` metadata, write `compile_trace`, and place `lean_artifact` into Lead metadata for materialization.
- Modify `src/core/services/ai-compile-service.test.ts`: cover image understanding, lean output parsing, fallback-to-follow-up for business ambiguity, and technical failure behavior.
- Modify `src/core/services/artifact-service.ts`: stop processing when compile has technical failure, materialize one primary artifact, enrich thread metadata, then mark Lead as `materialized`.
- Create `src/core/services/artifact-service.test.ts`: service-level coverage for successful materialization and retryable failure.
- Modify `src/core/db.ts`: preserve lean artifact metadata in `processLead` proposals and allow `materialized` status updates.
- Modify `src/core/brain.ts`: update default prompts to request lean JSON and stop requesting extra user-facing fields such as `evidence_basis`, `implication`, `open_questions`, and `report_angle`.
- Modify `src/core/server.ts`: add correction feedback endpoint and ensure status schemas accept `materialized`.
- Modify `src/renderer/api.ts`: add correction feedback API client.
- Modify `src/renderer/App.tsx`: exclude `materialized` from active Inbox, route correction feedback calls, and keep archived behavior unchanged.
- Modify `src/renderer/features/artifacts/artifact-modules.ts`: replace heavy artifact field labels with lean note sections and concise preview rules.
- Modify `src/renderer/features/artifacts/thread-panel.tsx`: render assistant note layout, compact source summary, trace, Convert/Recompile controls, and inline edit state.
- Modify `src/renderer/features/artifacts/trace-panel.tsx`: support compile stages, diagnostics, warnings, and a compact feedback action.
- Modify `src/renderer/features/topics/topic-workspace.tsx`: render newest-first Focus Feed and lightweight lenses.
- Modify renderer tests near `src/renderer/features/artifacts/artifact-modules.test.ts` and add focused tests for active Inbox filtering.
- Modify `prd/requirements.md`, `prd/brain-prompts.md`, and `prd/change-log.md` after implementation.

---

### Task 1: Shared Lean Artifact Contract

**Files:**
- Create: `src/shared/lean-artifacts.ts`
- Create: `src/shared/lean-artifacts.test.ts`
- Modify: `src/shared/types.ts`

- [ ] **Step 1: Write the failing mapping tests**

Create `src/shared/lean-artifacts.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { Thread } from "./types";
import {
  buildLeanArtifactFromThread,
  buildThreadInputFromLeanArtifact,
  readLeanArtifactFromThread,
  summarizeCompileFailure
} from "./lean-artifacts";

function makeThread(overrides: Partial<Thread>): Thread {
  return {
    id: "thread-1",
    created_at: "2026-05-25T00:00:00.000Z",
    updated_at: "2026-05-25T00:00:00.000Z",
    lead_id: "lead-1",
    type: "badcase",
    title: "Checkout image issue",
    description: "User sent a screenshot where checkout fails.",
    problem: "Payment CTA is disabled without explanation.",
    question: "",
    answer: "Check the payment eligibility state.",
    status: "open",
    meta: {},
    knowledge_tags: ["badcase"],
    classification_tags: ["Checkout"],
    ...overrides
  };
}

describe("lean artifact helpers", () => {
  it("maps a badcase thread into a lean artifact card", () => {
    const card = buildLeanArtifactFromThread(makeThread({}));

    expect(card).toMatchObject({
      type: "badcase",
      title: "Checkout image issue",
      sections: [
        { key: "what_happened", label: "What happened", value: "User sent a screenshot where checkout fails." },
        { key: "why_it_matters", label: "Why it matters", value: "Payment CTA is disabled without explanation." },
        { key: "lesson_or_next_action", label: "Lesson or next action", value: "Check the payment eligibility state." }
      ],
      topic_names: ["Checkout"]
    });
  });

  it("maps a lean idea card back to legacy thread fields", () => {
    const input = buildThreadInputFromLeanArtifact({
      type: "idea",
      title: "Capture quality loop",
      sections: [
        { key: "idea", label: "Idea", value: "Use correction events to tune future prompts." },
        { key: "why_it_matters", label: "Why it matters", value: "It improves routing without adding heavy forms." },
        { key: "next_action", label: "Next action", value: "Add local feedback events." }
      ],
      topic_names: ["SPA"]
    });

    expect(input).toMatchObject({
      type: "idea",
      title: "Capture quality loop",
      description: "Use correction events to tune future prompts.",
      problem: "It improves routing without adding heavy forms.",
      answer: "Add local feedback events.",
      classification_tags: ["SPA"]
    });
    expect(input.meta?.lean_artifact).toMatchObject({ type: "idea", title: "Capture quality loop" });
  });

  it("prefers stored lean artifact metadata when present", () => {
    const thread = makeThread({
      meta: {
        lean_artifact: {
          type: "follow_up",
          title: "Review SeaTalk reader",
          sections: [{ key: "note", label: "Note", value: "Reader should not start SeaTalk.app." }],
          topic_names: []
        }
      }
    });

    expect(readLeanArtifactFromThread(thread)).toMatchObject({
      type: "follow_up",
      title: "Review SeaTalk reader",
      sections: [{ key: "note", label: "Note", value: "Reader should not start SeaTalk.app." }]
    });
  });

  it("summarizes compile failures without leaking raw prompt data", () => {
    expect(
      summarizeCompileFailure({
        reason: "provider_not_configured",
        stage: "route_transform",
        raw_response: "{\"large\":\"raw\"}"
      })
    ).toEqual("route_transform failed: provider_not_configured");
  });
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run:

```bash
npm test -- src/shared/lean-artifacts.test.ts
```

Expected: FAIL because `src/shared/lean-artifacts.ts` does not exist.

- [ ] **Step 3: Add `materialized` Lead status**

In `src/shared/types.ts`, replace:

```ts
export const leadStatuses = ["inbox", "triaged", "threaded", "merged", "archived"] as const;
```

with:

```ts
export const leadStatuses = ["inbox", "triaged", "threaded", "merged", "materialized", "archived"] as const;
```

- [ ] **Step 4: Implement the lean artifact helpers**

Create `src/shared/lean-artifacts.ts`:

```ts
import type { LeadCompileTargetType, Thread, ThreadInput, ThreadType } from "./types";

export type LeanArtifactType = Exclude<LeadCompileTargetType, "lead">;

export interface LeanArtifactSection {
  key: string;
  label: string;
  value: string;
}

export interface LeanArtifactCard {
  type: LeanArtifactType;
  title: string;
  sections: LeanArtifactSection[];
  topic_names: string[];
  next_action?: string;
  due_date?: string;
  reason?: string;
}

export interface CompileStageTrace {
  stage: "normalize" | "understand" | "route_transform" | "materialize";
  status: "ok" | "warning" | "failed";
  summary: string;
  warnings?: string[];
}

export interface CompileWorkflowTrace {
  version: "inbox-compile-v1";
  generated_at: string;
  stages: CompileStageTrace[];
  provider?: string;
  model?: string;
  prompt_key?: string;
  prompt_version?: string;
}

export interface CompileFailureSummary {
  stage?: string;
  reason?: string;
  raw_response?: string;
}

const sectionLabels: Record<LeanArtifactType, Record<string, string>> = {
  follow_up: {
    note: "Note",
    next_action: "Next action",
    due_date: "Due date"
  },
  badcase: {
    what_happened: "What happened",
    why_it_matters: "Why it matters",
    lesson_or_next_action: "Lesson or next action"
  },
  goodcase: {
    what_worked: "What worked",
    why_it_matters: "Why it matters",
    reusable_hint: "Reusable hint"
  },
  idea: {
    idea: "Idea",
    why_it_matters: "Why it matters",
    next_action: "Next action"
  },
  verification: {
    finding: "Finding",
    reason: "Reason"
  }
};

const primaryKeys: Record<LeanArtifactType, [string, string, string]> = {
  follow_up: ["note", "next_action", "due_date"],
  badcase: ["what_happened", "why_it_matters", "lesson_or_next_action"],
  goodcase: ["what_worked", "why_it_matters", "reusable_hint"],
  idea: ["idea", "why_it_matters", "next_action"],
  verification: ["finding", "reason", "next_action"]
};

export function isLeanArtifactType(value: unknown): value is LeanArtifactType {
  return value === "follow_up" || value === "badcase" || value === "goodcase" || value === "idea" || value === "verification";
}

export function normalizeLeanArtifactCard(input: unknown, fallbackType: ThreadType = "follow_up"): LeanArtifactCard | undefined {
  if (!input || typeof input !== "object") return undefined;
  const record = input as Record<string, unknown>;
  const type = isLeanArtifactType(record.type) ? record.type : isLeanArtifactType(fallbackType) ? fallbackType : "follow_up";
  const title = typeof record.title === "string" && record.title.trim() ? record.title.trim() : `${type} artifact`;
  const sections = Array.isArray(record.sections)
    ? record.sections
        .map((section) => normalizeSection(section))
        .filter((section): section is LeanArtifactSection => Boolean(section))
    : [];
  const topicNames = Array.isArray(record.topic_names)
    ? record.topic_names.filter((topic): topic is string => typeof topic === "string" && Boolean(topic.trim())).map((topic) => topic.trim())
    : [];

  return {
    type,
    title,
    sections,
    topic_names: topicNames,
    next_action: typeof record.next_action === "string" ? record.next_action.trim() : undefined,
    due_date: typeof record.due_date === "string" ? record.due_date.trim() : undefined,
    reason: typeof record.reason === "string" ? record.reason.trim() : undefined
  };
}

export function buildLeanArtifactFromThread(thread: Thread): LeanArtifactCard {
  const stored = readLeanArtifactFromThread(thread);
  if (stored) return stored;

  const type = isLeanArtifactType(thread.type) ? thread.type : "follow_up";
  const keys = primaryKeys[type];
  const values = [thread.description, thread.problem, thread.answer];
  const labels = sectionLabels[type];
  const sections = keys
    .map((key, index) => ({
      key,
      label: labels[key] ?? key,
      value: values[index]?.trim() ?? ""
    }))
    .filter((section) => section.value);

  return {
    type,
    title: thread.title,
    sections,
    topic_names: thread.classification_tags
  };
}

export function readLeanArtifactFromThread(thread: Thread): LeanArtifactCard | undefined {
  return normalizeLeanArtifactCard(thread.meta?.lean_artifact, thread.type);
}

export function buildThreadInputFromLeanArtifact(card: LeanArtifactCard, leadId?: string): ThreadInput {
  const keys = primaryKeys[card.type];
  const values = keys.map((key) => readSection(card, key));
  return {
    lead_id: leadId,
    type: card.type,
    title: card.title,
    description: values[0] ?? "",
    problem: values[1] ?? "",
    question: "",
    answer: values[2] ?? card.next_action ?? "",
    knowledge_tags: [card.type],
    classification_tags: card.topic_names,
    meta: {
      lean_artifact: card
    }
  };
}

export function readSection(card: LeanArtifactCard, key: string): string {
  return card.sections.find((section) => section.key === key)?.value?.trim() ?? "";
}

export function summarizeCompileFailure(failure: CompileFailureSummary): string {
  const stage = failure.stage?.trim() || "compile";
  const reason = failure.reason?.trim() || "unknown_error";
  return `${stage} failed: ${reason}`;
}

function normalizeSection(input: unknown): LeanArtifactSection | undefined {
  if (!input || typeof input !== "object") return undefined;
  const record = input as Record<string, unknown>;
  if (typeof record.key !== "string" || typeof record.value !== "string") return undefined;
  const key = record.key.trim();
  const value = record.value.trim();
  if (!key || !value) return undefined;
  return {
    key,
    label: typeof record.label === "string" && record.label.trim() ? record.label.trim() : key,
    value
  };
}
```

- [ ] **Step 5: Run the focused tests**

Run:

```bash
npm test -- src/shared/lean-artifacts.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

Run:

```bash
git add src/shared/types.ts src/shared/lean-artifacts.ts src/shared/lean-artifacts.test.ts
git commit -m "feat: add lean artifact contract"
```

---

### Task 2: Lead Compile Output and Failure Semantics

**Files:**
- Modify: `src/core/services/ai-compile-service.ts`
- Modify: `src/core/services/ai-compile-service.test.ts`

- [ ] **Step 1: Write failing tests for lean compile and technical failure**

Append to `src/core/services/ai-compile-service.test.ts`:

```ts
describe("AiCompileService lean lead distribution", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("stores a lean artifact and compact trace from lead distribution compile", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainConfig({
        openai: {
          base_url: "https://brain.test/v1",
          api_key: "test-key",
          model: "lean-test",
          enabled: true
        }
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          openAIResponse({
            target_type: "badcase",
            title: "Checkout disabled",
            lean_artifact: {
              type: "badcase",
              title: "Checkout disabled",
              sections: [
                { key: "what_happened", label: "What happened", value: "Checkout CTA is disabled in the screenshot." },
                { key: "why_it_matters", label: "Why it matters", value: "The user cannot continue payment." },
                { key: "lesson_or_next_action", label: "Lesson or next action", value: "Check eligibility and error copy." }
              ],
              topic_names: ["Checkout"],
              reason: "Negative product case with clear user impact."
            },
            compile_trace: {
              stages: [
                { stage: "normalize", status: "ok", summary: "Image lead normalized." },
                { stage: "understand", status: "ok", summary: "Screenshot indicates blocked checkout." },
                { stage: "route_transform", status: "ok", summary: "Routed to badcase." },
                { stage: "materialize", status: "ok", summary: "Ready to create one badcase artifact." }
              ]
            },
            knowledge_tags: ["badcase", "checkout"],
            classification_tags: ["Checkout"],
            reason: "Negative case"
          })
        )
      );

      const lead = store.createLead({
        source: "clipboard",
        content: "Screenshot",
        summary: "Screenshot",
        meta: { requested_target_type: "badcase" }
      });

      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);

      expect(updated?.meta.requested_target_type).toBe("badcase");
      expect(updated?.meta.lead_distribution_compile).toMatchObject({
        source: "llm",
        target_type: "badcase",
        lean_artifact: {
          type: "badcase",
          title: "Checkout disabled"
        },
        compile_trace: {
          version: "inbox-compile-v1",
          stages: [{ stage: "normalize", status: "ok" }]
        }
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps provider failures retryable on the lead", async () => {
    const { dir, store } = makeStore();
    try {
      const lead = store.createLead({
        source: "clipboard",
        content: "A lead that needs compile",
        summary: "A lead that needs compile"
      });

      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);

      expect(updated?.status).toBe("inbox");
      expect(updated?.meta.compile_failed).toMatchObject({
        retryable: true,
        stage: "route_transform",
        reason: "provider_not_configured"
      });
      expect(updated?.meta.requested_target_type).toBeUndefined();
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
```

- [ ] **Step 2: Run tests and verify they fail**

Run:

```bash
npm test -- src/core/services/ai-compile-service.test.ts -t "lean lead distribution"
```

Expected: FAIL because `compile_failed`, `lean_artifact`, and `compile_trace.version` are not written yet.

- [ ] **Step 3: Import shared helpers and extend payload types**

In `src/core/services/ai-compile-service.ts`, add imports:

```ts
import {
  normalizeLeanArtifactCard,
  type CompileWorkflowTrace,
  type LeanArtifactCard
} from "../../shared/lean-artifacts";
```

Replace `interface LeadDistributionCompileResult` with:

```ts
interface LeadDistributionCompileResult {
  target_type: ThreadType;
  title: string;
  description?: string;
  visual_description?: string;
  business_meaning?: string;
  problem?: string;
  question?: string;
  answer?: string;
  lean_artifact?: LeanArtifactCard;
  compile_trace?: Partial<CompileWorkflowTrace>;
  knowledge_tags: string[];
  classification_tags: string[];
  reason: string;
}
```

- [ ] **Step 4: Write retryable compile failure metadata**

Add this helper near the existing metadata helpers in `src/core/services/ai-compile-service.ts`:

```ts
function buildCompileFailure(stage: string, reason: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    retryable: true,
    stage,
    reason,
    failed_at: new Date().toISOString(),
    ...extra
  };
}
```

In `prepareLeadDistributionCompile`, replace the provider-not-configured branch:

```ts
      return lead;
```

with:

```ts
      return this.store.updateLead(lead.id, {
        meta: {
          ...lead.meta,
          compile_failed: buildCompileFailure("route_transform", selected.reason ?? "provider_not_configured", {
            provider: selected.provider
          })
        }
      });
```

In the invalid JSON branch, add `compile_failed`:

```ts
          compile_failed: buildCompileFailure("route_transform", "invalid_llm_json", {
            provider: config.provider,
            model: result.model
          }),
```

In the catch branch, add `compile_failed`:

```ts
          compile_failed: buildCompileFailure("route_transform", error instanceof Error ? error.message : "lead_distribution_compile_failed", {
            provider: selected.provider
          }),
```

- [ ] **Step 5: Normalize lean artifact and compile trace**

Add this helper near `normalizeLeadDistributionCompile`:

```ts
function normalizeCompileTrace(
  input: Partial<CompileWorkflowTrace> | undefined,
  provider?: string,
  model?: string
): CompileWorkflowTrace {
  const stages = Array.isArray(input?.stages) && input.stages.length > 0
    ? input.stages
    : [
        { stage: "normalize", status: "ok", summary: "Lead source and metadata normalized." },
        { stage: "understand", status: "ok", summary: "Lead content interpreted." },
        { stage: "route_transform", status: "ok", summary: "Lead routed and transformed into one artifact." },
        { stage: "materialize", status: "ok", summary: "Artifact ready for materialization." }
      ];

  return {
    version: "inbox-compile-v1",
    generated_at: new Date().toISOString(),
    stages,
    provider,
    model,
    prompt_key: "lead_distribution_compile"
  };
}
```

In `normalizeLeadDistributionCompile`, after target type is normalized, build `leanArtifact`:

```ts
  const leanArtifact =
    normalizeLeanArtifactCard(compile.lean_artifact, targetType) ??
    normalizeLeanArtifactCard(
      {
        type: targetType,
        title: compile.title || lead.summary,
        sections: legacyCompileSections(targetType, compile),
        topic_names: compile.classification_tags ?? [],
        reason: compile.reason
      },
      targetType
    );
```

Add the helper used above:

```ts
function legacyCompileSections(type: ThreadType, compile: LeadDistributionCompileResult) {
  if (type === "badcase") {
    return [
      { key: "what_happened", label: "What happened", value: compile.description ?? "" },
      { key: "why_it_matters", label: "Why it matters", value: compile.problem ?? compile.business_meaning ?? "" },
      { key: "lesson_or_next_action", label: "Lesson or next action", value: compile.answer ?? "" }
    ];
  }
  if (type === "goodcase") {
    return [
      { key: "what_worked", label: "What worked", value: compile.description ?? "" },
      { key: "why_it_matters", label: "Why it matters", value: compile.problem ?? compile.business_meaning ?? "" },
      { key: "reusable_hint", label: "Reusable hint", value: compile.answer ?? "" }
    ];
  }
  if (type === "idea") {
    return [
      { key: "idea", label: "Idea", value: compile.description ?? "" },
      { key: "why_it_matters", label: "Why it matters", value: compile.problem ?? compile.business_meaning ?? "" },
      { key: "next_action", label: "Next action", value: compile.answer ?? "" }
    ];
  }
  if (type === "verification") {
    return [
      { key: "finding", label: "Finding", value: compile.problem ?? compile.description ?? "" },
      { key: "reason", label: "Reason", value: compile.answer ?? compile.business_meaning ?? compile.reason ?? "" }
    ];
  }
  return [
    { key: "note", label: "Note", value: compile.description ?? compile.business_meaning ?? "" },
    { key: "next_action", label: "Next action", value: compile.answer ?? "" },
    { key: "due_date", label: "Due date", value: "" }
  ];
}
```

Return the new properties from `normalizeLeadDistributionCompile`:

```ts
    lean_artifact: leanArtifact,
    compile_trace: normalizeCompileTrace(compile.compile_trace),
```

When writing `lead_distribution_compile`, override trace provider and model:

```ts
            compile_trace: normalizeCompileTrace(normalizedCompile.compile_trace, config.provider, result.model),
```

- [ ] **Step 6: Update the existing image compile expectation**

In the existing image test, extend the assertion:

```ts
      expect(updated?.meta.lead_distribution_compile).toMatchObject({
        visual_description: "截图显示一段移动端 IM 对话和两张产品界面照片，用户希望把它保存到 SPA 作为后续处理素材。",
        lean_artifact: {
          type: "follow_up"
        },
        compile_trace: {
          version: "inbox-compile-v1"
        }
      });
```

- [ ] **Step 7: Run focused tests**

Run:

```bash
npm test -- src/core/services/ai-compile-service.test.ts
```

Expected: PASS.

- [ ] **Step 8: Commit**

Run:

```bash
git add src/core/services/ai-compile-service.ts src/core/services/ai-compile-service.test.ts
git commit -m "feat: compile leads into lean artifacts"
```

---

### Task 3: Materialize One Primary Artifact and Keep Failures Retryable

**Files:**
- Modify: `src/core/services/artifact-service.ts`
- Create: `src/core/services/artifact-service.test.ts`
- Modify: `src/core/db.ts`

- [ ] **Step 1: Write service tests**

Create `src/core/services/artifact-service.test.ts`:

```ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildThreadInputFromLeanArtifact } from "../../shared/lean-artifacts";
import { MemoryStore } from "../db";
import { ArtifactService } from "./artifact-service";
import type { AiCompileService } from "./ai-compile-service";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-artifact-service-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("ArtifactService.processLead", () => {
  it("materializes one lean artifact and marks the lead materialized", async () => {
    const store = makeStore();
    const lead = store.createLead({
      source: "clipboard",
      content: "Checkout CTA is disabled in a screenshot.",
      summary: "Checkout CTA disabled"
    });
    const ai = {
      prepareLeadDistributionCompile: async () =>
        store.updateLead(lead.id, {
          meta: {
            requested_target_type: "badcase",
            lead_distribution_compile: {
              target_type: "badcase",
              lean_artifact: {
                type: "badcase",
                title: "Checkout CTA disabled",
                sections: [
                  { key: "what_happened", label: "What happened", value: "Checkout CTA is disabled." },
                  { key: "why_it_matters", label: "Why it matters", value: "The user cannot pay." },
                  { key: "lesson_or_next_action", label: "Lesson or next action", value: "Review eligibility state." }
                ],
                topic_names: ["Checkout"],
                reason: "Clear negative case."
              },
              compile_trace: {
                version: "inbox-compile-v1",
                generated_at: "2026-05-25T00:00:00.000Z",
                stages: [{ stage: "route_transform", status: "ok", summary: "badcase" }]
              }
            }
          }
        }),
      compileThreadForType: async (threadId: string) => {
        const thread = store.getThread(threadId);
        if (!thread) throw new Error(`thread not found: ${threadId}`);
        return thread;
      },
      isImageLead: () => false,
      isGenericThreadTitle: () => false
    } as unknown as AiCompileService;

    const result = await new ArtifactService(store, ai).processLead(lead.id);

    expect(result.lead.status).toBe("materialized");
    expect(result.threads).toHaveLength(1);
    expect(result.threads[0]).toMatchObject({
      type: "badcase",
      title: "Checkout CTA disabled",
      description: "Checkout CTA is disabled.",
      problem: "The user cannot pay.",
      answer: "Review eligibility state.",
      meta: {
        lean_artifact: { type: "badcase" },
        compile_trace: { version: "inbox-compile-v1" }
      }
    });
  });

  it("does not create artifacts when lead compile failed technically", async () => {
    const store = makeStore();
    const lead = store.createLead({
      source: "clipboard",
      content: "Needs model",
      summary: "Needs model"
    });
    const ai = {
      prepareLeadDistributionCompile: async () =>
        store.updateLead(lead.id, {
          meta: {
            compile_failed: {
              retryable: true,
              stage: "route_transform",
              reason: "provider_not_configured"
            }
          }
        })
    } as unknown as AiCompileService;

    const result = await new ArtifactService(store, ai).processLead(lead.id);

    expect(result.lead.status).toBe("inbox");
    expect(result.threads).toHaveLength(0);
    expect(store.listThreads({ lead_id: lead.id })).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```bash
npm test -- src/core/services/artifact-service.test.ts
```

Expected: FAIL because `processLead` still calls `store.processLead` after technical failure and marks Leads as `threaded`.

- [ ] **Step 3: Add helper guards in `ArtifactService`**

In `src/core/services/artifact-service.ts`, add imports:

```ts
import { buildThreadInputFromLeanArtifact, normalizeLeanArtifactCard } from "../../shared/lean-artifacts";
```

Add helpers below the class:

```ts
function hasRetryableCompileFailure(lead: Lead | undefined): boolean {
  const failure = lead?.meta?.compile_failed;
  return Boolean(failure && typeof failure === "object" && (failure as Record<string, unknown>).retryable === true);
}

function readPreparedLeanArtifact(lead: Lead | undefined) {
  const compile = lead?.meta?.lead_distribution_compile;
  if (!compile || typeof compile !== "object") return undefined;
  return normalizeLeanArtifactCard((compile as Record<string, unknown>).lean_artifact, lead?.meta?.requested_target_type as ThreadType | undefined);
}
```

- [ ] **Step 4: Materialize lean artifact before legacy fallback**

Replace the body of `processLead` after `const preparedLead = ...` with:

```ts
      const preparedLead = await this.aiCompile.prepareLeadDistributionCompile(leadId);
      if (hasRetryableCompileFailure(preparedLead)) {
        coreLogger.warn(
          "artifact",
          "lead.process.skipped_retryable_compile_failure",
          timedFields(startedAt, { lead_id: leadId })
        );
        return { lead: preparedLead, threads: [], entries: [] };
      }

      const leanArtifact = readPreparedLeanArtifact(preparedLead);
      if (leanArtifact) {
        const existingThreads = this.store.listThreads({ lead_id: leadId, limit: 100 }).filter((thread) => thread.status !== "archived");
        const thread =
          existingThreads.find((candidate) => candidate.type === leanArtifact.type) ??
          this.store.createThread({
            ...buildThreadInputFromLeanArtifact(leanArtifact, leadId),
            knowledge_tags: [...(preparedLead?.knowledge_tags ?? []), leanArtifact.type],
            classification_tags: leanArtifact.topic_names
          });
        const enriched = await this.aiCompile.compileThreadForType(thread.id, {
          updateTitle: this.aiCompile.isImageLead(preparedLead) || this.aiCompile.isGenericThreadTitle(thread.title)
        });
        const compile = preparedLead?.meta?.lead_distribution_compile as Record<string, unknown> | undefined;
        const withTrace = this.store.updateThread(enriched.id, {
          meta: {
            ...enriched.meta,
            lean_artifact: leanArtifact,
            compile_trace: compile?.compile_trace,
            generated_from: "lead_process",
            proposal_reason: leanArtifact.reason ?? compile?.reason ?? "lead_distribution_compile"
          }
        });
        const updatedLead = this.store.updateLead(leadId, {
          status: "materialized",
          knowledge_tags: [...(preparedLead?.knowledge_tags ?? []), leanArtifact.type]
        });
        return { lead: updatedLead, threads: [withTrace], entries: [] };
      }

      const result = this.store.processLead(leadId);
```

Keep the existing legacy enrichment loop after this fallback.

- [ ] **Step 5: Preserve lean metadata in legacy DB process fallback**

In `src/core/db.ts`, inside `processLead` where `this.createThread` sets `meta`, replace:

```ts
        meta: {
          generated_from: "lead_process",
          proposal_reason: proposal.reason
        }
```

with:

```ts
        meta: {
          generated_from: "lead_process",
          proposal_reason: proposal.reason,
          lean_artifact: proposal.lean_artifact,
          compile_trace: proposal.compile_trace
        }
```

If TypeScript reports that `lean_artifact` and `compile_trace` do not exist on the proposal type, update the local proposal return object inside `inferThreadProposals` to carry those optional properties from `lead.meta.lead_distribution_compile`.

- [ ] **Step 6: Run focused tests**

Run:

```bash
npm test -- src/core/services/artifact-service.test.ts src/core/services/ai-compile-service.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

Run:

```bash
git add src/core/services/artifact-service.ts src/core/services/artifact-service.test.ts src/core/db.ts
git commit -m "feat: materialize compiled leads"
```

---

### Task 4: Prompt Contract Cleanup

**Files:**
- Modify: `src/core/brain.ts`
- Modify: `prd/brain-prompts.md`

- [ ] **Step 1: Update Lead distribution prompt**

In `src/core/brain.ts`, replace `defaultBrainPrompts.lead_distribution_compile.prompt` with:

```ts
    prompt: [
      "你是 SPA Brain 的 Inbox Compile 助手。",
      "目标：把一个 Inbox Lead 转换为一个主要工件，而不是生成很多分类字段。",
      "工作流固定为四步：normalize source、understand content、route plus transform、materialize plan。",
      "候选目标只有 follow_up、badcase、goodcase、idea、verification；verification 在产品里展示为 Insight / Key finding。",
      "如果用户或来源提供 requested_target_type，把它当作强指令；只有明显不成立时才改为 follow_up，并在 reason 里说明。",
      "如果业务含义不清、上下文不足、只是普通待办、知识点或暂时无法判断，输出 follow_up。不要因为不确定而编造复杂分类。",
      "如果输入包含图片或截图，先做视觉理解/OCR/UI/场景判断，再写工件内容。不要把 Captured photo、Clipboard screenshot、Image lead 这类占位文本当作内容。",
      "输出给用户看的内容要轻：每个工件只保留 1-3 个自然语言 section，不要输出 evidence_basis、implication、confidence、open_questions、report_angle 这些会增加交互负担的字段。",
      "Topic 只能从现有 topic_candidates 中选择；不要发明新的 Topic。",
      "只输出 JSON，不要解释。格式：{\"target_type\":\"follow_up|badcase|goodcase|idea|verification\",\"title\":\"\",\"lean_artifact\":{\"type\":\"follow_up|badcase|goodcase|idea|verification\",\"title\":\"\",\"sections\":[{\"key\":\"\",\"label\":\"\",\"value\":\"\"}],\"topic_names\":[\"\"],\"next_action\":\"\",\"due_date\":\"\",\"reason\":\"\"},\"compile_trace\":{\"stages\":[{\"stage\":\"normalize|understand|route_transform|materialize\",\"status\":\"ok|warning|failed\",\"summary\":\"\",\"warnings\":[\"\"]}]},\"knowledge_tags\":[\"\"],\"classification_tags\":[\"\"],\"reason\":\"\"}。",
      "section key 只使用这些：follow_up 用 note,next_action,due_date；badcase 用 what_happened,why_it_matters,lesson_or_next_action；goodcase 用 what_worked,why_it_matters,reusable_hint；idea 用 idea,why_it_matters,next_action；verification 用 finding,reason。",
      "reason 是给用户看的简短判断理由，一句话即可。"
    ].join("\n")
```

- [ ] **Step 2: Update per-artifact compile prompts**

In `src/core/brain.ts`, update the five compile prompts so they use the lean field names:

```ts
  follow_up_compile: {
    label: "Follow-up compile",
    prompt: [
      "你是 SPA Brain 的 follow-up 编译助手。",
      "把普通知识点、待办、提醒或暂时无法准确分类的内容整理为可回看、可继续行动的 follow-up。",
      "输出只保留轻量自然语言：title、note、next_action、due_date。",
      "只输出 JSON：{\"title\":\"\",\"note\":\"\",\"next_action\":\"\",\"due_date\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  badcase_compile: {
    label: "Badcase compile",
    prompt: [
      "你是 SPA Brain 的 badcase 编译助手。",
      "把负向案例、问题现象、失败路径或用户痛点整理为轻量 case。",
      "输出只保留：title、what_happened、why_it_matters、lesson_or_next_action、reason。",
      "不要把猜测写成事实；不确定的内容写进 lesson_or_next_action 的待确认动作。",
      "只输出 JSON：{\"title\":\"\",\"what_happened\":\"\",\"why_it_matters\":\"\",\"lesson_or_next_action\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  goodcase_compile: {
    label: "Goodcase compile",
    prompt: [
      "你是 SPA Brain 的 goodcase 编译助手。",
      "把正向案例、成功经验、有效做法或值得复用的路径整理为轻量 case。",
      "输出只保留：title、what_worked、why_it_matters、reusable_hint、reason。",
      "不要夸大成功原因；用自然语言说明可复用点。",
      "只输出 JSON：{\"title\":\"\",\"what_worked\":\"\",\"why_it_matters\":\"\",\"reusable_hint\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  idea_compile: {
    label: "Idea compile",
    prompt: [
      "你是 SPA Brain 的 idea 编译助手。",
      "把粗糙 idea 编译成更容易继续思考、评审和推进的轻量工件。",
      "输出只保留：title、idea、why_it_matters、next_action、reason。",
      "如果输入包含截图或图片，先理解图片，但不要把图片说明变成很多字段。",
      "只输出 JSON：{\"title\":\"\",\"idea\":\"\",\"why_it_matters\":\"\",\"next_action\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  verification_compile: {
    label: "Insight compile",
    prompt: [
      "你是 SPA Brain 的 Insight / Key finding 编译助手。",
      "把 Lead、idea、badcase 或 goodcase 提炼成可回看、可写进汇报的关键结论。",
      "输出只保留：title、finding、reason。",
      "不要输出 evidence_basis、implication、confidence、open_questions、report_angle；把必要依据压缩进 reason。",
      "只输出 JSON：{\"title\":\"\",\"finding\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
```

- [ ] **Step 3: Record prompt requirement**

Append to `prd/brain-prompts.md`:

```md
## 2026-05-25 - Lean Inbox Compile Prompt Contract

Inbox Compile prompts must produce one primary artifact with a compact `lean_artifact` object and a compact `compile_trace`.

User-facing artifact content should stay lightweight and natural-language first. Do not expose separate `evidence_basis`, `implication`, `confidence`, `open_questions`, or `report_angle` fields in V0; compress the rationale into one short `reason`.

Technical/model/asset/vision/JSON failures must be represented as retryable compile failures on the Lead. Business ambiguity should become `follow_up`.
```

- [ ] **Step 4: Run prompt-related tests**

Run:

```bash
npm test -- src/core/services/ai-compile-service.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/core/brain.ts prd/brain-prompts.md
git commit -m "feat: simplify inbox compile prompts"
```

---

### Task 5: Active Inbox Filtering and Lead Detail Failure State

**Files:**
- Modify: `src/renderer/App.tsx`
- Modify: `src/renderer/features/inbox/lead-panel.tsx`
- Test: existing renderer test file or create `src/renderer/App.inbox-filter.test.tsx`

- [ ] **Step 1: Write a focused active Inbox filter helper test**

If `App.tsx` does not expose a helper, create `src/renderer/inbox-filters.ts` and `src/renderer/inbox-filters.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { Lead } from "./types";
import { shouldShowLeadInActiveInbox } from "./inbox-filters";

function makeLead(status: Lead["status"]): Lead {
  return {
    id: `lead-${status}`,
    created_at: "2026-05-25T00:00:00.000Z",
    updated_at: "2026-05-25T00:00:00.000Z",
    source: "clipboard",
    raw_content: "raw",
    summary: "summary",
    status,
    meta: {},
    knowledge_tags: [],
    classification_tags: []
  };
}

describe("shouldShowLeadInActiveInbox", () => {
  it("hides archived and materialized leads from active Inbox", () => {
    expect(shouldShowLeadInActiveInbox(makeLead("inbox"))).toBe(true);
    expect(shouldShowLeadInActiveInbox(makeLead("threaded"))).toBe(true);
    expect(shouldShowLeadInActiveInbox(makeLead("materialized"))).toBe(false);
    expect(shouldShowLeadInActiveInbox(makeLead("archived"))).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test and verify failure**

Run:

```bash
npm test -- src/renderer/inbox-filters.test.ts
```

Expected: FAIL because `inbox-filters.ts` does not exist.

- [ ] **Step 3: Add the helper**

Create `src/renderer/inbox-filters.ts`:

```ts
import type { Lead } from "./types";

export function shouldShowLeadInActiveInbox(lead: Lead): boolean {
  return lead.status !== "archived" && lead.status !== "materialized";
}
```

- [ ] **Step 4: Use the helper in `App.tsx`**

In `src/renderer/App.tsx`, import:

```ts
import { shouldShowLeadInActiveInbox } from "./inbox-filters";
```

Replace the current active Inbox filter condition:

```ts
if (activeView === "inbox" && lead.status === "archived") return false;
```

with:

```ts
if (activeView === "inbox" && !shouldShowLeadInActiveInbox(lead)) return false;
```

- [ ] **Step 5: Show retryable compile failure on Lead detail**

In `src/renderer/features/inbox/lead-panel.tsx`, add near the status cards:

```tsx
        {lead.meta?.compile_failed && typeof lead.meta.compile_failed === "object" ? (
          <div className="info-banner warning">
            Compile did not complete. This Lead stays in Inbox and can be retried.
          </div>
        ) : null}
```

- [ ] **Step 6: Run focused tests**

Run:

```bash
npm test -- src/renderer/inbox-filters.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

Run:

```bash
git add src/renderer/inbox-filters.ts src/renderer/inbox-filters.test.ts src/renderer/App.tsx src/renderer/features/inbox/lead-panel.tsx
git commit -m "feat: hide materialized leads from inbox"
```

---

### Task 6: Assistant Note Artifact UI

**Files:**
- Modify: `src/renderer/features/artifacts/artifact-modules.ts`
- Modify: `src/renderer/features/artifacts/artifact-modules.test.ts`
- Modify: `src/renderer/features/artifacts/thread-panel.tsx`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Update artifact module tests**

In `src/renderer/features/artifacts/artifact-modules.test.ts`, add:

```ts
import { describe, expect, it } from "vitest";
import type { Thread } from "../../types";
import { getArtifactModuleByType, threadPreviewText } from "./artifact-modules";

function makeThread(type: Thread["type"], meta: Record<string, unknown>): Thread {
  return {
    id: "thread-1",
    created_at: "2026-05-25T00:00:00.000Z",
    updated_at: "2026-05-25T00:00:00.000Z",
    lead_id: "lead-1",
    type,
    title: "Artifact title",
    description: "legacy description",
    problem: "legacy problem",
    question: "",
    answer: "legacy answer",
    status: "open",
    meta,
    knowledge_tags: [type],
    classification_tags: []
  };
}

describe("lean artifact modules", () => {
  it("previews lean badcase content without exposing heavy fields", () => {
    const thread = makeThread("badcase", {
      lean_artifact: {
        type: "badcase",
        title: "Checkout blocked",
        sections: [
          { key: "what_happened", label: "What happened", value: "Checkout button is disabled." },
          { key: "why_it_matters", label: "Why it matters", value: "Users cannot pay." }
        ],
        topic_names: []
      }
    });

    expect(threadPreviewText(thread)).toBe("Checkout button is disabled.");
  });

  it("keeps insight module compact", () => {
    const module = getArtifactModuleByType("verification");

    expect(module.detailFields.map((field) => field.label)).toEqual(["Finding", "Reason"]);
  });
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```bash
npm test -- src/renderer/features/artifacts/artifact-modules.test.ts
```

Expected: FAIL because module labels and preview still use legacy heavy fields.

- [ ] **Step 3: Use lean artifact helpers in artifact modules**

In `src/renderer/features/artifacts/artifact-modules.ts`, import:

```ts
import { buildLeanArtifactFromThread } from "../../../shared/lean-artifacts";
```

Replace `threadPreviewText` implementation:

```ts
export function threadPreviewText(thread: Thread): string {
  const card = buildLeanArtifactFromThread(thread);
  return card.sections[0]?.value || getArtifactModuleByType(thread.type).preview(thread);
}
```

Update `verification` fields:

```ts
    createFields: [
      { key: "description", label: "Finding", control: "textarea", grow: true },
      { key: "problem", label: "Reason", control: "textarea", grow: true }
    ],
    detailFields: [
      { key: "description", label: "Finding", control: "textarea", grow: true },
      { key: "problem", label: "Reason", control: "textarea", grow: true }
    ],
```

Update previews:

```ts
    preview: (thread) => buildLeanArtifactFromThread(thread).sections[0]?.value || thread.answer || thread.question || thread.description,
```

Use the same pattern for `badcase`, `goodcase`, `idea`, and `verification`.

- [ ] **Step 4: Add assistant note rendering in ThreadPanel**

In `src/renderer/features/artifacts/thread-panel.tsx`, import:

```ts
import { buildLeanArtifactFromThread } from "../../../shared/lean-artifacts";
```

After `const module = ...`, add:

```ts
  const leanCard = buildLeanArtifactFromThread(draft);
```

Replace the mapped `module.detailFields.map(...)` block with:

```tsx
      <section className="assistant-note-card">
        <div className="section-head-row">
          <div>
            <span className={`type-pill type-${displayType}`}>Assistant note</span>
            <h3>{leanCard.title}</h3>
          </div>
        </div>
        <div className="assistant-note-sections">
          {leanCard.sections.map((section) => (
            <label className="assistant-note-section" key={section.key}>
              <span>{section.label}</span>
              <textarea
                value={section.value}
                onChange={(event) => {
                  const nextSections = leanCard.sections.map((candidate) =>
                    candidate.key === section.key ? { ...candidate, value: event.target.value } : candidate
                  );
                  setDraft({
                    ...draft,
                    meta: {
                      ...draft.meta,
                      lean_artifact: {
                        ...leanCard,
                        sections: nextSections
                      }
                    }
                  });
                }}
              />
            </label>
          ))}
        </div>
      </section>
```

Keep the existing legacy `ArtifactField` component in the file because `ArtifactCreate` still uses it.

- [ ] **Step 5: Add minimal styles**

Append to `src/renderer/styles.css`:

```css
.assistant-note-card {
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 18px;
  background: rgba(255, 255, 255, 0.74);
}

.assistant-note-sections {
  display: grid;
  gap: 14px;
}

.assistant-note-section {
  display: grid;
  gap: 7px;
}

.assistant-note-section span {
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.assistant-note-section textarea {
  min-height: 84px;
  resize: vertical;
}
```

- [ ] **Step 6: Run renderer tests**

Run:

```bash
npm test -- src/renderer/features/artifacts/artifact-modules.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

Run:

```bash
git add src/renderer/features/artifacts/artifact-modules.ts src/renderer/features/artifacts/artifact-modules.test.ts src/renderer/features/artifacts/thread-panel.tsx src/renderer/styles.css
git commit -m "feat: render lean artifact notes"
```

---

### Task 7: Correction Feedback Events

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/core/server.ts`
- Modify: `src/renderer/api.ts`
- Modify: `src/renderer/features/artifacts/thread-panel.tsx`

- [ ] **Step 1: Add shared feedback types**

In `src/shared/types.ts`, add:

```ts
export const compileFeedbackEventTypes = ["mark_wrong", "recompile_as", "field_edit", "warning_dismissed"] as const;
export type CompileFeedbackEventType = (typeof compileFeedbackEventTypes)[number];

export interface CompileFeedbackEvent {
  id: string;
  created_at: string;
  object_type: "lead" | "thread";
  object_id: string;
  event_type: CompileFeedbackEventType;
  from_type?: ThreadType;
  to_type?: ThreadType;
  instruction?: string;
  field_key?: string;
  before?: string;
  after?: string;
  source: "user";
}
```

- [ ] **Step 2: Add server endpoint**

In `src/core/server.ts`, add a schema near thread schemas:

```ts
const compileFeedbackEventSchema = z
  .object({
    object_type: z.enum(["lead", "thread"]),
    object_id: z.string().min(1),
    event_type: z.enum(["mark_wrong", "recompile_as", "field_edit", "warning_dismissed"]),
    from_type: z.enum(threadTypes).optional(),
    to_type: z.enum(threadTypes).optional(),
    instruction: z.string().optional(),
    field_key: z.string().optional(),
    before: z.string().optional(),
    after: z.string().optional()
  })
  .strict();
```

Add route:

```ts
  app.post("/compile-feedback", async (request, response, next) => {
    try {
      const input = compileFeedbackEventSchema.parse(request.body);
      const now = new Date().toISOString();
      const event = {
        id: randomUUID(),
        created_at: now,
        ...input,
        source: "user" as const
      };
      if (input.object_type === "thread") {
        const thread = store.getThread(input.object_id);
        if (!thread) {
          response.status(404).json({ error: "thread_not_found" });
          return;
        }
        const existing = Array.isArray(thread.meta.compile_feedback_events) ? thread.meta.compile_feedback_events : [];
        response.json(
          store.updateThread(thread.id, {
            meta: {
              ...thread.meta,
              compile_feedback_events: [...existing, event]
            }
          })
        );
        return;
      }
      const lead = store.getLead(input.object_id);
      if (!lead) {
        response.status(404).json({ error: "lead_not_found" });
        return;
      }
      const existing = Array.isArray(lead.meta.compile_feedback_events) ? lead.meta.compile_feedback_events : [];
      response.json(
        store.updateLead(lead.id, {
          meta: {
            ...lead.meta,
            compile_feedback_events: [...existing, event]
          }
        })
      );
    } catch (error) {
      next(error);
    }
  });
```

Ensure `randomUUID` is imported from `node:crypto` if it is not already imported in `server.ts`.

- [ ] **Step 3: Add renderer API client**

In `src/renderer/api.ts`, add:

```ts
export async function recordCompileFeedback(input: {
  object_type: "lead" | "thread";
  object_id: string;
  event_type: "mark_wrong" | "recompile_as" | "field_edit" | "warning_dismissed";
  from_type?: ThreadType;
  to_type?: ThreadType;
  instruction?: string;
  field_key?: string;
  before?: string;
  after?: string;
}): Promise<Lead | Thread> {
  const response = await fetch(`${API_BASE}/compile-feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input)
  });
  return readJson(response);
}
```

- [ ] **Step 4: Add UI action**

In `src/renderer/features/artifacts/thread-panel.tsx`, extend props:

```ts
  onRecordCompileFeedback: (input: {
    object_type: "thread";
    object_id: string;
    event_type: "mark_wrong" | "recompile_as";
    from_type?: ThreadType;
    to_type?: ThreadType;
    instruction?: string;
  }) => Promise<void>;
```

Add a button in `artifact-correction-controls`:

```tsx
          <button
            className="mini-button"
            disabled={disabled}
            type="button"
            onClick={() =>
              void onRecordCompileFeedback({
                object_type: "thread",
                object_id: draft.id,
                event_type: "mark_wrong",
                from_type: draft.type,
                instruction: correctionInstruction.trim() || "User marked the compile result as wrong."
              })
            }
          >
            <span>Mark wrong</span>
          </button>
```

In the existing "Create draft" click path, call feedback before creating the draft:

```ts
    await onRecordCompileFeedback({
      object_type: "thread",
      object_id: draft.id,
      event_type: "recompile_as",
      from_type: draft.type,
      to_type: correctionTargetType,
      instruction
    });
```

- [ ] **Step 5: Wire prop from App**

In `src/renderer/App.tsx`, pass a handler to `ThreadPanel` that calls `recordCompileFeedback` and refreshes data after success.

Use this handler shape:

```ts
async function handleRecordCompileFeedback(input: Parameters<typeof recordCompileFeedback>[0]) {
  await recordCompileFeedback(input);
  await loadData();
}
```

- [ ] **Step 6: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit**

Run:

```bash
git add src/shared/types.ts src/core/server.ts src/renderer/api.ts src/renderer/features/artifacts/thread-panel.tsx src/renderer/App.tsx
git commit -m "feat: record compile corrections"
```

---

### Task 8: Topic Focus Feed

**Files:**
- Modify: `src/renderer/features/topics/topic-workspace.tsx`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Add a local feed model**

In `src/renderer/features/topics/topic-workspace.tsx`, add near local helper types:

```ts
type TopicLens = "all" | "follow_up" | "cases" | "ideas" | "insights";

function threadMatchesTopicLens(thread: Thread, lens: TopicLens): boolean {
  if (lens === "all") return true;
  if (lens === "cases") return thread.type === "badcase" || thread.type === "goodcase";
  if (lens === "ideas") return thread.type === "idea";
  if (lens === "insights") return thread.type === "verification";
  return thread.type === "follow_up" || thread.type === "gap";
}
```

- [ ] **Step 2: Add lens state**

Inside `ProjectWorkspace`, add:

```ts
  const [topicLens, setTopicLens] = useState<TopicLens>("all");
```

After `projectThreads` is derived, add:

```ts
  const focusFeedThreads = projectThreads
    .filter((thread) => threadMatchesTopicLens(thread, topicLens))
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
```

- [ ] **Step 3: Render lens chips and newest-first feed**

In the `activeTab === "threads"` block, replace the separated `topic-artifact-groups` summary with:

```tsx
          <section className="topic-focus-feed">
            <div className="section-head-row">
              <div>
                <span className="type-pill type-note">Focus Feed</span>
                <h3>Topic memory</h3>
              </div>
              <div className="lens-row">
                {(["all", "follow_up", "cases", "ideas", "insights"] as TopicLens[]).map((lens) => (
                  <button
                    className={topicLens === lens ? "mini-button active" : "mini-button"}
                    type="button"
                    onClick={() => setTopicLens(lens)}
                    key={lens}
                  >
                    {lens}
                  </button>
                ))}
              </div>
            </div>
            <div className="topic-feed-list">
              {focusFeedThreads.map((thread) => (
                <div className="topic-feed-item" key={thread.id}>
                  <span className={`type-pill type-${thread.type === "gap" ? "follow_up" : thread.type}`}>{threadTypeLabel(thread.type)}</span>
                  <strong>{thread.title}</strong>
                  <span>{threadPreviewText(thread)}</span>
                  <time>{formatShortDate(thread.updated_at)}</time>
                </div>
              ))}
              {focusFeedThreads.length === 0 ? <div className="compact-empty">No artifacts in this lens.</div> : null}
            </div>
          </section>
```

- [ ] **Step 4: Add styles**

Append to `src/renderer/styles.css`:

```css
.topic-focus-feed,
.topic-feed-list {
  display: grid;
  gap: 12px;
}

.lens-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mini-button.active {
  background: var(--ink);
  color: white;
}

.topic-feed-item {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 8px 12px;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 12px;
  text-align: left;
  background: rgba(255, 255, 255, 0.68);
}

.topic-feed-item span:last-of-type {
  grid-column: 2 / 4;
  color: var(--muted);
}
```

- [ ] **Step 5: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

Run:

```bash
git add src/renderer/features/topics/topic-workspace.tsx src/renderer/styles.css
git commit -m "feat: add topic focus feed"
```

---

### Task 9: PRD and Verification

**Files:**
- Modify: `prd/requirements.md`
- Modify: `prd/change-log.md`

- [ ] **Step 1: Update requirements**

Append to `prd/requirements.md`:

```md
## 2026-05-25 - Inbox Compile V0 Behavior

- Inbox Compile V0 directly materializes one primary artifact from a Lead when AI compile succeeds.
- Successful compiled Leads move to `materialized` and leave the active Inbox. The source remains available through artifact trace.
- Business ambiguity, ordinary knowledge points, ordinary todos, or unclear target intent should become `follow_up`.
- Technical/model/asset/vision/JSON failures keep the Lead retryable in Inbox with compact failure diagnostics.
- User-facing artifacts use lean natural-language cards. Hidden provenance, stage trace, prompt/model metadata, and correction feedback live in metadata/Trace.
- User corrections are recorded locally as compile feedback events and may inform future Admin prompt-quality workflows only after explicit opt-in and redaction.
```

- [ ] **Step 2: Update change log**

Append to `prd/change-log.md`:

```md
## 2026-05-25 - Inbox Compile V0 Implementation

- Added lean artifact contract for Inbox Compile.
- Added `materialized` Lead status for successful one-artifact materialization.
- Kept technical compile failures retryable in Inbox.
- Simplified prompt contract to use natural-language artifact cards.
- Added local correction feedback event path for prompt-quality learning.
- Updated Topic view direction toward newest-first Focus Feed.
```

- [ ] **Step 3: Run full verification**

Run:

```bash
npm test -- src/shared/lean-artifacts.test.ts src/core/services/ai-compile-service.test.ts src/core/services/artifact-service.test.ts src/renderer/inbox-filters.test.ts src/renderer/features/artifacts/artifact-modules.test.ts
npm run typecheck
npm run shell:guard
```

Expected: all commands PASS.

- [ ] **Step 4: Commit**

Run:

```bash
git add prd/requirements.md prd/change-log.md
git commit -m "docs: record inbox compile workflow implementation"
```

---

## Self-Review Checklist

- Spec coverage:
  - One primary artifact: Task 2 and Task 3.
  - `materialized` status: Task 1, Task 3, Task 5.
  - Retryable technical failure: Task 2 and Task 3.
  - Business ambiguity to `follow_up`: Task 2 prompt and normalization.
  - Lean natural-language artifacts: Task 1, Task 4, Task 6.
  - Correction feedback: Task 7.
  - Topic Focus Feed: Task 8.
  - PRD maintenance: Task 4 and Task 9.
- Placeholder scan:
  - No banned placeholder terms or unspecified "write tests" steps.
  - All code-editing steps include concrete snippets and exact file paths.
- Type consistency:
  - `materialized` is added before use.
  - `lean_artifact` and `compile_trace` are stored in `meta`, so no database migration is required.
  - `verification` remains the internal `ThreadType`; UI/prompt copy treats it as Insight.
