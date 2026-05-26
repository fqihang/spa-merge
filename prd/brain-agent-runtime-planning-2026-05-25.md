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
- A user can create an agent by selecting runtime, model, Soul, instruction, and one or more skills without editing raw JSON.
- SPA can explain why a skill is unavailable for a selected runtime, such as missing vision, tool-use, MCP, filesystem, browser, or coding capability.
- The default SPA agent can be represented by the same Agent model used for custom agents.
- Each agent run records the selected runtime, model, skill set, prompt pack versions, assembled prompt fingerprint, source context, and logs.
- Prompt or skill updates can be audited and rolled back through versioned local or Admin-default prompt packs.

## Core Concepts

### Runtime

A runtime is an execution environment that can run one or more AI agents. Examples include configured OpenAI-compatible providers, local/desktop coding agents, Claude/Codex/Cursor-style environments, Wails-backed local SPA runtime, MCP-capable runtimes, and future remote team runtimes.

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

- Left side: runtime host list, search, status filters, local/remote grouping.
- Main table: runtime name, health, assigned agents, workload, version, capabilities, logs, restart, stop, and menu actions.
- Detection actions: scan local runtimes, add configured provider, pair remote/team runtime, test selected runtime.
- Each runtime detail shows detected capabilities, available models, auth state, logs, recent runs, and safety warnings.

### Agent Builder

Creating or editing an agent should feel like assembling visible parts:

- Basic profile: icon, name, description, visibility.
- Runtime selector: choose a runtime host first.
- Model selector: choose one of the runtime's compatible models or provider default.
- Soul editor: choose built-in Soul or custom Soul.
- Instruction editor: write the agent's role/task guidance.
- Skill installer: select installed skills, see required capabilities, permissions, and output contracts.
- Context and memory: choose allowed local knowledge, Topics, Metrics, connector scopes, or no-memory mode.
- Run policy: approvals, budgets, schedule/trigger, and logging.
- Compile preview: show assembled prompt layers, capability warnings, and dry-run eligibility before saving.

### Skill Library

Skills should be visible and composable:

- Installed skills, built-in skills, and optional workspace skills.
- Each skill card shows what it does, required runtime capabilities, tools/connectors used, permissions, prompt fragments, and output contract.
- Skills can be attached to one or more agents.
- AI Compile prompt functions should appear as skill-like rows, matching the existing Brain direction.

## Functional Requirements

- SPA must store runtime records separately from provider secrets and agent definitions.
- Runtime detection must be repeatable and must record what source produced each finding.
- Runtime detection must degrade gracefully: unknown or unsupported runtimes can appear as "detected, not configured" instead of failing the Brain page.
- Runtime capability checks must drive UI enablement. For example, an image-understanding skill should require a vision-capable runtime.
- Agent save must validate that required fields, runtime, model, Soul, and selected skills are compatible.
- Agent run records must include runtime id, model id, agent id, skill ids, prompt versions, and provenance.
- A built-in SPA agent must be represented in the same agent registry as custom agents.
- Capture can be modeled as either a trigger into SPA's built-in agent or as specialized capture agents, depending on the configured workflow.
- Workspace agents should be assignable only when visibility and permissions allow it.
- User-customized Souls, skills, prompts, and runtime choices must not be overwritten by Admin default pulls without explicit action.

## V0 Scope

- Runtime registry data model and read-only detection for configured Brain provider plus local SPA runtime.
- Manual "scan runtimes" action and health display.
- Agent registry with the default SPA agent plus custom agent creation.
- Runtime/model selector in Agent Builder.
- Soul, instruction, and skill attachment fields.
- Built-in skills for AI Compile, capture, Topic preparation, Metrics, and report drafting as manifest-backed entries.
- Prompt Compiler preview and run fingerprint.
- TaskManager-backed run history and basic logs.

## Out Of Scope For V0

- Fully remote multi-user runtime scheduling.
- Marketplace distribution of third-party skills.
- Automatic private app scraping for runtime discovery.
- Autonomous installation of external runtimes.
- Fine-grained billing/cost optimization beyond basic metadata display.
- Replacing existing connector setup screens in the first slice.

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

- Detect configured Brain provider and local SPA runtime.
- Show runtime health, model options, capability tags, and logs/test action.
- Store detection runs and errors.

### Phase 2: Agent Builder V0

- Represent the built-in SPA agent in the registry.
- Add custom agent creation with runtime/model/Soul/instruction/skill fields.
- Add compatibility validation and prompt compile preview.

### Phase 3: Skills As Product Surface

- Turn AI Compile prompt functions into built-in skills.
- Add skill manifests for capture, Topic preparation, Metrics, and reports.
- Show skill requirements, permissions, and output contracts in the UI.

### Phase 4: Runtime Operations

- Add runtime restart/stop/log actions where supported.
- Add workload and assigned-agent display.
- Connect run history and diagnostics to TaskManager and Admin device health.

## Risks

- Detection can become brittle if it depends on private app internals. Mitigation: use explicit manifests, configured providers, CLI/API health checks, and user pairing only.
- Agent configuration can become too complex. Mitigation: ship with useful built-in presets, progressive disclosure, and a strong default SPA agent.
- Skills can become hidden prompt blobs again. Mitigation: every skill must expose requirements, permissions, prompt fragments, and output contracts.
- Runtime choice can create inconsistent behavior. Mitigation: capability validation, model defaults, and prompt compile fingerprints.

## Open Questions

- Should `Soul` be versioned independently from agent records or embedded in agent revisions?
- Should workspace-visible agents require Admin Portal identity in V0, or can local workspace visibility be a product placeholder first?
- Which external runtimes should be explicitly detected first after the configured provider and local SPA runtime?
- Should capture agents be separate agent records by default, or should they be trigger configurations on the built-in SPA agent?
