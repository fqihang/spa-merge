# Brain Agent Runtime Design

Date: 2026-05-25
Status: Design approved for spec drafting
Scope: Implementable product and technical specification for Brain AI Runtime Registry, Agent Builder, Soul, Skill Library, and Prompt Compile Preview.

## Context

Brain AI currently behaves mainly like a model provider and prompt configuration page. The target product experience is an agent assembly workbench where users can see available runtimes, choose a runtime/model for an agent, attach visible skills, edit Soul and instructions, and understand what will run before it runs.

The design follows these approved choices:

- Runtime Registry V0 is practical: configured Brain provider, SPA local runtime, and local Claude/Codex/Cursor detection.
- Agent Builder V0 supports the built-in SPA Agent plus personal custom agents.
- Skill Library uses two layers: user-facing product skills backed by lower-level prompt functions, tools, permissions, and schemas.
- The implementation direction is registry-first: define stable contracts first, then build Runtimes, Agents, Skills, Prompt Compile Preview, and run metadata on top.

## Goals

- Make Brain AI an agent control plane rather than a single provider settings page.
- Let users detect and inspect available runtimes before configuring agents.
- Let users assemble agents from runtime, model, Soul, instructions, skills, context scope, and run policy.
- Keep existing Brain provider config and prompt functions compatible during migration.
- Keep runtime detection safe, explainable, repeatable, and local-first.
- Make skill compatibility explicit through runtime capability validation.
- Record agent run metadata so behavior is auditable and reproducible.

## Non-Goals

- Workspace-shared agents and member assignment.
- Remote or team runtime scheduling.
- Automatic installation of external runtimes.
- Marketplace distribution of third-party skills.
- Billing or cost optimization.
- Deep control of Claude/Codex/Cursor sessions or private app internals.
- Replacement of existing connector setup screens in the first slice.

## Conceptual Model

Brain AI becomes an Agent Control Plane. It owns discovery, configuration, compatibility validation, prompt compile planning, and run metadata. Execution remains delegated to runtimes, SPA core services, TaskManager, MCP tools, and connectors.

### Runtime

A `Runtime` is an execution environment that can run AI work. V0 runtime types:

- `spa_local`: the local SPA core/Wails runtime.
- `brain_provider`: an OpenAI-compatible provider configured in Brain.
- `desktop_agent`: Claude, Codex, Cursor, or similar local desktop/CLI agent runtime.
- `mcp_runtime`: reserved for future MCP-capable runtimes.

Runtime records describe health, capabilities, model options, version, workload, logs, and supported operations. They do not own product skills or user memory.

### Agent

An `Agent` is a configured AI worker assembled from:

- Runtime and model.
- Soul.
- Task instructions.
- Product skills.
- Context scope.
- Run policy.

V0 supports:

- A built-in `SPA Agent` materialized from existing Brain behavior.
- User-created personal agents.

Workspace visibility appears as a future disabled state only.

### Soul

`Soul` is stable agent identity and operating philosophy: mission, behavior principles, boundaries, tone, and privacy posture. It is separate from one-off task instructions.

The default SPA Soul should describe SPA as a local-first personal work intelligence assistant grounded in user-owned knowledge and configured connectors.

### Skill

A `Skill` is an installable capability package, not just a prompt string.

There are two levels:

- `Product Skill`: user-facing capability, such as AI Compile, Capture, Topic Prep, Metrics Sync, Report Draft, and SPA Session Capture.
- `Prompt Function`: maintainable prompt unit, such as Lead Triage, Clipboard Judge, Lead Distribution Compile, Report Draft, and Suggestion Scan.

A product skill can depend on one or more prompt functions, tools, APIs, permissions, input/output schemas, approval rules, and runtime capabilities.

### PromptCompilePlan

`PromptCompilePlan` is an auditable preview of one planned agent run. It combines:

- Product guardrails.
- Agent Soul.
- User/task instruction.
- Selected skill instructions.
- Runtime capability constraints.
- Source/context payload.
- Output contract.

The plan includes warnings and a fingerprint so later AgentRun records can explain what was assembled.

### AgentRun

`AgentRun` records a real execution attempt. TaskManager remains responsible for status, retries, cancellation, progress, and logs. AgentRun links the job to agent id, runtime id, model id, skill ids, prompt versions, compile fingerprint, and errors.

## Product Information Architecture

Brain AI should have four internal tabs under the existing Agent workspace.

### Runtimes

First screen for the new Brain AI workbench.

Layout:

- Left: host list, local/remote grouping, search, health filters.
- Main: runtime table and selected runtime detail.

Runtime table columns:

- Runtime name.
- Health.
- Capabilities.
- Models.
- Assigned agents.
- Workload.
- Version.
- Actions.

V0 actions:

- Scan runtimes.
- Test runtime.
- View logs when available.
- Rescan selected runtime.
- Enable or disable configured/manual runtime.

Restart and Stop are shown only when a runtime explicitly exposes those safe operations.

### Agents

Shows the built-in SPA Agent and personal custom agents.

Create/edit form sections:

- Profile: icon, name, description.
- Visibility: Personal enabled; Workspace disabled/future.
- Runtime: selected from Runtime Registry.
- Model: selected from runtime model options.
- Soul: built-in or custom Soul.
- Instructions: task-level guidance.
- Skills: product skill selection with compatibility status.
- Context Scope: allowed SPA sources such as Inbox, Topics, Metrics, Reports, and selected connector outputs.
- Run Policy: approval rules, budgets, logging level.
- Compile Preview: generated PromptCompilePlan with warnings and fingerprint.

Agent save validates runtime/model/skill compatibility before persisting.

### Skills

Shows product skills first. Prompt functions are nested implementation detail.

V0 product skills:

- AI Compile.
- Capture.
- Topic Prep.
- Metrics Sync.
- Report Draft.
- SPA Session Capture.

Each skill card displays:

- Purpose.
- Required runtime capabilities.
- Prompt functions used.
- Tools/APIs/connectors used.
- Requested permissions.
- Input and output contract.
- Approval behavior.
- Compatible triggers.

### Prompt Packs

Lower-frequency admin/advanced surface for:

- Factory defaults.
- Local overrides.
- Admin Portal prompt pack defaults.
- Version history and restore actions.

Existing prompt editing remains available here during migration.

## Data Contracts

Contracts must be JSON-compatible so React, TypeScript core, Wails Go, MCP, CLI, and future Admin Portal can share them.

```ts
type RuntimeCapability =
  | "chat"
  | "vision"
  | "tool_calling"
  | "structured_output"
  | "streaming"
  | "filesystem"
  | "browser"
  | "coding"
  | "mcp"
  | "long_context"
  | "background_tasks"
  | "local_only";

type RuntimeAction =
  | "test"
  | "view_logs"
  | "rescan"
  | "enable"
  | "disable"
  | "restart"
  | "stop";

type RuntimeRecord = {
  id: string;
  kind: "spa_local" | "brain_provider" | "desktop_agent" | "mcp_runtime";
  name: string;
  provider?: "openai" | "deepseek" | "glm" | "custom" | "claude" | "codex" | "cursor";
  hostId: string;
  detectionSource: "config" | "wails" | "cli" | "app" | "manifest" | "manual";
  health: "online" | "offline" | "degraded" | "not_configured" | "error";
  capabilities: RuntimeCapability[];
  models: RuntimeModel[];
  version?: string;
  workload?: { activeRuns: number; status: "idle" | "busy" | "unknown" };
  actions: RuntimeAction[];
  lastCheckedAt: string;
  errorCode?: string;
  errorMessage?: string;
};

type RuntimeModel = {
  id: string;
  displayName: string;
  providerModelId: string;
  default?: boolean;
  contextWindow?: number;
  capabilities?: RuntimeCapability[];
};
```

```ts
type AgentRecord = {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  visibility: "personal";
  runtimeId: string;
  modelId?: string;
  soulId: string;
  instructions: string;
  skillIds: string[];
  contextScope: AgentContextScope;
  runPolicy: AgentRunPolicy;
  enabled: boolean;
  builtIn?: boolean;
  createdAt: string;
  updatedAt: string;
};

type AgentContextScope = {
  inbox: "none" | "read";
  topics: "none" | "read";
  metrics: "none" | "read" | "read_write";
  reports: "none" | "read" | "read_write";
  connectors: Array<{ connectorId: string; mode: "none" | "read" }>;
};

type AgentRunPolicy = {
  approval: "none" | "before_external_action" | "before_write" | "always";
  maxRuntimeSeconds?: number;
  logging: "minimal" | "standard" | "debug";
};
```

```ts
type SoulRecord = {
  id: string;
  name: string;
  description: string;
  prompt: string;
  source: "built_in" | "local_custom" | "workspace";
  version: string;
  createdAt: string;
  updatedAt: string;
};

type SkillManifest = {
  id: string;
  name: string;
  kind: "product_skill" | "prompt_function";
  description: string;
  requiredCapabilities: RuntimeCapability[];
  promptFunctionKeys: string[];
  tools: string[];
  permissions: SkillPermission[];
  inputSchema?: JsonSchemaLike;
  outputSchema?: JsonSchemaLike;
  approval: "none" | "before_external_action" | "before_write" | "always";
  triggers: Array<"manual" | "capture_event" | "schedule" | "connector_event" | "api" | "mcp" | "chat_command">;
  source: "built_in" | "local_custom" | "workspace";
  version: string;
};

type SkillPermission = {
  resource: "inbox" | "topic" | "metric" | "report" | "connector" | "filesystem" | "browser";
  access: "read" | "write" | "execute";
};
```

```ts
type PromptCompilePlan = {
  id: string;
  agentId: string;
  runtimeId: string;
  modelId?: string;
  layers: Array<{
    kind:
      | "product_guardrail"
      | "soul"
      | "instruction"
      | "skill"
      | "runtime_constraint"
      | "context"
      | "output_contract";
    sourceId: string;
    textPreview: string;
    version?: string;
  }>;
  warnings: Array<{ code: string; message: string; blocking: boolean }>;
  fingerprint: string;
  createdAt: string;
};

type AgentRunRecord = {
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
};
```

## API Surface

V0 HTTP APIs:

- `GET /brain/runtimes`
- `POST /brain/runtimes/scan`
- `POST /brain/runtimes/:id/test`
- `GET /brain/agents`
- `POST /brain/agents`
- `PATCH /brain/agents/:id`
- `POST /brain/agents/:id/compile-preview`
- `GET /brain/skills`
- `GET /brain/prompt-packs`
- `POST /brain/agent-runs`
- `GET /brain/agent-runs?agent_id=&runtime_id=`

Secret handling:

- API keys stay in existing provider secret storage.
- Public runtime responses never return raw secrets.
- Masked API key values must not be persisted as replacement secrets.

## Runtime Detection

Runtime detection is safe, bounded, and repeatable.

### Detection Sources

1. Config source:
   - Reads existing Brain provider config.
   - Creates a `brain_provider` runtime.
   - Missing API key becomes `not_configured`, not hidden.

2. SPA local source:
   - Registers the local SPA core/Wails runtime.
   - Reports profile, core mode, API health, log paths, and TaskManager workload.

3. CLI source:
   - Detects `claude`, `codex`, and `cursor` command availability.
   - Runs only safe version/help/health commands with timeout.
   - Does not enter user projects, read sessions, or inspect private data.

4. App presence source:
   - Uses macOS app presence checks for known app paths or Launch Services.
   - App presence alone yields detected/not configured or degraded state.

5. Manual source:
   - Supports user-provided command/path/endpoint with explicit test.
   - Manual runtimes are disabled until test succeeds or user chooses to keep them in not configured state.

### Health States

- `online`: test succeeds and at least one model/capability is usable.
- `not_configured`: runtime exists but lacks auth, endpoint, pairing, or command setup.
- `offline`: config exists but health check fails.
- `degraded`: runtime works but only part of expected capability is available.
- `error`: detector failed unexpectedly and returns a stable error code.

### Error Codes

V0 should use stable machine-readable codes:

- `cli_not_found`
- `app_not_found`
- `auth_missing`
- `health_timeout`
- `endpoint_unreachable`
- `unsupported_version`
- `model_unavailable`
- `detector_failed`

The UI may show readable localized messages, but control flow must use codes.

## Compatibility Validation

Agent save and compile preview both run compatibility validation.

Rules:

- Runtime must exist and be enabled.
- Model must belong to selected runtime.
- Each skill's `requiredCapabilities` must be present on runtime or selected model.
- Each skill permission must be allowed by `contextScope` and `runPolicy`.
- Skills requiring writes must use approval unless the policy explicitly allows writes.

Warning behavior:

- Blocking warnings prevent save/run.
- Non-blocking warnings allow save with visible degradation notice.

Examples:

- AI Compile with image input requires `vision`; missing vision creates blocking warning `requires_vision`.
- Metrics Sync read/write requires metric permission and relevant API capability; missing write permission creates blocking warning `missing_metric_write_permission`.
- Structured output unavailable creates non-blocking warning `structured_output_unverified` if the skill has a fallback parser.

## Migration Strategy

Existing behavior must keep working.

1. Existing Brain provider config becomes a `brain_provider` runtime source.
2. Existing prompt keys become built-in `prompt_function` skill manifests.
3. Product skills reference those prompt functions.
4. The default SPA Agent is materialized from existing Brain settings.
5. Old Brain prompt/provider editing remains accessible under Prompt Packs or advanced settings until the new UI fully replaces it.
6. User-customized prompts and provider choices are preserved.

## Implementation Sequence

1. Define shared contracts and built-in skill manifests.
2. Implement runtime registry service for existing provider and SPA local runtime.
3. Add CLI/app presence detectors for Claude, Codex, and Cursor.
4. Materialize default SPA Agent from existing Brain behavior.
5. Add Runtimes, Agents, Skills, and Prompt Packs UI.
6. Add PromptCompilePlan preview.
7. Add AgentRun metadata linked to TaskManager.
8. Keep legacy Brain provider/prompt editing available through the new IA.

## Testing Strategy

Contract tests:

- RuntimeRecord, AgentRecord, SoulRecord, SkillManifest, PromptCompilePlan, and AgentRunRecord schema validation.

Detection tests:

- Brain provider configured.
- Brain provider missing key.
- SPA local health success and failure.
- Claude/Codex/Cursor CLI found.
- CLI not found.
- CLI timeout.
- App presence found without CLI.

Compatibility tests:

- Vision skill blocked on non-vision runtime.
- Metrics write skill blocked without permission.
- Read-only skill allowed on basic chat runtime.
- Structured output warning is non-blocking when fallback exists.

Migration tests:

- Existing Brain provider config maps to runtime.
- Default SPA Agent is generated without changing behavior.
- Existing prompt keys map to prompt function manifests.

Renderer tests:

- Runtimes tab empty, online, degraded, and error states.
- Agent form runtime/model dependency.
- Disabled skill reason rendering.
- Compile Preview warning rendering.

Wails boundary tests:

- Runtime scan shell/native behavior stays under Wails/shared contract boundaries.
- No new runtime detection work is added to legacy Electron files.
- `npm run shell:guard` or `npm run wails:verify` remains the closing verification gate for shell/runtime work.

## Privacy And Safety

- Runtime detection must not read user prompts, local project files, third-party app conversations, or private runtime sessions.
- Runtime logs exposed in Brain must avoid secrets and private content by default.
- Home directory paths may be shortened or redacted in UI.
- Agent runs must preserve provenance, but source content should only be included according to context scope and logging level.
- No runtime gets write access just because it is detected. Permission comes from skill, context scope, and run policy.

## Risks And Mitigations

- Risk: Runtime detection becomes brittle.
  Mitigation: prefer config, manifests, CLI health checks, and explicit user pairing over private internals.

- Risk: Skill Library becomes another prompt list.
  Mitigation: product skills must declare capabilities, tools, permissions, schemas, approval, and prompt functions.

- Risk: Agent Builder becomes too complex.
  Mitigation: start with built-in SPA Agent, personal agents, presets, and progressive disclosure.

- Risk: Runtime differences cause inconsistent agent output.
  Mitigation: compatibility validation, runtime constraints in PromptCompilePlan, and run fingerprints.

- Risk: Old Brain behavior regresses.
  Mitigation: preserve provider config, prompt keys, and default SPA Agent compatibility during migration.

## Open Decisions Deferred

- Whether Soul versions are independent records forever or embedded in agent revisions later.
- When Workspace agents become active and whether they require Admin Portal identity.
- Whether capture flows should appear as separate agents by default or as triggers on the SPA Agent.
- Which remote/team runtimes should be supported after V0.
