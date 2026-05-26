# Brain Agent Runtime And ActionRun V0 Design

Date: 2026-05-26

## Summary

Brain V0 evolves SPA from a model-provider settings page into a small, inspectable agent workbench. It should help users understand which local agent runtime is doing work, which built-in Agent is responsible, which Skills shape behavior, and what happened after an AI action runs.

The design intentionally stays light. V0 does not build a full custom agent studio, heavy prompt editor, marketplace, or generic operations console. It makes the built-in assistant behavior understandable and gives developers escape hatches through local Skill files and advanced diagnostics.

## Locked Product Decisions

- Runtime defaults are `Codex CLI -> Claude Code CLI -> Model API Provider`.
- `Codex CLI` is recommended when safely detected and explicitly paired.
- `Claude Code CLI` is the explicit alternative local agent runtime.
- `Model API Provider` is fallback/simple-model execution for lighter inline actions or when local agent CLIs are unavailable.
- `Local SPA Core` is internal infrastructure for orchestration, local persistence, ActionRun state, TaskManager jobs, connector execution, and logs. It belongs in diagnostics/system health, not the primary runtime list.
- Brain V0 IA has three core sibling surfaces: `Agents`, `Skills`, and `Runs`.
- Agent V0 shows built-in profiles only: `SPA Default Agent`, `Inbox Compile Agent`, and `Topic Report Editor Agent`.
- Skill is the managed optimization unit. Agent Profiles assemble Skill Sets rather than owning large hidden prompts.
- Skill editing uses local-file actions such as `Open with...` and `Reveal in Finder`. SPA should not build a heavy in-app prompt editor in V0.
- Runs V0 is AI action history and failure recovery, not a generic connector/task job center.

## Information Architecture

### Agents

Agents show the built-in profiles and their lightweight assembly:

- Runtime and fallback runtime.
- Trigger policy.
- Output expectation.
- Attached Skill Set.
- Behavior summary.
- Compatibility warnings.
- Advanced entry points for prompt/Skill inspection.

The default page should read like a product settings card. Prompt compiler internals, Skill prompt fragments, schema details, and local file editing remain advanced entry points.

### Skills

Skills get a first-level Brain surface because they are the long-term unit for continuous improvement.

V0 has two default panes:

- `Skills Library`: official/cloud/local Skills, enabled state, version, source, which Agents use each Skill, and recent health.
- `Skill Detail`: readable capability description, inputs/outputs in human language, permissions, runtime requirements, recent quality, related Runs, common failures, and a lightweight handoff tip.

Editing is an action from Skill Detail:

- `Open with...`
- `Reveal in Finder`
- Restore default or compare local override where applicable.

### Runs

Runs answers four questions:

- What action was triggered?
- Which Agent/Runtime/Skills ran?
- What happened?
- How can the user recover or retry?

It includes AI actions such as Lead Compile, Topic AI Highlight, report generation, rewrite, Skill test, and future agent prompt execution.

Connector sync jobs such as Telegram sync, SeaTalk Later/group sync, Merge Portal pull, and Obsidian sync stay under Capture, Integrations, connector health, Task diagnostics, or future operations views. They appear in Brain Runs only when they trigger actual AI processing.

## Runtime Model

User-facing runtimes should be understandable execution choices, not internal services.

Runtime records should capture:

- `id`, `name`, `kind`, `source`, and pairing/config state.
- Health status and last check time.
- Capabilities such as chat, vision, filesystem, coding, browser, MCP, structured output, streaming, long context, and local-only mode.
- Available model options when applicable.
- Assigned built-in Agents.
- Recent run health.
- Supported operations such as test, open config, restart, stop, or view logs where safe.

Detection must use approved mechanisms only: configured providers, safe local CLI presence/version checks, local API/daemon health checks, manifests, MCP/tool capability registration, Wails/native bridge information, Admin-registered devices, or explicit user pairing. It must not scrape private app internals or bypass third-party product policy.

## Agent Profiles

### SPA Default Agent

General assistant for chat, lightweight thinking, and default product actions.

Default runtime: Codex CLI when paired.

### Inbox Compile Agent

Turns raw Leads from Capture sources into one primary artifact: follow-up, badcase, goodcase, idea, or verification.

Key behavior:

- Preserve source truth and provenance.
- Normalize source/channel semantics.
- Understand modality before routing, especially image/screenshot leads.
- Route and transform into the target artifact's lean structure.
- Materialize one useful artifact when confident.
- Keep technical failures as retryable Leads with diagnostics.

### Topic Report Editor Agent

Turns selected Topic signals, user report focus notes, and synced report templates into editable report drafts.

Key behavior:

- Respect user-selected source signals.
- AI highlight only when explicitly triggered.
- Use report focus notes as first-class input.
- Follow templates where available.
- Keep human editing and explicit approval before push.

## Skill Storage

Skill storage V0 uses folder-based packages:

```txt
skill-id/
  manifest.json
  SKILL.md
  examples/
  tests/
```

`manifest.json` owns stable metadata and contracts:

- id, name, version, source, owner.
- runtime requirements.
- permissions.
- enabled/default state.
- schemas or schema refs.
- compatibility metadata.

`SKILL.md` owns human-readable instructions and behavior.

Factory/cloud updates must not silently overwrite local overrides. If no local override exists, SPA may show update available and support one-click update. If an override exists, SPA must offer compare, keep local, or restore default style actions.

## ActionRun Lifecycle

Every AI action must create an ActionRun-compatible record, even when the work completes inline.

Required fields:

- `id`
- `action_key`
- `target_ref`
- `agent_id`
- `status`
- `execution_mode`
- optional `task_job_id`
- `started_at`
- `completed_at`
- `result_ref`
- `error`

The active UI key is:

```txt
action_key + target_ref
```

Standard statuses:

- `idle`
- `starting`
- `running`
- `succeeded`
- `failed`
- `cancelled`
- `stale`

Buttons must derive disabled state, spinner copy, retry copy, success refresh, and interrupted-run recovery from ActionRun state. New AI features should not create ad hoc button-level loading/error state when ActionRun exists.

TaskManager is used for long-running, cancellable, batch, connector-backed, scheduled, single-flight protected, or CLI-backed work. Short inline actions still create ActionRun records but may complete inside the request.

Retrying a failed run creates a new ActionRun and preserves the previous failed run.

## Runs Detail UX

Run detail should show:

- Action and target.
- Selected Agent.
- Selected Runtime.
- Selected Skills or Skill Set.
- User-facing status and failure explanation.
- Recovery actions such as retry, retry with compatible runtime, open source object, or open created result.
- Compact trace.

Advanced diagnostics are collapsed by default:

- prompt fingerprint.
- skill versions.
- stage JSON.
- stderr/stdout or output artifact refs.
- task job id.
- schema/materialization validation.
- raw error details.

## Quality Signals

Skill quality comes from SPA-observed data:

- ActionRun/AgentRun success and failure.
- schema/materialization validation.
- failure diagnostics.
- human correction feedback.
- golden examples and Skill tests.

It must not rely on model self-evaluation or private runtime internals.

Runtime health and Skill quality are separate. A runtime can be healthy while a Skill performs poorly, and a Skill can be good while a runtime is unavailable.

## Privacy And Safety

- Runtime/Skill/Agent configuration must not upload personal Leads, screenshots, IM messages, local files, or private source text by default.
- CLI runtimes receive compiled run packets for the current action. They are not the durable Skill store.
- SPA records metadata and diagnostics through its wrapper instead of depending on private CLI/runtime internals.
- Admin/default prompt-pack improvement may use sanitized samples only after explicit opt-in and redaction.

## V0 Out Of Scope

- Custom Agent creation.
- Drag-and-drop workflows.
- Free-form multi-agent orchestration.
- Heavy in-app prompt editor.
- Marketplace distribution.
- Generic TaskManager/connector job center inside Brain Runs.
- Automatic private app scraping for runtime discovery.
- Autonomous installation of external runtimes.

## Implementation Slices

1. Define contracts for Runtime, Agent Profile, Skill Manifest, ActionRun, AgentRun, and SkillRunTrace.
2. Add Brain IA for Agents, Skills, and Runs.
3. Migrate existing Brain provider config into `Model API Provider` fallback runtime.
4. Add safe local CLI runtime detection for Codex CLI and Claude Code CLI.
5. Add built-in Agent Profile registry for SPA Default, Inbox Compile, and Topic Report Editor.
6. Add Skill folder/manifest loading for initial built-in Skills.
7. Wrap Lead Compile, Topic AI Highlight, report draft, rewrite, and Skill test with ActionRun.
8. Add Runs page with recent AI action list and detail/retry UX.
9. Move prompt/Skill deep inspection to advanced entry points and local file actions.

## Acceptance Criteria

- The Brain UI no longer implies that model provider settings are the whole Brain product.
- When Codex CLI is detected and paired, it is shown as the recommended Brain runtime.
- Model API Provider remains available as fallback/simple-model execution.
- Local SPA Core does not appear as a primary user-selectable Brain runtime.
- The three built-in Agent Profiles are visible and understandable without editing raw JSON.
- Skill Library and Skill Detail are first-level Brain surfaces.
- Skill editing opens local files/folders rather than a heavy in-app editor.
- AI actions use ActionRun state for button status and retry.
- Runs shows AI action history and failure recovery, not all connector/task jobs.
- Failed image compile can explain missing vision capability and offer a compatible retry path.
