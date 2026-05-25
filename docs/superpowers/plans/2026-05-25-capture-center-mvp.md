# Capture Center MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first testable Capture Center slice: unified push capture events, source/run visibility, task conflict policy, Agent capture API visibility, and SeaTalk focused-group manual sync/digest scaffolding.

**Architecture:** Keep source-specific connectors thin and route normalized inputs through shared contracts. Push inputs go through `CaptureIngestionService`; pull/scan inputs go through `TaskManager` with explicit payload/read-plan metadata and single-flight conflict handling. Renderer work should add focused Agent/Capture subcomponents instead of expanding `App.tsx`.

**Tech Stack:** TypeScript, Express, Zod, SQLite via `MemoryStore`, Vitest, React renderer, Wails-compatible JSON API contracts.

---

## Scope Boundary

This plan implements the first MVP slice from `docs/superpowers/specs/2026-05-25-capture-center-design.md`.

Included:

- Shared `CaptureInputMode` contract.
- Generic `POST /capture/events` API.
- Capture event audit metadata for push versus pull/scan provenance.
- TaskManager single-flight conflict helper.
- Generic task/run listing already available in API, with renderer display in Capture Center.
- Capture Center UI shell under `Agent`.
- Agent Capture card with local API/MCP/skill visibility and test capture.
- SeaTalk focused group config reuse plus manual sync task that builds and records a bounded ReadPlan.

Deferred:

- Real SeaTalk local group message reader.
- Full ContextDigestRun persistence table.
- Merge Portal attach-back workflow changes.
- Telegram media display improvements.
- Full ConnectorRegistry abstraction.

## File Structure

- Modify `src/shared/types.ts`: add `CaptureInputMode`, source summary types, SeaTalk group read-plan types.
- Modify `src/core/services/capture-ingestion-service.ts`: preserve `capture_input_mode` in raw payload and expose normalized push behavior.
- Modify `src/core/services/capture-task.test.ts`: cover capture input mode and task single-flight conflict behavior.
- Modify `src/core/services/task-manager.ts`: add a single-flight helper based on payload `lock_key`.
- Modify `src/core/server.ts`: add `/capture/events`, `/capture/sources`, and SeaTalk group manual sync endpoint.
- Create `src/core/services/capture-center-service.ts`: build source summaries from store config/status and recent task jobs.
- Create `src/core/services/seatalk-group-tracking.ts`: build focused group ReadPlan and run a bounded manual sync scaffold.
- Create tests in `src/core/services/capture-center-service.test.ts` and `src/core/services/seatalk-group-tracking.test.ts`.
- Modify `src/renderer/api.ts`: add capture center and capture event client calls.
- Create `src/renderer/features/agent/capture-center.tsx`: Capture Center UI shell.
- Modify `src/renderer/features/agent/agent-workspace.tsx`: route Agent child surface to Capture Center without moving existing integrations.
- Modify `src/renderer/types.ts`: export shared capture center and capture event types through the existing shared type re-export flow.
- Modify `src/renderer/styles.css`: minimal Capture Center layout styles.
- Modify `src/renderer/features/agent/agent-workspace.test.tsx` or add `src/renderer/features/agent/capture-center.test.tsx`: renderer smoke tests.

---

### Task 1: Shared Capture Contracts

**Files:**
- Modify: `src/shared/types.ts`
- Test: `src/core/services/capture-task.test.ts`

- [ ] **Step 1: Write the failing test for capture input mode metadata**

Add this test inside the existing `describe("CaptureIngestionService", ...)` block in `src/core/services/capture-task.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm test -- src/core/services/capture-task.test.ts -t "preserves capture input mode"
```

Expected: FAIL with a TypeScript error similar to `Object literal may only specify known properties, and 'input_mode' does not exist in type 'CaptureEventInput'`, or assertion failure because `capture_input_mode` is missing.

- [ ] **Step 3: Add shared input mode types**

In `src/shared/types.ts`, near the existing inbound route constants, add:

```ts
export const captureInputModes = ["push_api", "pull_scan", "digest_item", "attach_back"] as const;
```

Near the existing `InboundRouteMode` export block, add:

```ts
export type CaptureInputMode = (typeof captureInputModes)[number];
```

Update `CaptureEventInput`:

```ts
export interface CaptureEventInput {
  source_type: string;
  source_id?: string;
  input_mode?: CaptureInputMode;
  source_ref?: CaptureSourceRef;
  received_at?: string;
  sender?: string;
  body?: string;
  attachments?: InboundAttachment[];
  raw_payload?: Record<string, unknown>;
  dedupe_key?: string;
  route?: CaptureRouteRequest;
}
```

- [ ] **Step 4: Preserve input mode in ingestion metadata**

In `src/core/services/capture-ingestion-service.ts`, update `buildCaptureRawPayload`:

```ts
function buildCaptureRawPayload(input: CaptureEventInput, route: CaptureRouteRequest): Record<string, unknown> {
  return {
    ...(input.raw_payload ?? {}),
    capture_protocol_version: CAPTURE_PROTOCOL_VERSION,
    capture_ingested_at: new Date().toISOString(),
    capture_input_mode: input.input_mode ?? "push_api",
    capture_source_ref: input.source_ref,
    capture_route_request: route
  };
}
```

- [ ] **Step 5: Run the focused test**

Run:

```bash
npm test -- src/core/services/capture-task.test.ts -t "preserves capture input mode"
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/shared/types.ts src/core/services/capture-ingestion-service.ts src/core/services/capture-task.test.ts
git commit -m "feat: preserve capture input mode"
```

---

### Task 2: Generic Capture Events API

**Files:**
- Modify: `src/core/server.ts`
- Create: `src/core/capture-events-api.test.ts`

- [ ] **Step 1: Add Zod schema for generic capture events**

In `src/core/server.ts`, near `createInboundMessageSchema`, add:

```ts
const captureInputModeSchema = z.enum(["push_api", "pull_scan", "digest_item", "attach_back"]);

const captureSourceRefSchema = z
  .object({
    provider: z.string().min(1),
    workspace_id: z.string().optional(),
    conversation_id: z.string().optional(),
    conversation_name: z.string().optional(),
    sender_id: z.string().optional(),
    sender_name: z.string().optional(),
    message_id: z.string().optional(),
    timestamp: z.string().optional(),
    url: z.string().optional(),
    local_path: z.string().optional(),
    raw_ids: z.record(z.string()).optional()
  })
  .strict();

const captureEventSchema = z
  .object({
    source_type: z.string().min(1),
    source_id: z.string().optional(),
    input_mode: captureInputModeSchema.optional(),
    source_ref: captureSourceRefSchema.optional(),
    received_at: z.string().optional(),
    sender: z.string().optional(),
    body: z.string().optional(),
    attachments: z.array(inboundAttachmentSchema).optional(),
    raw_payload: z.record(z.unknown()).optional(),
    dedupe_key: z.string().optional(),
    route: routeInboundMessageSchema
      .extend({
        requested_target_type: z.enum(["lead", "follow_up", "badcase", "goodcase", "idea", "verification"]).optional(),
        auto_compile: z.boolean().optional(),
        review_policy: z.enum(["inbox_first", "auto_route", "digest_review"]).optional()
      })
      .optional()
  })
  .strict();
```

- [ ] **Step 2: Write the failing API test**

Create `src/core/capture-events-api.test.ts`:

```ts
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { createServer } from "./server";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;
let currentServer: http.Server | undefined;

function makeApi(): { baseUrl: string; store: MemoryStore } {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-capture-api-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  const { app, store } = createServer(currentStore);
  currentServer = app.listen(0);
  const address = currentServer.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${address.port}`, store };
}

afterEach(() => {
  currentServer?.close();
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentServer = undefined;
  currentStore = undefined;
  currentDir = undefined;
});

describe("POST /capture/events", () => {
  it("creates an Inbox Lead through the generic capture endpoint", async () => {
    const { baseUrl, store } = makeApi();

    const response = await fetch(`${baseUrl}/capture/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source_type: "agent:codex",
        source_id: "api-test",
        input_mode: "push_api",
        sender: "Codex",
        body: "Capture endpoint test lead",
        dedupe_key: "capture-api-test:1",
        route: {
          route_mode: "capture",
          requested_target_type: "follow_up"
        }
      })
    });

    expect(response.status).toBe(201);
    const payload = await response.json();
    expect(payload).toMatchObject({
      created: true,
      routed: true,
      lead: {
        source: "agent:codex",
        raw_content: "Capture endpoint test lead"
      }
    });
    expect(store.listLeads()).toHaveLength(1);
  });
});
```

- [ ] **Step 3: Run API test to verify it fails**

Run:

```bash
npm test -- src/core/capture-events-api.test.ts
```

Expected: FAIL with a 404 response because `/capture/events` is not registered yet.

- [ ] **Step 4: Add the endpoint**

In `createServer`, near `/inbound/messages`, add:

```ts
  app.post("/capture/events", async (request, response, next) => {
    try {
      const input = captureEventSchema.parse(request.body);
      const result = await capture.ingestEvent(input);
      response.status(result.created ? 201 : 200).json(result);
    } catch (error) {
      next(error);
    }
  });
```

- [ ] **Step 5: Run the API test**

Run:

```bash
npm test -- src/core/capture-events-api.test.ts
```

Expected: PASS.

- [ ] **Step 6: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Smoke test with a running dev server**

Run the local server the same way the repo currently runs SPA core, then execute:

```bash
curl -sS -X POST "http://127.0.0.1:33221/capture/events" \
  -H "content-type: application/json" \
  -d '{
    "source_type": "agent:codex",
    "source_id": "manual-smoke",
    "input_mode": "push_api",
    "sender": "Codex",
    "body": "Capture Center smoke lead",
    "dedupe_key": "smoke:capture-center:1",
    "route": {
      "route_mode": "capture",
      "requested_target_type": "follow_up"
    }
  }'
```

Expected: JSON response with `created: true`, `routed: true`, and a `lead.id`.

- [ ] **Step 8: Commit**

```bash
git add src/core/server.ts src/core/capture-events-api.test.ts
git commit -m "feat: add generic capture event endpoint"
```

---

### Task 3: TaskManager Single-Flight Conflict Helper

**Files:**
- Modify: `src/core/services/task-manager.ts`
- Modify: `src/core/services/capture-task.test.ts`

- [ ] **Step 1: Write failing single-flight test**

Add this test inside `describe("TaskManager", ...)`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/core/services/capture-task.test.ts -t "skips a scheduled task"
```

Expected: FAIL because `runSingleFlight` does not exist.

- [ ] **Step 3: Implement `runSingleFlight`**

In `src/core/services/task-manager.ts`, add this method inside `TaskManager`:

```ts
  async runSingleFlight<T = unknown>(
    input: TaskJobInput,
    lockKey: string,
    handler?: TaskHandler<T>
  ): Promise<{ job: TaskJob; result?: T | Record<string, unknown> }> {
    const normalizedLockKey = lockKey.trim();
    if (!normalizedLockKey) {
      return this.runNow<T>(input, handler);
    }

    const active = this.findActiveByLockKey(normalizedLockKey);
    if (active) {
      const error = `task_conflict_active:${normalizedLockKey}`;
      const job = this.enqueue({
        ...input,
        payload: {
          ...(input.payload ?? {}),
          lock_key: normalizedLockKey,
          conflict_active_job_id: active.id
        },
        max_attempts: 1
      });
      const failed = this.store.updateTaskJob(job.id, {
        status: "failed",
        result: {
          ok: false,
          skipped: true,
          conflict: true,
          active_job_id: active.id,
          error
        },
        progress: { stage: "skipped" },
        error,
        completed_at: new Date().toISOString()
      });
      return { job: failed, result: failed.result };
    }

    return this.runNow<T>(
      {
        ...input,
        payload: {
          ...(input.payload ?? {}),
          lock_key: normalizedLockKey
        }
      },
      handler
    );
  }

  private findActiveByLockKey(lockKey: string): TaskJob | undefined {
    return this.store
      .listTaskJobs({ status: "running", limit: 500 })
      .find((job) => job.payload.lock_key === lockKey);
  }
```

- [ ] **Step 4: Run focused test**

Run:

```bash
npm test -- src/core/services/capture-task.test.ts -t "skips a scheduled task"
```

Expected: PASS.

- [ ] **Step 5: Run all capture task tests**

Run:

```bash
npm test -- src/core/services/capture-task.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/core/services/task-manager.ts src/core/services/capture-task.test.ts
git commit -m "feat: add task single-flight conflicts"
```

---

### Task 4: Capture Center Source Summary Service

**Files:**
- Create: `src/core/services/capture-center-service.ts`
- Create: `src/core/services/capture-center-service.test.ts`
- Modify: `src/shared/types.ts`

- [ ] **Step 1: Add source summary types**

In `src/shared/types.ts`, add:

```ts
export type CaptureSourceId = "agent" | "seatalk" | "clipboard" | "merge_portal" | "telegram";
export type CaptureSourceInputMode = "push_first" | "pull_scan" | "mixed";
export type CaptureSourceStatus = "ready" | "setup" | "disabled" | "warning" | "error";

export interface CaptureSourceSummary {
  id: CaptureSourceId;
  name: string;
  roadmap_order: number;
  input_mode: CaptureSourceInputMode;
  default_route: "inbox_first" | "digest_first" | "attach_back";
  auto_compile: boolean;
  status: CaptureSourceStatus;
  enabled: boolean;
  configured: boolean;
  last_run_at?: string;
  last_success_at?: string;
  last_error?: string;
  last_warning?: string;
  recent_created_count?: number;
}

export interface CaptureCenterSummary {
  sources: CaptureSourceSummary[];
  recent_runs: TaskJob[];
}
```

- [ ] **Step 2: Write failing service test**

Create `src/core/services/capture-center-service.test.ts`:

```ts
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
});
```

- [ ] **Step 3: Run test to verify it fails**

Run:

```bash
npm test -- src/core/services/capture-center-service.test.ts
```

Expected: FAIL because `capture-center-service` does not exist.

- [ ] **Step 4: Implement summary service**

Create `src/core/services/capture-center-service.ts`:

```ts
import type { CaptureCenterSummary, CaptureSourceSummary } from "../../shared/types";
import type { MemoryStore } from "../db";

export function buildCaptureCenterSummary(store: MemoryStore): CaptureCenterSummary {
  const telegram = store.getTelegramConfig();
  const seatalkLater = store.getSeaTalkLaterConfig();
  const seatalkGroups = store.listSeaTalkSubscriptions("group");

  const sources: CaptureSourceSummary[] = [
    {
      id: "agent",
      name: "Agent Capture",
      roadmap_order: 1,
      input_mode: "push_first",
      default_route: "inbox_first",
      auto_compile: store.getProductSettings().auto_compile_new_leads,
      status: "ready",
      enabled: true,
      configured: true
    },
    {
      id: "seatalk",
      name: "SeaTalk",
      roadmap_order: 2,
      input_mode: "mixed",
      default_route: "digest_first",
      auto_compile: store.getProductSettings().auto_compile_new_leads,
      status: seatalkLater.last_error ? "error" : seatalkGroups.some((group) => group.enabled) || seatalkLater.enabled ? "ready" : "setup",
      enabled: seatalkLater.enabled || seatalkGroups.some((group) => group.enabled),
      configured: Boolean(seatalkLater.seatalk_dir || seatalkGroups.length > 0),
      last_run_at: seatalkLater.last_sync_at,
      last_success_at: seatalkLater.last_success_at,
      last_error: seatalkLater.last_error,
      last_warning: seatalkLater.last_warning,
      recent_created_count: seatalkLater.last_created_count
    },
    {
      id: "clipboard",
      name: "Clipboard",
      roadmap_order: 3,
      input_mode: "push_first",
      default_route: "inbox_first",
      auto_compile: store.getProductSettings().auto_compile_new_leads,
      status: "ready",
      enabled: true,
      configured: true
    },
    {
      id: "merge_portal",
      name: "Merge Portal",
      roadmap_order: 4,
      input_mode: "mixed",
      default_route: "attach_back",
      auto_compile: false,
      status: "setup",
      enabled: false,
      configured: false
    },
    {
      id: "telegram",
      name: "Telegram",
      roadmap_order: 5,
      input_mode: "pull_scan",
      default_route: "inbox_first",
      auto_compile: store.getProductSettings().auto_compile_new_leads,
      status: telegram.configured && telegram.enabled ? "ready" : telegram.configured ? "disabled" : "setup",
      enabled: telegram.enabled,
      configured: telegram.configured,
      last_run_at: telegram.last_sync_at,
      last_error: telegram.last_error
    }
  ];

  return {
    sources,
    recent_runs: store.listTaskJobs({ limit: 25 })
  };
}
```

- [ ] **Step 5: Run test**

Run:

```bash
npm test -- src/core/services/capture-center-service.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/shared/types.ts src/core/services/capture-center-service.ts src/core/services/capture-center-service.test.ts
git commit -m "feat: summarize capture center sources"
```

---

### Task 5: Capture Center API

**Files:**
- Modify: `src/core/server.ts`
- Modify: `src/renderer/api.ts`

- [ ] **Step 1: Add server endpoint**

In `src/core/server.ts`, import the service:

```ts
import { buildCaptureCenterSummary } from "./services/capture-center-service";
```

Inside `createServer`, near task endpoints, add:

```ts
  app.get("/capture/sources", (_request, response, next) => {
    try {
      response.json(buildCaptureCenterSummary(store));
    } catch (error) {
      next(error);
    }
  });
```

- [ ] **Step 2: Add renderer API client methods**

In `src/renderer/api.ts`, add imports if not already included:

```ts
  CaptureCenterSummary,
  CaptureEventInput,
  CaptureEventResult,
```

Add client functions near task APIs:

```ts
export async function loadCaptureCenterSummary(): Promise<CaptureCenterSummary> {
  return apiGet("/capture/sources");
}

export async function createCaptureEvent(input: CaptureEventInput): Promise<CaptureEventResult> {
  return apiSend("/capture/events", "POST", input);
}
```

- [ ] **Step 3: Export renderer shared types**

In `src/renderer/types.ts`, add the new type imports:

```ts
  CaptureCenterSummary,
  CaptureEventInput,
  CaptureEventResult,
  SeaTalkGroupSyncResult,
```

Also add those names to the `export type { ... }` block:

```ts
  CaptureCenterSummary,
  CaptureEventInput,
  CaptureEventResult,
  SeaTalkGroupSyncResult,
```

- [ ] **Step 4: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/server.ts src/renderer/api.ts src/renderer/types.ts
git commit -m "feat: expose capture center APIs"
```

---

### Task 6: SeaTalk Focused Group Manual Sync Scaffold

**Files:**
- Create: `src/core/services/seatalk-group-tracking.ts`
- Create: `src/core/services/seatalk-group-tracking.test.ts`
- Modify: `src/shared/types.ts`
- Modify: `src/core/server.ts`
- Modify: `src/renderer/api.ts`

- [ ] **Step 1: Add shared read-plan/result types**

In `src/shared/types.ts`, add:

```ts
export interface SeaTalkGroupReadPlan {
  kind: "group_delta";
  subscription_id: string;
  group_id: string;
  group_name?: string;
  workspace_id?: string;
  since?: string;
  limit: number;
  columns: string[];
  trigger_source: TaskTriggerSource;
}

export interface SeaTalkGroupSyncResult {
  ok: boolean;
  read_plan: SeaTalkGroupReadPlan;
  digest_run_id?: string;
  messages_seen: number;
  digest_items_created: number;
  leads_created: number;
  skipped?: boolean;
  warning?: string;
  error?: string;
}
```

- [ ] **Step 2: Write failing group tracking test**

Create `src/core/services/seatalk-group-tracking.test.ts`:

```ts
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
```

- [ ] **Step 3: Run failing test**

Run:

```bash
npm test -- src/core/services/seatalk-group-tracking.test.ts
```

Expected: FAIL because the service does not exist.

- [ ] **Step 4: Implement group tracking scaffold**

Create `src/core/services/seatalk-group-tracking.ts`:

```ts
import type { SeaTalkGroupReadPlan, SeaTalkGroupSyncResult, SeaTalkSubscription, TaskTriggerSource } from "../../shared/types";
import type { MemoryStore } from "../db";

const DEFAULT_GROUP_LIMIT = 200;
const DEFAULT_GROUP_COLUMNS = ["message_id", "sender", "text", "timestamp", "reply_ref"];

export function buildSeaTalkGroupReadPlan(subscription: SeaTalkSubscription, triggerSource: TaskTriggerSource): SeaTalkGroupReadPlan {
  if (subscription.kind !== "group") {
    throw new Error("seatalk_group_subscription_required");
  }
  if (!subscription.conversation_id?.trim()) {
    throw new Error("seatalk_group_id_required");
  }
  return {
    kind: "group_delta",
    subscription_id: subscription.id,
    group_id: subscription.conversation_id,
    group_name: subscription.conversation_name || subscription.name || undefined,
    workspace_id: subscription.workspace_id || undefined,
    since: subscription.last_event_at,
    limit: DEFAULT_GROUP_LIMIT,
    columns: DEFAULT_GROUP_COLUMNS,
    trigger_source: triggerSource
  };
}

export async function runSeaTalkGroupSyncScaffold(
  store: MemoryStore,
  subscriptionId: string,
  triggerSource: TaskTriggerSource
): Promise<SeaTalkGroupSyncResult> {
  const subscription = store.listSeaTalkSubscriptions("group").find((item) => item.id === subscriptionId);
  if (!subscription) {
    throw new Error(`seatalk_group_subscription_not_found:${subscriptionId}`);
  }

  const readPlan = buildSeaTalkGroupReadPlan(subscription, triggerSource);
  return {
    ok: false,
    read_plan: readPlan,
    messages_seen: 0,
    digest_items_created: 0,
    leads_created: 0,
    skipped: true,
    warning: "seatalk_group_reader_not_configured",
    error: "seatalk_group_reader_not_configured"
  };
}
```

- [ ] **Step 5: Run focused test**

Run:

```bash
npm test -- src/core/services/seatalk-group-tracking.test.ts
```

Expected: PASS.

- [ ] **Step 6: Add server endpoint using TaskManager single-flight**

In `src/core/server.ts`, import:

```ts
import { runSeaTalkGroupSyncScaffold } from "./services/seatalk-group-tracking";
```

Add task type constant near the other task constants if those constants are local:

```ts
const SEATALK_GROUP_SYNC_TASK_TYPE = "seatalk.group.sync";
```

Register the handler after existing task registrations:

```ts
  tasks.register(SEATALK_GROUP_SYNC_TASK_TYPE, async (job) => {
    const subscriptionId = typeof job.payload.subscription_id === "string" ? job.payload.subscription_id : "";
    return runSeaTalkGroupSyncScaffold(store, subscriptionId, job.trigger_source);
  });
```

Add endpoint near SeaTalk subscription endpoints:

```ts
  app.post("/integrations/seatalk/subscriptions/:id/sync", async (request, response, next) => {
    try {
      const run = await tasks.runSingleFlight<SeaTalkGroupSyncResult>(
        {
          type: SEATALK_GROUP_SYNC_TASK_TYPE,
          trigger_source: "manual",
          payload: {
            subscription_id: request.params.id,
            lock_key: "seatalk:reader"
          },
          max_attempts: 1
        },
        "seatalk:reader"
      );
      response.json(run.result ?? run.job.result ?? { ok: false, error: run.job.error ?? "seatalk_group_sync_failed" });
    } catch (error) {
      next(error);
    }
  });
```

Make sure `SeaTalkGroupSyncResult` is imported from `../shared/types` if `server.ts` uses type imports.

- [ ] **Step 7: Add renderer API call**

In `src/renderer/api.ts`, import `SeaTalkGroupSyncResult` and add:

```ts
export async function syncSeaTalkGroupNow(subscriptionId: string): Promise<SeaTalkGroupSyncResult> {
  return apiSend(`/integrations/seatalk/subscriptions/${subscriptionId}/sync`, "POST", {});
}
```

- [ ] **Step 8: Run tests and typecheck**

Run:

```bash
npm test -- src/core/services/seatalk-group-tracking.test.ts src/core/services/capture-task.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/shared/types.ts src/core/services/seatalk-group-tracking.ts src/core/services/seatalk-group-tracking.test.ts src/core/server.ts src/renderer/api.ts
git commit -m "feat: add seatalk focused group sync scaffold"
```

---

### Task 7: Capture Center Renderer Shell

**Files:**
- Create: `src/renderer/features/agent/capture-center.tsx`
- Create: `src/renderer/features/agent/capture-center.test.tsx`
- Modify: `src/renderer/features/agent/agent-workspace.tsx`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Write renderer test for source order and mode labels**

Create `src/renderer/features/agent/capture-center.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CaptureCenterSummary } from "../../types";
import { CaptureCenter } from "./capture-center";

const summary: CaptureCenterSummary = {
  sources: [
    {
      id: "agent",
      name: "Agent Capture",
      roadmap_order: 1,
      input_mode: "push_first",
      default_route: "inbox_first",
      auto_compile: false,
      status: "ready",
      enabled: true,
      configured: true
    },
    {
      id: "seatalk",
      name: "SeaTalk",
      roadmap_order: 2,
      input_mode: "mixed",
      default_route: "digest_first",
      auto_compile: false,
      status: "setup",
      enabled: false,
      configured: false
    }
  ],
  recent_runs: []
};

describe("CaptureCenter", () => {
  it("renders source roadmap order without implying runtime priority", () => {
    render(<CaptureCenter initialSummary={summary} loadSummary={vi.fn()} createTestCapture={vi.fn()} />);

    expect(screen.getByText("Capture Center")).toBeInTheDocument();
    expect(screen.getByText("Build 1")).toBeInTheDocument();
    expect(screen.getByText("Agent Capture")).toBeInTheDocument();
    expect(screen.getByText("Build 2")).toBeInTheDocument();
    expect(screen.getByText("Roadmap order only, not runtime priority.")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/renderer/features/agent/capture-center.test.tsx
```

Expected: FAIL because `capture-center.tsx` does not exist.

- [ ] **Step 3: Implement CaptureCenter component**

Create `src/renderer/features/agent/capture-center.tsx`:

```tsx
import { useEffect, useState } from "react";
import { RefreshCw, Send, ShieldCheck } from "lucide-react";
import type { CaptureCenterSummary, CaptureEventResult } from "../../types";
import { createCaptureEvent, loadCaptureCenterSummary } from "../../api";

type CaptureCenterProps = {
  initialSummary?: CaptureCenterSummary;
  loadSummary?: () => Promise<CaptureCenterSummary>;
  createTestCapture?: () => Promise<CaptureEventResult>;
};

export function CaptureCenter({
  initialSummary,
  loadSummary = loadCaptureCenterSummary,
  createTestCapture
}: CaptureCenterProps) {
  const [summary, setSummary] = useState<CaptureCenterSummary | undefined>(initialSummary);
  const [status, setStatus] = useState<string>("Ready");

  async function refresh() {
    setStatus("Loading");
    const next = await loadSummary();
    setSummary(next);
    setStatus("Ready");
  }

  async function testAgentCapture() {
    setStatus("Testing agent capture");
    const run =
      createTestCapture ??
      (() =>
        createCaptureEvent({
          source_type: "agent:spa-ui",
          source_id: "capture-center-test",
          input_mode: "push_api",
          sender: "SPA Capture Center",
          body: "Capture Center test lead",
          dedupe_key: `capture-center-test:${Date.now()}`,
          route: { route_mode: "capture", requested_target_type: "follow_up" }
        }));
    const result = await run();
    setStatus(result.lead ? `Created Lead ${result.lead.id}` : "Capture event accepted");
    await refresh();
  }

  useEffect(() => {
    if (!initialSummary) void refresh();
  }, []);

  return (
    <section className="capture-center">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Agent</p>
          <h2>Capture Center</h2>
          <p>Roadmap order only, not runtime priority.</p>
        </div>
        <div className="button-row">
          <button className="mini-button" type="button" onClick={() => void refresh()}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <button className="primary-button" type="button" onClick={() => void testAgentCapture()}>
            <Send size={16} />
            Test Agent Capture
          </button>
        </div>
      </div>

      <div className="capture-status-card">
        <ShieldCheck size={18} />
        <span>{status}</span>
      </div>

      <div className="capture-source-grid">
        {(summary?.sources ?? []).map((source) => (
          <article className="capture-source-card" key={source.id}>
            <span className="capture-build-label">Build {source.roadmap_order}</span>
            <h3>{source.name}</h3>
            <p>{formatInputMode(source.input_mode)} · {formatRoute(source.default_route)}</p>
            <span className={`status-pill ${source.status}`}>{source.status}</span>
            {source.last_error ? <p className="status-warning">{source.last_error}</p> : null}
          </article>
        ))}
      </div>

      <div className="capture-run-list">
        <h3>Recent Runs</h3>
        {(summary?.recent_runs ?? []).slice(0, 8).map((job) => (
          <div className="capture-run-row" key={job.id}>
            <span>{job.type}</span>
            <span>{job.trigger_source}</span>
            <span>{job.status}</span>
            <span>{job.error || job.completed_at || job.created_at}</span>
          </div>
        ))}
        {summary && summary.recent_runs.length === 0 ? <p className="empty-inline">No capture runs yet.</p> : null}
      </div>
    </section>
  );
}

function formatInputMode(mode: string): string {
  if (mode === "push_first") return "Push API";
  if (mode === "pull_scan") return "Pull / scan";
  return "Mixed";
}

function formatRoute(route: string): string {
  if (route === "digest_first") return "Digest first";
  if (route === "attach_back") return "Attach-back";
  return "Inbox first";
}
```

- [ ] **Step 4: Add minimal styles**

Append to `src/renderer/styles.css`:

```css
.capture-center {
  display: grid;
  gap: 18px;
}

.capture-status-card,
.capture-source-card,
.capture-run-list {
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  padding: 16px;
}

.capture-status-card {
  display: flex;
  align-items: center;
  gap: 10px;
}

.capture-source-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}

.capture-build-label {
  display: inline-flex;
  border-radius: 999px;
  background: var(--surface-muted);
  color: var(--muted);
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 700;
}

.capture-run-row {
  display: grid;
  grid-template-columns: 1.4fr 0.8fr 0.8fr 1.4fr;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid var(--border);
}
```

- [ ] **Step 5: Wire component into Agent workspace**

In `src/renderer/features/agent/agent-workspace.tsx`, import:

```tsx
import { CaptureCenter } from "./capture-center";
```

Add a new Agent child surface using the existing tab/surface structure. If the file already has an `activeAgentTab` union, add `"capture"` to it. Render:

```tsx
{activeAgentTab === "capture" ? <CaptureCenter /> : null}
```

Add a visible left-nav item labeled `Capture` near `Integrations` and `Agent API`.

- [ ] **Step 6: Run renderer test**

Run:

```bash
npm test -- src/renderer/features/agent/capture-center.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/renderer/features/agent/capture-center.tsx src/renderer/features/agent/capture-center.test.tsx src/renderer/features/agent/agent-workspace.tsx src/renderer/styles.css
git commit -m "feat: add capture center workspace"
```

---

### Task 8: SeaTalk Group Manual Sync UI Action

**Files:**
- Modify: `src/renderer/features/agent/agent-workspace.tsx`
- Modify: `src/renderer/api.ts`
- Test: existing renderer test or manual UI smoke

- [ ] **Step 1: Confirm API client exists**

Verify `syncSeaTalkGroupNow(subscriptionId)` exists from Task 6 in `src/renderer/api.ts`.

- [ ] **Step 2: Add group sync action in SeaTalk group list**

In `src/renderer/features/agent/agent-workspace.tsx`, import `syncSeaTalkGroupNow`.

Add a handler:

```tsx
async function syncSeaTalkGroup(subscriptionId: string) {
  beginAction("seatalk-group-sync");
  try {
    const result = await syncSeaTalkGroupNow(subscriptionId);
    setActionMessage(
      result.ok
        ? `SeaTalk group sync complete: ${result.digest_items_created} digest items`
        : `SeaTalk group sync skipped: ${result.warning ?? result.error ?? "not configured"}`
    );
    void refreshSeaTalk();
  } catch (error) {
    setActionMessage(error instanceof Error ? error.message : String(error));
  } finally {
    endAction("seatalk-group-sync");
  }
}
```

Pass this handler to `SeaTalkSubscriptionList` as `onSync`.

Update `SeaTalkSubscriptionList` props:

```tsx
function SeaTalkSubscriptionList({
  subscriptions,
  onDelete,
  onToggle,
  onSync,
  pending
}: {
  subscriptions: SeaTalkSubscription[];
  onDelete: (id: string) => void;
  onToggle: (subscription: SeaTalkSubscription) => void;
  onSync?: (id: string) => void;
  pending: boolean;
}) {
```

Inside each row, add:

```tsx
{subscription.kind === "group" && onSync ? (
  <button className="mini-button" disabled={pending} type="button" onClick={() => onSync(subscription.id)}>
    <RefreshCw size={16} />
    <span>Sync now</span>
  </button>
) : null}
```

- [ ] **Step 3: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 4: Manual UI smoke**

Run SPA and open Agent -> SeaTalk -> Groups. Add or use a group subscription with a group id. Click `Sync now`.

Expected:

- Button does not create a competing SeaTalk reader job.
- UI shows `SeaTalk group sync skipped: seatalk_group_reader_not_configured` until a safe reader exists.
- Task list shows a failed/skipped `seatalk.group.sync` job with a read plan in result.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/features/agent/agent-workspace.tsx src/renderer/api.ts
git commit -m "feat: add seatalk group manual sync action"
```

---

### Task 9: Verification Pass

**Files:**
- All files touched above

- [ ] **Step 1: Run focused backend tests**

Run:

```bash
npm test -- src/core/services/capture-task.test.ts src/core/services/capture-center-service.test.ts src/core/services/seatalk-group-tracking.test.ts
```

Expected: PASS.

- [ ] **Step 2: Run focused renderer test**

Run:

```bash
npm test -- src/renderer/features/agent/capture-center.test.tsx
```

Expected: PASS.

- [ ] **Step 3: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 4: Run shell architecture guard**

Run:

```bash
npm run shell:guard
```

Expected: PASS. This is required because new product behavior should remain Wails-aligned and must not add Electron shell work.

- [ ] **Step 5: Manual app smoke**

Run the Wails/SPA app using the repository's current dev command.

Expected:

- Agent navigation includes Capture.
- Capture Center lists sources in roadmap order and explicitly says order is not runtime priority.
- Test Agent Capture creates an Inbox Lead.
- Recent Runs render without crashing.
- SeaTalk group `Sync now` returns a visible skipped/not-configured result until a safe reader is implemented.

- [ ] **Step 6: Final commit if any verification fixes were needed**

```bash
git status --short
git add src/shared/types.ts src/core/services/capture-ingestion-service.ts src/core/services/capture-task.test.ts src/core/server.ts src/core/capture-events-api.test.ts src/core/services/task-manager.ts src/core/services/capture-center-service.ts src/core/services/capture-center-service.test.ts src/core/services/seatalk-group-tracking.ts src/core/services/seatalk-group-tracking.test.ts src/renderer/api.ts src/renderer/types.ts src/renderer/features/agent/capture-center.tsx src/renderer/features/agent/capture-center.test.tsx src/renderer/features/agent/agent-workspace.tsx src/renderer/styles.css
git commit -m "fix: stabilize capture center mvp"
```

---

## Self-Review

Spec coverage:

- Capture Center IA: covered by Tasks 4, 5, and 7.
- Push API / local tool delivery: covered by Tasks 1, 2, and Agent test capture in Task 7.
- Pull/scan inbound sources: covered by TaskManager single-flight in Task 3 and SeaTalk group scaffold in Task 6.
- Source roadmap order without runtime priority: covered in Tasks 4 and 7.
- SeaTalk focused group manual sync first: covered in Tasks 6 and 8.
- Runtime conflicts independent from roadmap order: covered in Task 3.
- AI Compile routing: initial metadata support covered in Task 1; deeper compile behavior remains existing service behavior and is not reimplemented in this MVP.

Known deferred requirements:

- Real SeaTalk group reader and digest persistence require a separate implementation plan after safe local reader design is approved.
- Merge Portal attach-back and Telegram media-safe polish require separate source-specific plans.
- Full ConnectorRegistry remains deferred; this MVP adds contracts and UI without forcing a broad registry migration.

Placeholder scan:

- No placeholder markers or unspecified test steps are intentionally left in this plan.

Type consistency:

- `CaptureInputMode`, `CaptureCenterSummary`, `CaptureSourceSummary`, `SeaTalkGroupReadPlan`, and `SeaTalkGroupSyncResult` are defined before use.
- `runSingleFlight` is defined before server usage.
- Renderer API functions are defined before component usage.
