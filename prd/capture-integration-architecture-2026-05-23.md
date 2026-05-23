# Capture Integration Architecture Proposal

Date: 2026-05-23

## Context

SPA is gaining more "outbound reach" capture capabilities: Telegram, SeaTalk Later, future SeaTalk Group Tracking, clipboard, browser capture, Codex/Claude agent capture, webhooks, and scheduled AI work. These capabilities are valuable, but they should not couple deeply into the main product shell, Lead/Artifact UI, or AI Compile implementation.

The current codebase already has useful primitives:

- `InboundMessage -> Lead -> AI Compile -> Artifact` is the right product protocol.
- `ArtifactService` and `AiCompileService` are starting to isolate AI Compile and artifact creation.
- Renderer features have begun moving out of `App.tsx` into `features/agent`, `features/inbox`, `features/artifacts`, and `features/topics`.

The current risk is that each connector still owns its own config, loop, state, HTTP endpoints, UI panel, DB schema, and route-to-Lead logic. Adding SeaTalk Group Tracking this way would make future refactors expensive and would blur product logic with connector-specific mechanics.

## Target Architecture

```txt
External / Local Sources
  Telegram | SeaTalk Later | SeaTalk Group | Clipboard | Browser | Codex | Claude | Webhook
        │
        ▼
Connector Adapter
  provider-specific auth/read/query/hydration
        │ emits
        ▼
Capture Event / Context Digest
  stable protocol, source metadata, provenance, dedupe
        │
        ▼
Capture Ingestion Service
  validates, dedupes, creates InboundMessage or DigestRun
        │
        ├── route_mode=capture -> Lead -> optional AI Compile
        ├── route_mode=context_digest -> reviewable digest items
        └── route_mode=agent_action -> task / prompt handoff
        │
        ▼
Task Manager
  manual, scheduled, retry, cancellation, health, resource budgets
```

## Core Modules To Introduce

### 1. Capture Protocol

Define stable shared contracts that connectors emit and the core product accepts.

Recommended types:

- `CaptureEvent`: one normalized inbound message or item that can become an `InboundMessage`.
- `ContextDigestRun`: one bounded context sync result, such as SeaTalk group digest.
- `DigestItem`: one reviewable extracted item from a context digest.
- `CaptureSourceRef`: provider, workspace, conversation, sender, message id, timestamp, url/path, and internal provenance ids.
- `CaptureRouteRequest`: route mode, requested target type, Topic hints, auto-compile preference, and review policy.

The protocol should live in `src/shared` and be versioned. Connector-specific raw payloads stay under `raw_payload`, but core product logic should depend on the normalized protocol, not connector internals.

### 2. Connector Registry

Add a registry so `server.ts` does not need to hard-code every connector's config/status/sync endpoints.

Each connector adapter should implement a small interface:

```ts
interface ConnectorAdapter {
  id: string;
  displayName: string;
  getConfig(): unknown;
  updateConfig(patch: unknown): unknown;
  getStatus(): ConnectorStatus;
  buildJobs(trigger: ConnectorTrigger): CaptureJob[];
}
```

Concrete adapters:

- `TelegramConnector`
- `SeaTalkLaterConnector`
- `SeaTalkGroupTrackingConnector`
- `ClipboardCaptureConnector`
- `BrowserCaptureConnector`
- `AgentCaptureConnector`

### 3. Capture Ingestion Service

Move ingestion/routing out of individual workers and HTTP handlers.

Responsibilities:

- Validate normalized capture events.
- Apply dedupe.
- Create or reuse `InboundMessage`.
- Route capture-mode events to Leads.
- Call `ArtifactService.autoProcessLeadIfEnabled`.
- Preserve provenance consistently.
- Never know how SeaTalk/Telegram/Chrome reads data.

This keeps the product protocol stable even when a connector implementation changes.

### 4. Task Manager

SPA is missing a general task/job module. Telegram polling, SeaTalk Later sync, future SeaTalk group sync, feedback pull, report generation, digest generation, and background AI Compile are all tasks.

The task manager should own:

- Job type and payload.
- Trigger source: manual, schedule, retry, startup, connector event.
- Queueing and concurrency.
- Cancellation.
- Retry/backoff.
- Timeout and resource budget.
- Status, progress, logs, and last result.
- Health alerts.

Minimum schema:

- `task_jobs`: id, type, status, priority, trigger_source, payload_json, progress_json, result_json, error, run_after, started_at, completed_at, attempts, max_attempts.
- `task_schedules`: id, job_type, payload_json, enabled, rrule/interval, next_run_at, last_run_at, last_result.
- `task_locks`: optional single-flight/concurrency guard.

Manual vs scheduled should only decide how a job is enqueued. They must use the same execution path.

### 5. Sync Planner / Read Plan

Connectors that read large local data must compile configuration into a bounded read plan before touching the source.

For SeaTalk:

```ts
type SeaTalkReadPlan =
  | { kind: "later_refs"; maxRefs: number }
  | { kind: "message_hydration"; messageIds: string[]; columns: string[] }
  | { kind: "group_delta"; groupId: string; afterCursor?: string; since?: string; limit: number; columns: string[] }
  | { kind: "pins"; groupId: string; since?: string; limit: number }
  | { kind: "mentions"; userId: string; since?: string; limit: number };
```

The engine should never perform broad reads and filter in SPA memory when a narrower source/table/index query exists.

## SeaTalk Specific Design

### Safety

Do not launch the SeaTalk app binary for routine sync. That path is experimental only because it may perturb SeaTalk login/session protection.

Preferred ingestion order:

1. Official SeaTalk/bot/relay API if available.
2. Trusted local relay from an approved client.
3. Independent read-only local reader that does not start SeaTalk.
4. Explicit diagnostic/export helper only, never default.

### Performance

SeaTalk local data can be multi-GB. Routine sync must not copy the full chat DB.

Allowed by default:

- Small metadata/index reads.
- Bounded read-only SQL queries.
- Specific message hydration by id.
- Specific group delta by group id + cursor + limit.

Not allowed by default:

- Copying `main_<user>.sqlite`.
- Copying `search_<user>.sqlite`.
- Full group history scan.
- Broad DB scan followed by SPA-side filtering.
- Parallel SeaTalk reader jobs that compete with the live app.

### SeaTalk Later Plan

Later is user-curated and should stay a specialized read plan:

```txt
read small Later metadata
  -> produce message refs
  -> hydrate only those message ids
  -> emit CaptureEvent source=im:seatalk-later
  -> CaptureIngestionService
```

### SeaTalk Group Tracking Plan

Group Tracking should use a separate read plan:

```txt
tracked group config
  -> group_id + cursor + window + limit
  -> read bounded delta
  -> AI Context Digest
  -> review digest items
  -> selected items become Leads / follow-ups / Codex prompts
```

V0 defaults:

- One SeaTalk reader job at a time.
- Default window: 24 hours.
- Default max messages: 200.
- Hard cap: 500.
- Warning above 10 seconds.
- Hard timeout around 30 seconds.
- No routine DB copy over 50 MB.
- Visible cancellation/backoff.

## API Shape

Keep provider-specific APIs thin and route most behavior through generic capture/task APIs.

Generic:

- `POST /capture/events`
- `GET /capture/events`
- `POST /capture/events/:id/route`
- `GET /capture/digest-runs`
- `GET /capture/digest-runs/:id`
- `POST /capture/digest-items/:id/save`
- `POST /tasks`
- `GET /tasks`
- `GET /tasks/:id`
- `POST /tasks/:id/cancel`
- `GET /task-schedules`
- `POST /task-schedules`
- `PATCH /task-schedules/:id`

Connector registry:

- `GET /connectors`
- `GET /connectors/:id/config`
- `PATCH /connectors/:id/config`
- `GET /connectors/:id/status`
- `POST /connectors/:id/actions/:action`

SeaTalk-specific actions can remain narrow:

- `POST /connectors/seatalk-group/actions/search-groups`
- `POST /connectors/seatalk-group/actions/sync-group`
- `POST /connectors/seatalk-later/actions/sync`

Those actions should enqueue tasks rather than run long jobs inline once task management exists.

## Refactor Path

1. Extract `CaptureIngestionService` around existing `createInboundMessage`, `routeInboundMessage`, and `ArtifactService.autoProcessInboundRouteIfEnabled`.
2. Introduce `TaskManager` with in-process execution first; persist job state in SQLite.
3. Move Telegram polling and SeaTalk Later sync behind task jobs while keeping current UI behavior.
4. Add `ConnectorRegistry` and convert current hard-coded connector endpoints into registry-backed endpoints.
5. Implement SeaTalk read-plan interfaces before adding Group Tracking.
6. Add SeaTalk Group Tracking as a connector that emits digest runs, not raw message mirrors.

## Wails + Go Compatibility

This architecture is compatible with a future Wails + Go backend and should be treated as a migration-enabling seam.

If SPA eventually moves from Electron/TypeScript backend code to Wails + Go, the desired split is:

- React renderer remains a UI client.
- Go backend owns local SQLite, filesystem access, connector readers, task execution, cancellation, schedules, and OS integration.
- Shared contracts are JSON/API schemas rather than TypeScript-only internal shapes.
- The UI calls stable commands or local HTTP-style APIs such as `POST /capture/events`, `POST /tasks`, and `GET /connectors`.
- Connector-specific code stays behind adapter boundaries, so SeaTalk/Telegram/Chrome/agent integrations do not leak into artifact UI or AI Compile screens.

The migration risk is high if we port the current shape directly, because today `server.ts`, DB methods, connector loops, and renderer integration panels still know too much about each other. The safer path is to modularize in TypeScript first, then move modules to Go behind stable protocols when the boundaries are proven.

Recommended pre-Wails order:

1. Define and stabilize the `Capture Protocol` in shared JSON-compatible types.
2. Extract `CaptureIngestionService` so all capture sources use the same ingestion boundary.
3. Add a minimal SQLite-backed `TaskManager` in the current backend.
4. Move existing Telegram and SeaTalk Later loops into task jobs.
5. Add `ConnectorRegistry` and generic connector APIs.
6. Add SeaTalk `ReadPlan` and Group Tracking only after the task/connector/read-plan seams exist.
7. Consider Wails/Go migration after the backend modules are separated enough that Go can reimplement `TaskManager`, connector adapters, and local readers without changing renderer product code.

Do not migrate to Wails + Go before extracting these seams; otherwise the migration becomes a rewrite of current coupling rather than a backend replacement.

## Guardrails

- Main product code should depend on capture protocol, not provider details.
- Connector adapters can import provider-specific readers; core services cannot.
- AI Compile should consume Leads or DigestItems, not raw connector payloads.
- Task Manager owns schedule/retry/cancel/health; connector workers should not each run their own custom loop long-term.
- Large local readers must expose byte/message/time budgets in the job payload and report actual usage.
- Every generated Lead/artifact must preserve provenance but avoid leaking internal ids into user-facing text.
