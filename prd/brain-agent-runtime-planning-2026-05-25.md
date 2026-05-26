# Brain AI Agent Assembly And Runtime Registry Plan

Date: 2026-05-25

## Problem

The current Brain configuration is too close to a single model/provider settings page. Modern agent products make the agent's assembled parts visible: runtime, model, instructions, persona, skills, tools, permissions, memory, triggers, and logs. SPA needs the same clarity so the user can understand and shape what an agent is before it runs.

The product direction is to evolve Brain AI from "configure one LLM provider and prompts" into an agent assembly workbench:

```txt
Runtime discovery
  -> Runtime registry
      -> Agent builder
          -> Soul + Instructions + Skills + Runtime + Model
              -> Prompt compile / dry-run preview
                  -> TaskManager run + logs + feedback
```

## Goals

- Let users see which AI runtimes are available on the machine or workspace before configuring an agent.
- Let users choose the runtime and model when creating or editing an agent.
- Make agent configuration understandable as visible assembled parts: Soul, instructions, skills, tools, memory scope, and triggers.
- Treat existing SPA capabilities such as AI Compile, capture, `/spa-capture`, `/topicswork`, `/metricsync`, report drafting, and connector workflows as installable skills that can be attached to agents.
- Keep SPA's default personal assistant as a first-class built-in agent, not a hidden hard-coded behavior.
- Preserve local-first privacy: runtime detection must use approved local manifests, app/CLI presence, configured endpoints, local health checks, Admin-registered devices, or explicit user pairing. It must not scrape private app internals or bypass third-party product policy.

## Success Metrics

- A user can open Brain AI and see detected runtimes with health, capability, and workload status.
- In V0, a user can inspect built-in agents and understand their runtime, model, Soul, instructions, and selected skills without editing raw JSON.
- SPA can explain why a skill is unavailable for a selected runtime, such as missing vision, tool-use, MCP, filesystem, browser, or coding capability.
- The default SPA agent can be represented by the same Agent model used for custom agents.
- Each agent run records the selected runtime, model, skill set, prompt pack versions, assembled prompt fingerprint, source context, and logs.
- Prompt or skill updates can be audited and rolled back through versioned local or Admin-default prompt packs.

## Core Concepts

### Runtime

A runtime is an execution environment that can run one or more AI agents. User-facing examples include local/desktop coding agents such as Codex CLI and Claude Code CLI, configured model API providers, MCP-capable runtimes, and future remote team runtimes.

`Local SPA Core` is not a primary user-facing runtime. It is SPA's internal orchestration layer for local persistence, TaskManager jobs, ActionRun state, logs, connector execution, and API boundaries. It can appear in diagnostics/system health, but Brain should not market it as a selectable runtime or foreground implementation details such as DB ownership.

Brain V0 default runtime selection order is:

```txt
Codex CLI -> Claude Code CLI -> Model API Provider
```

Codex CLI is the recommended default when safely detected and paired. Claude Code CLI is an explicit local-agent alternative. Model API Provider is a fallback/simple-model path for lighter inline actions or when local agent CLIs are unavailable.

A runtime record should include:

- `id`, `name`, `kind`, `owner`, `visibility`, and source of detection.
- Health: online/offline/error, last checked, version, daemon/process/app status, and restart/stop capability when supported.
- Capabilities: chat, vision, tool calling, code execution, filesystem access, browser access, MCP, long-context, structured output, streaming, background tasks, and local-only mode.
- Model options: provider, model id, display name, context window, cost/rate metadata when known, and default model.
- Operational state: active agents, workload, last run, logs URL or local log reference.
- Auth state: configured, missing key, expired, local-only, or requires pairing.

### Agent

An agent is a configured AI worker assembled from Soul, instructions, runtime/model, skills, permissions, memory scope, and triggers.

Agent records should include:

- Name, icon, description, visibility: Personal or Workspace.
- Runtime and model selection.
- Soul: durable identity, mission, behavioral rules, boundaries, and tone.
- Instructions: task-specific operating guidance.
- Skills: installed capability modules with prompts, tools, permissions, schemas, and examples.
- Context scope: local knowledge sources, Topics, Metrics, connector sources, or explicit no-memory mode.
- Triggers: manual, capture event, scheduled task, connector event, API/MCP call, or chat command.
- Run policy: approval requirements, budget limits, retry behavior, and logging level.

### Soul

Soul is the agent's stable product identity. It is not the same as a task prompt. It should define mission, working style, boundaries, and decision principles. SPA's default Soul should express "local-first personal work intelligence assistant grounded in user-owned knowledge."

### Skill

A skill is an installable package of capability. It can contribute prompt instructions, tool permissions, input schemas, output schemas, UI configuration, examples, and required runtime capabilities.

Current SPA behavior that should become skills includes:

- AI Compile for Leads and artifacts.
- Clipboard/image capture judgment.
- `/spa-capture` agent-session capture.
- Topic work and Merge Portal preparation.
- Metrics read/update capability.
- Report drafting and review.
- SeaTalk/Telegram/Obsidian normalization where applicable.
- Future specialized research, coding, browser, and maintenance agents.

### Prompt Compiler

The Prompt Compiler assembles an agent run from stable parts instead of hiding one large prompt string. It should produce an auditable preview:

```txt
Product guardrails
  + Agent Soul
  + User instruction
  + Selected skill instructions
  + Runtime capability constraints
  + Current task and source context
  + Output contract
```

The compiler should expose a readable preview for advanced users and store a fingerprint/version bundle for reproducibility.

## Product Experience

### Runtime Registry

Brain AI gets a `Runtimes` surface similar to the reference screenshot:

- Left side: user-understandable agent execution choices, with Codex CLI first, Claude Code CLI second, and Model API Provider as fallback.
- Model API providers remain available as fallback/simple-model runtimes and should be named that way in UI, not as "Active Brain Provider".
- Main table/detail: runtime name, health, assigned agents, workload, version, capabilities, logs, restart, stop, and menu actions where supported.
- Detection actions: scan local CLI runtimes, add configured model provider, pair remote/team runtime, test selected runtime.
- Each runtime detail shows detected capabilities, available models, auth state, logs, recent runs, and safety warnings.

### Agent Profiles

V0 should make built-in agents inspectable rather than exposing a full custom Agent Studio:

- Built-in profiles: SPA Default Agent, Inbox Compile Agent, and Topic Report Editor Agent.
- Runtime/model visibility and lightweight selection where product-safe.
- Soul/instruction summary, not a large hidden prompt blob.
- Selected Skill Set, required capabilities, permissions, and output contracts.
- Context and memory scope such as local knowledge, Topics, Metrics, connector scopes, or no-memory mode.
- Trigger/run policy summary: manual, capture event, scheduled task, connector event, API/MCP call, or chat command.
- Advanced details entry points for compiled prompt preview, skill versions, prompt fragments, and related local files. These details should be secondary; the default Agent Profile should remain a readable settings/explanation card rather than a prompt compiler workbench.
- Local-file editing actions such as Open with... and Reveal in Finder for related Skill folders/files. SPA should not build a large in-app prompt editor in V0.

Arbitrary custom Agent creation, drag-and-drop workflows, free-form orchestration, and complex Agent Studio behavior are out of V0 scope.

### Skill Library

Skills should be visible and composable:

- Installed skills, built-in skills, and optional workspace skills.
- Each skill card shows what it does, required runtime capabilities, tools/connectors used, permissions, and output contract.
- Skills can be attached to one or more agents.
- Skill Detail should support local-file editing actions such as Open with... and Reveal in Finder. SPA should not build a heavy prompt editor in V0.
- Skill storage should use a folder with `manifest.json`, `SKILL.md`, and optional `examples/` and `tests/`.
- AI Compile prompt functions should migrate from current prompt-like rows toward manifest-backed Skills.

## Functional Requirements

- SPA must store runtime records separately from provider secrets and agent definitions.
- Runtime detection must be repeatable and must record what source produced each finding.
- Runtime detection must degrade gracefully: unknown or unsupported runtimes can appear as "detected, not configured" instead of failing the Brain page.
- Runtime capability checks must drive UI enablement. For example, an image-understanding skill should require a vision-capable runtime.
- Agent Profile display/configuration must validate that runtime, model, Soul, and selected skills are compatible.
- Agent run records must include runtime id, model id, agent id, skill ids, prompt versions, and provenance.
- SPA owns Skill storage and versioning. External runtimes, including local CLIs, receive compiled run packets and must not become the durable Skill store.
- Runtime execution should be wrapped by SPA so run records capture exit code, duration, output references, schema/materialization validation, warnings, and failures without depending on private runtime internals.
- Skill quality should be aggregated from SPA-observed run data, validation results, failure diagnostics, and human corrections. Runtime health and Skill quality are separate views.
- Built-in SPA agents must be represented in the Agent registry.
- Capture can be modeled as either a trigger into SPA's built-in agent or as specialized capture agents, depending on the configured workflow.
- Workspace agents should be assignable only when visibility and permissions allow it.
- User-customized Souls, skills, prompts, and runtime choices must not be overwritten by Admin default pulls without explicit action.

## V0 Scope

- Runtime registry data model and read-only detection for safe local agent CLIs such as Codex CLI / Claude Code CLI where possible, plus the configured model API provider as fallback.
- Manual "scan runtimes" action and health display.
- Agent registry with built-in Agent Profiles only: SPA Default Agent, Inbox Compile Agent, and Topic Report Editor Agent.
- Runtime/model visibility and lightweight selection where product-safe.
- Soul, instruction, and selected Skill Set visibility.
- Built-in skills for AI Compile, capture, Topic preparation, Metrics, and report drafting as manifest-backed entries.
- Local-file Skill editing via Open with... / Reveal in Finder plus validation, local override detection, and restore default.
- Prompt Compiler preview and run fingerprint as advanced/diagnostic details, not as the default Agent Profile layout.
- TaskManager-backed run history and basic logs.
- Brain Runs V0 as AI action history and failure recovery, not a generic TaskManager/connector job center. Run detail keeps user-facing recovery copy visible and advanced diagnostics collapsed by default.

## Out Of Scope For V0

- Fully remote multi-user runtime scheduling.
- Marketplace distribution of third-party skills.
- Automatic private app scraping for runtime discovery.
- Autonomous installation of external runtimes.
- Fine-grained billing/cost optimization beyond basic metadata display.
- Replacing existing connector setup screens in the first slice.
- Arbitrary custom Agent creation, complex Agent Studio, drag-and-drop workflows, and free-form multi-agent orchestration.
- Built-in prompt editing workbench for Skills. Users edit Skill files in their chosen local editor.

## Technical Direction

- Wails + Go remains the active shell direction. New shell/native runtime detection should live under `wails/`, Wails verification scripts, or shared JSON-compatible contracts.
- `src/electron/` remains legacy/frozen unless explicitly requested.
- Runtime and agent contracts should be JSON-compatible and usable by the React renderer, future Go backend, MCP server, CLI, and Admin Portal.
- Existing `TaskManager` should own run history, retries, cancellation, progress, and logs for agent runs.
- Existing `ConnectorRegistry` direction should inform runtime detection and skill permissions, but runtimes and connectors are separate concepts.
- Admin Portal can later distribute versioned default Souls, skills, and prompt packs, but local SPA remains the source of user-specific overrides and private knowledge.

## Delivery Plan

### Phase 0: Contract And IA

- Define `Runtime`, `Agent`, `Soul`, `SkillManifest`, `PromptCompilePlan`, and `AgentRun` contracts.
- Add Brain IA: Runtimes, Agents, Skills, Prompt Packs.
- Convert existing provider config requirements into the first runtime source.

### Phase 1: Runtime Registry V0

- Detect safe local agent CLIs such as Codex CLI and Claude Code CLI where possible, plus the configured model API provider as fallback.
- Keep Local SPA Core in diagnostics/system health rather than the main user-facing runtime list.
- Show runtime health, model options, capability tags, and logs/test action.
- Store detection runs and errors.

### Phase 2: Agent Profiles V0

- Represent the built-in SPA agent in the registry.
- Represent Inbox Compile Agent and Topic Report Editor Agent in the registry.
- Add lightweight runtime/model/Soul/instruction/skill visibility and product-safe configuration.
- Add compatibility validation and prompt compile preview.

### Phase 3: Skills As Product Surface

- Turn AI Compile prompt functions into built-in skills.
- Add skill manifests for capture, Topic preparation, Metrics, and reports.
- Show skill requirements, permissions, and output contracts in the UI.

### Phase 4: Runtime Operations

- Add runtime restart/stop/log actions where supported.
- Add workload and assigned-agent display.
- Connect run history and diagnostics to TaskManager and Admin device health.

### Phase 5: Runs And ActionRun UX

- Add the Brain `Runs` surface for AI action history.
- Show recent AI runs with filters for Agent, Skill, Runtime, Status, Time, and Trigger.
- Provide run detail with user-facing status, target, selected Agent/Runtime/Skills, compact trace, failure reason, retry/recovery actions, and collapsed advanced diagnostics.
- Keep connector sync jobs in Capture/Integrations/Task diagnostics unless they trigger actual AI processing.
- Ensure retry creates a new ActionRun and preserves the failed run for audit and skill-quality learning.

## Risks

- Detection can become brittle if it depends on private app internals. Mitigation: use explicit manifests, configured providers, CLI/API health checks, and user pairing only.
- Agent configuration can become too complex. Mitigation: V0 ships built-in Agent Profiles only, uses progressive disclosure, and avoids arbitrary custom Agent creation until Skill contracts and Runs are stable.
- Skills can become hidden prompt blobs again. Mitigation: every skill must expose requirements, permissions, prompt fragments, and output contracts.
- Runtime choice can create inconsistent behavior. Mitigation: capability validation, model defaults, and prompt compile fingerprints.

## Open Questions

- Should `Soul` be versioned independently from agent records or embedded in agent revisions?
- Should workspace-visible agents require Admin Portal identity in V0, or can local workspace visibility be a product placeholder first?
- Which external runtimes should be explicitly detected first after Codex CLI and Claude Code CLI?
- Should capture agents be separate agent records by default, or should they be trigger configurations on the built-in SPA agent?
