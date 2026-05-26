# SPA Product Requirements

Last updated: 2026-05-26

## Product Summary

SPA, short for Super Personal Assistance, is a local-first, agentic work-intelligence product. It starts from raw leads, runs AI/agent processing pipelines, and turns work signals into reviewed knowledge, decisions, reports, PRD updates, Notes, and follow-up artifacts.

## 2026-05-25 Capture Center Product Direction

Capture is a core SPA product supply layer, not a set of unrelated integration settings. SPA should evolve toward a `Capture Center` that manages source configuration, trigger rules, run history, protocol visibility, and failure diagnostics for work-signal capture.

Confirmed product direction:

- The source order `Agent -> SeaTalk -> Clipboard -> Merge Portal -> Telegram` is roadmap/build order only. It must not be interpreted as runtime priority, scheduling priority, or conflict-resolution priority.
- Capture inputs have two top-level modes:
  - `Push API / Local Tool Delivery`: local tools, agents, clipboard actions, browser extensions, MCP, CLI, HTTP API, Wails bridge, or future relays push normalized events into SPA.
  - `Pull / Scan Inbound Sources`: SPA manually or periodically scans configured inbound sources such as SeaTalk Later, SeaTalk focused groups, Telegram updates, Merge Portal feedback, or future file/Obsidian sources.
- Push inputs should validate, dedupe, persist inbound data, preserve provenance, and route immediately to Inbox, digest, attach-back, or future agent action. They should not be described as polling or sync.
- Pull/scan inputs must run through TaskManager, compile connector config into bounded ReadPlans, preserve cursors/windows/limits, and record duration, counts, warnings, and errors.
- Manual and scheduled pull/scan triggers enqueue the same job type. Scheduled failures should skip/fail the current cycle with diagnostics instead of creating retry storms.
- Runtime arbitration is independent from roadmap order. Manual jobs should run immediately when safe; same-connector reader jobs require single-flight protection; scheduled jobs may skip or defer on conflict.
- Authorized user-origin inputs must not be silently ignored due to weak text, media-only shape, unknown classification, or low perceived value. Connectors should create a provenance-backed Lead, digest item, or attach-back record and let AI Compile plus human review decide usefulness.
- Connector adapters own source-specific permissions, reading, pairing, dedupe, attachment capture, health, ReadPlan, and diagnostics. They must not hard-code final artifact-value decisions.
- `CaptureIngestionService` remains the shared path for normalized events into `InboundMessage`, Lead, digest, attach-back, or future agent action routing.
- Auto AI Compile remains off by default and may later be configurable per source.

Per-source requirements:

- `Agent Capture`: first build target. Codex, Claude, MCP, CLI, local HTTP API, and future skills should support explicit capture into Inbox. Agent-suggested capture must ask first. Whole-session automatic capture is out of scope by default. The UI should expose copyable skill prompts/config, local API token/test capture, status, last capture, failures, and created object links.
- `SeaTalk Later`: user-curated Later items should become Inbox Leads when possible. If text hydration is incomplete, SPA should create a ref-only Lead with warning and provenance rather than dropping the item.
- `SeaTalk Focused Group Tracking`: users configure focused group ids and display names to reduce manual friction. Default trigger is manual sync. Scheduled tracking is optional and off by default. Output should be a Context Digest Run, not raw Inbox flooding. Digest items may be promoted to Leads, artifacts, or Codex prompts after review.
- 2026-05-26 SeaTalk Intentional Inbox Capture refinement: SeaTalk Inbox capture must only admit user-intentional low-volume inputs. V0 accepted paths are user-marked SeaTalk Later items and a SPA-configured self-chat conversation. Future relay/bot channels may be added only if they preserve the same explicit-user-transfer principle.
- SeaTalk Inbox Leads should behave like ordinary Inbox Leads. The list surface shows source `SeaTalk`; internal capture provenance such as Later, self chat, or future relay is retained for detail/diagnostics rather than becoming a front-stage product concept. AI interpretation, classification, and AI Compile reuse the existing Inbox mechanism.
- SeaTalk must not capture ordinary `@me` mentions, replies, unread messages, normal group traffic, or broad group history into Inbox. Those remain SeaTalk product workflows, not SPA lead-generation signals.
- Self-chat text that looks like an instruction, such as "summarize this link" or "add to weekly report material", is out of scope for direct execution in the current version. It should first be saved as a normal Inbox Lead with original text, attachment/source provenance, and any hydration warnings.
- `Clipboard Capture`: confirmed text, link, screenshot/image, and file-reference captures go to Inbox. The target dropdown stores only `requested_target_type` as user intent; it does not bypass Inbox or AI Compile.
- `Merge Portal`: push/pull is collaboration sync, not raw capture. Push sends reviewed local signals/artifacts/reports after explicit approval. Pull feedback should attach back to the source artifact/thread/report when resolvable and create an Inbox Lead only as fallback.
- `Telegram Capture`: Telegram remains a mobile dropbox. Authorized text, photos, files, links, and low-information messages should create Inbox Leads with attachments/provenance instead of being silently ignored.

See `docs/superpowers/specs/2026-05-25-capture-center-design.md` for the confirmed design.

## 2026-05-25 Brain AI Agent Assembly And Runtime Registry

Brain AI should evolve from a single provider/prompt settings page into a visible agent assembly workbench. Users should be able to see available runtimes, choose the runtime/model for an agent, and assemble the agent from Soul, instructions, skills, tools, memory scope, permissions, triggers, and run policy.

See `prd/brain-agent-runtime-planning-2026-05-25.md` for the dedicated planning document.
See `prd/brain-agent-runtime-planning-2026-05-25.md` for the dedicated planning document and `docs/superpowers/specs/2026-05-26-brain-agent-runtime-actionrun-design.md` for the consolidated V0 design.

Product direction:

- Brain AI must expose a `Runtimes` surface that can detect or register available execution environments and show health, capabilities, model options, workload, assigned agents, version, logs, and supported operations such as test/restart/stop when available.
- User-facing Brain runtime defaults should center on agent execution choices such as `Codex CLI` and `Claude Code CLI`, because those match the product promise of local agentic work. The existing OpenAI-compatible provider setting should be presented as a `Model API Provider` or fallback runtime, not as the primary Brain identity.
- Brain V0 default runtime selection order is locked as `Codex CLI -> Claude Code CLI -> Model API Provider`. If Codex CLI is safely detected and paired, it is recommended by default. Claude Code CLI is the explicit alternative for users who prefer that workspace. Model API Provider is fallback/simple-model execution for lighter inline AI actions or when local agent CLIs are unavailable.
- `Local SPA Core` is internal infrastructure for orchestration, ActionRun state, local persistence, logs, and connector/task execution. It should not appear as a primary user-selectable Brain runtime, and the UI should not promote implementation details such as DB ownership unless the user opens diagnostics or developer/system status.
- Runtime detection must rely on approved mechanisms only: configured providers, local app/CLI presence, local API/daemon health checks, manifests, MCP/tool capability registration, Wails/native bridge information, Admin-registered devices, or explicit user pairing. It must not scrape private app internals or bypass third-party product policy.
- Creating or editing an agent must make the assembled parts visible: profile, visibility, runtime, model, Soul, instructions, installed skills, context/memory scope, triggers, approvals, budgets, and logs.
- `Soul` is the stable identity and operating philosophy of an agent. It is separate from one-off task instructions and should be versioned or at least auditable.
- `Skill` is the installable capability unit. Existing SPA capabilities such as AI Compile, clipboard/image capture judgment, `/spa-capture`, Topic preparation, Metrics, report drafting, and connector normalization should be expressible as skills attachable to agents.
- SPA itself is a default built-in agent. Capture flows may be modeled as specialized agents or as triggers into the default SPA agent, but they should use the same Agent/Skill/Runtime abstractions rather than bespoke hidden prompt paths.
- The Brain UI should include a Prompt Compiler or equivalent preview that shows how product guardrails, Soul, user instruction, selected skills, runtime constraints, source context, and output contract are assembled before a run.
- Runtime capability compatibility must drive UI validation. For example, image-understanding skills require a vision-capable runtime; coding/browser/file skills require the corresponding runtime permissions.
- Agent run history must record agent id, runtime id, model id, selected skill ids, prompt pack versions, assembled prompt fingerprint, source context, logs, and TaskManager job status.
- Local-first privacy remains mandatory. Runtime, agent, skill, and prompt-pack configuration must not upload personal Leads, Threads, local files, screenshots, or IM bodies by default.
- Wails + Go remains the active desktop-shell architecture for runtime/lifecycle/native integration. Do not add new runtime detection or shell lifecycle work to the legacy Electron path.

2026-05-25 implementation update:

- Brain Agent Builder V0 now has shared Runtime, Agent, Soul, Skill, Prompt Compile Plan, and Agent Run contracts, with SPA Agent as the default built-in agent.
- The initial runtime registry detects SPA Local Runtime, configured Brain provider runtime, and local desktop agent runtimes for Claude, Codex, and Cursor through safe local presence/config checks.
- The first Brain workbench exposes Runtimes, Agents, Skills, and Prompt Packs tabs. Agent editing now makes runtime, model, Soul, instructions, installed skills, context scope, run policy, and compile preview visible.

- Brain's long-term management model is skill-centric. A Skill is the durable unit for capability configuration, prompt/schema ownership, runtime capability requirements, permissions, examples, tests, versioning, rollout, rollback, correction feedback, and optimization.
- Agent Profiles are assembly recipes, not the primary optimization unit. An Agent combines Soul, runtime/model, permissions, context scope, triggers, and a selected Skill Set for a scenario such as Inbox Compile or Topic Report editing.
- Prompt text boxes are not sufficient as the product model. Prompt editing should be one advanced surface inside Skill management, while normal product evolution should optimize Skill contracts, golden examples, tests, and correction feedback.
- Brain V0 IA should expose `Agents`, `Skills`, and `Runs` as core sibling surfaces. `Skills` must be an independent first-level Brain surface, not hidden inside Agent editing, because skill-level management is the long-term path for continuous optimization.
- `Agents` shows assembled agent profiles and their selected skill sets. `Skills` shows capability contracts, prompt fragments, schemas, examples, tests, runtime requirements, correction feedback, and versions. `Runs` shows execution history, prompt fingerprints, stage traces, failures, and user corrections across agents.
- `Skills` V0 should be planned as two default panes plus a local-file editing action:
  - `Skills Library`: the default view for both lazy/default users and developers. It lists official/cloud/local Skills, enabled state, version, source, which Agents use the Skill, and recent health. Primary actions are enable/disable, update, restore default, open detail, and filter by source/status/capability.
  - `Skill Detail`: a readable capability explanation page. It shows what the Skill does, when it runs, input/output shape in human language, permissions, runtime requirements, recent quality/health, related Runs, common failures, and the lightweight handoff tip.
  - `Edit Skill`: a local-file editing action launched from Skill Detail, not a persistent third rail or built-in prompt editor. SPA should provide `Open with...` / `Reveal in Finder` style actions so users can edit the Skill file or folder in their chosen editor. SPA remains responsible for validation, version display, local override detection, and restore-default behavior after edits.
- Skill management must support two user modes. Lazy/default users should be able to use cloud-provided or factory default Skills safely with minimal configuration. Developer users should be able to inspect Skill content, open the local Skill file/folder in their chosen editor, fork or override local versions, and use lightweight adjacent tips to hand context to Codex/Claude/another agent for debugging.
- Skill handoff should not become a dedicated workflow in V0. It is a small helper/tips area near developer diagnostics that suggests what context to copy or mention to an external coding/AI agent, rather than a separate run flow, queue, or integration feature.
- Cloud-provided Skills should be shareable and updatable as default capability packs, but local customizations must remain explicit, inspectable, and protected from silent overwrite.
- Skill storage V0 should use a folder-based layout rather than a single frontmatter-only Markdown file. Each Skill should have a stable machine-readable `manifest.json`, a human-editable `SKILL.md`, and optional `examples/` and `tests/` folders. The manifest owns id, name, version, source, runtime requirements, permissions, enabled/default state, schemas or schema refs, and compatibility metadata; `SKILL.md` owns the human-readable behavior/instruction content.
- Cloud/factory Skill updates should never silently overwrite local overrides. If no local override exists, SPA may show `Update available` and support one-click update, with future auto-update allowed as a user setting. If a local override exists, SPA must offer compare/keep local/restore default style actions instead of applying the cloud version automatically.
- SPA is the source of truth for Skill storage and versioning. External runtimes such as local Codex/Claude/Gemini CLIs execute compiled Skill packets for a run; they must not be treated as the durable Skill store or the authority for Skill versions.
- CLI/local runtime execution should be wrapped by SPA. The wrapper records selected Agent, selected Skill ids/versions/sources, prompt fingerprint, runtime id, command/adapter, exit code, duration, stdout/stderr or output artifact references, schema validation result, warnings, and errors.
- Skill quality metrics must come from SPA-observed execution data, schema/materialization validation, failure diagnostics, and human correction feedback. They must not rely on model self-evaluation or private runtime internals. Runtime health and Skill quality are separate: a runtime can be healthy while a Skill performs poorly on that runtime, and vice versa.
- SPA itself is a default built-in agent. Capture flows may be modeled as specialized agents or as triggers into the default SPA agent, but they should use the same Agent/Skill/Runtime abstractions rather than bespoke hidden prompt paths.
- Brain V0 has two equally important flagship agent scenarios: `Inbox Compile Agent` and `Topic Report Editor Agent`. They must share the same Agent Assembly, Prompt Compiler, runtime compatibility validation, run trace, and correction-memory foundations instead of becoming two separate prompt-management implementations.
- `Inbox Compile Agent` is responsible for turning raw Leads from Capture sources into follow-up, badcase, goodcase, idea, or verification artifacts. It must combine source/channel normalization, modality understanding, user target hints, target-schema transformation, materialization policy, and correction feedback.
- `Topic Report Editor Agent` is responsible for turning selected Topic signals plus user report focus notes plus synced report templates into an editable draft. It must preserve user-selected sources, support AI highlight/ranking only when explicitly triggered, respect submit-time checks, and keep human editing in control before any external push.
- 2026-05-26 Vision Provider decision: image/screenshot understanding must be handled by an independent Vision API Provider rather than assuming the active text Brain provider can read images. The default launch provider should be SiliconFlow using Qwen vision models, with `Qwen/Qwen3.6-35B-A3B` as the default model and `Qwen/Qwen3-VL-8B-Instruct` plus `Qwen/Qwen3-VL-32B-Instruct` as optional candidates.
- Vision Provider configuration must be separate from the main `Model API Provider`. Saving or testing SiliconFlow vision settings must not disable or replace the active text provider such as DeepSeek, Claude Code, Codex, OpenAI, GLM, or a custom endpoint.
- Image Lead compile should run as a two-stage flow: Vision Provider produces a structured visual/OCR packet first, then the active text Brain provider consumes that packet for routing, artifact writing, and final materialization. Text-only Leads should not call the Vision Provider.
- If an image Lead has no configured Vision Provider, missing local image asset, vision timeout, invalid vision JSON, or provider error, the Lead should remain retryable with compact trace diagnostics such as `missing_vision_provider` instead of compiling capture placeholder text as if it described the image.
- Agents V0 should not expose arbitrary custom Agent creation or a complex Agent Studio. It should show built-in Agent Profiles and allow only lightweight configuration where needed: runtime/model selection, selected Skill Set visibility, permissions/context scope, triggers, recent runs, and common failures.
- Agent Profile V0 should default to a readable, lightweight settings/explanation card rather than an always-expanded prompt compiler workbench. High-end users may open advanced details such as compiled prompt preview, skill versions, prompt fragments, and related Skill files, but those details should be secondary entry points.
- Detailed prompt and Skill editing should happen through local-file actions such as `Open with...` and `Reveal in Finder`, preferably from Skill Detail or an advanced Agent diagnostics area. SPA should not build a large in-app prompt editor for V0.
- Built-in V0 Agent Profiles should include at least `SPA Default Agent`, `Inbox Compile Agent`, and `Topic Report Editor Agent`. Users can inspect how these Agents are assembled from Skills, but free-form agent orchestration, drag-and-drop workflows, and custom agent creation are out of V0 scope.
- The Brain UI should include a Prompt Compiler or equivalent preview that shows how product guardrails, Soul, user instruction, selected skills, runtime constraints, source context, and output contract are assembled before a run.
- Runtime capability compatibility must drive UI validation. For example, image-understanding skills require a vision-capable runtime; coding/browser/file skills require the corresponding runtime permissions.
- Agent run history must record agent id, runtime id, model id, selected skill ids, prompt pack versions, assembled prompt fingerprint, source context, logs, and TaskManager job status.
- All user-triggered AI actions must follow a unified `ActionRun` lifecycle so UI state does not fracture across ad hoc button-level loading/error flags. Examples include Lead AI Compile, Topic AI highlight, report draft generation, rewrite, Skill test, future connector digest, and local CLI runtime tasks.
- `ActionRun` is the UI interaction contract for an AI action. It should include `id`, `action_key`, `target_ref`, `agent_id`, `status`, `execution_mode` (`inline` or `task`), optional `task_job_id`, timestamps, result reference, and error. Button state derives from the active ActionRun for `action_key + target_ref`.
- Every AI action creates an observable run record. Short inline actions may complete inside the request, but they still create/update the same run lifecycle. Longer, cancellable, batch, connector, or CLI-based actions should additionally use TaskManager and link `task_job_id`.
- UI components must not implement one-off AI loading state when an ActionRun state is available. The standard states are `idle`, `starting`, `running`, `succeeded`, `failed`, `cancelled`, and `stale`. UI should use those states consistently for disabled buttons, spinner copy, retry actions, success refresh, and interrupted-run recovery.
- Future AI task development must start by defining `action_key`, `target_ref`, selected Agent/Profile, execution mode, run status updates, result refresh behavior, and failure/retry copy. This is an engineering guardrail to avoid broken-window UI behavior as new AI features are added.
- Brain `Runs` V0 is an AI action observability surface, not a generic TaskManager or connector job center. It should cover user-triggered and system-triggered AI actions such as Lead Compile, Topic AI Highlight, report generation, rewrite, Skill test, and future agent prompt execution.
- Connector sync jobs such as Telegram sync, SeaTalk Later/group sync, Obsidian sync, and Merge Portal pull remain surfaced through Capture, Integrations, connector health, Task diagnostics, or future operations views. They may link to ActionRun only when they trigger actual AI processing.
- Runs V0 should show recent AI runs with filters for Agent, Skill, Runtime, Status, Time, and Trigger. Run detail should show ActionRun status, AgentRun metadata, selected Skills, prompt fingerprint, input summary, stage/skill traces, output refs, warnings/errors, and user corrections.
- Runs V0 is locked as an AI action history and failure recovery surface. It should answer: what did the user/system trigger, which Agent/Runtime/Skills ran, what happened, and how can the user retry or recover. Successful runs can remain visible with filters, but the primary product value is running state, failure explanation, retry, trace, and quality feedback.
- Runs V0 should keep advanced diagnostics collapsed by default. User-facing detail should explain the action, target, agent, runtime, failure/recovery path, and compact trace; prompt fingerprints, skill versions, stage JSON, stderr, task job ids, and raw validation errors belong behind an advanced diagnostics expander.
- Retrying a failed run must create a new ActionRun rather than overwriting the previous run record. Inline and TaskManager-backed runs should appear consistently in the Runs UI.
- 2026-05-26 E2E dogfood update: when a configured model provider returns invalid JSON, times out, or otherwise fails during AI Compile, the Lead should remain retryable and the visible Trace summary should name the provider/model/stage/reason in user-readable form. Acceptance testing should support a deterministic mock runtime or seeded compile result so Lead -> artifact materialization can be verified without depending on live model behavior.
- Local-first privacy remains mandatory. Runtime, agent, skill, and prompt-pack configuration must not upload personal Leads, Threads, local files, screenshots, or IM bodies by default.
- AI Compile correction events should be captured as local prompt-quality data. Convert, recompile, direct artifact edits, wrong-classification marks, dismissed warnings, and user correction notes should link to the compile run, stage, skill/prompt version, original decision, corrected decision, field deltas, and reason. These records are product feedback for improving source normalization, modality understanding, routing, schema transformation, and materialization accuracy.
- Correction UI should stay close to the user's review context: artifact detail pages expose `Convert to...` and `Recompile as...`; expanded Compile Trace exposes `Mark wrong`; normal field editing automatically records `Edit fields` feedback events; Admin/Debug surfaces show aggregate quality and prompt/skill diagnostics rather than interrupting normal artifact review.
- Admin Prompt/Skill operations may aggregate sanitized compile feedback only after explicit opt-in and redaction. The intended use is experience-quality analysis, golden example curation, default prompt-pack tuning, skill regression tests, and prompt release validation. Admin must not collect raw personal Leads, screenshots, IM messages, private chat transcripts, or local files by default.
- Wails + Go remains the active desktop-shell architecture for runtime/lifecycle/native integration. Do not add new runtime detection or shell lifecycle work to the legacy Electron path.

## 2026-05-25 Desktop Companion Pet

SPA should support an optional desktop companion pet that can live near the bottom-right of the desktop and surface lightweight suggestions. This is part of the always-on assistant identity: SPA should not require the user to keep opening the main app to notice useful follow-up, compile, report, or review opportunities.

Product requirements:

- The Pet feature is optional and off by default. Users enable it from Settings.
- Settings must let the user choose a pet persona/skin, turn desktop display on/off, refresh the pet state, and hide/summon the pet.
- V0 should provide two built-in pet icon/persona choices with identical function:
  - `Assistant Boy`: a warm, focused male assistant icon.
  - `Assistant Girl`: a warm, focused female assistant icon.
- The two Pet personas are visual choices only. They must not imply different capabilities, intelligence, permissions, behavior rules, or product flows.
- Pet icon style should use the V0 `Pixel desktop companion` direction: small, memorable, readable at bottom-right desktop size, and closer to a local desktop pet than a business avatar or generic product icon.
- The Pet should appear as a small desktop companion, visually separate from the main SPA workspace. It should not consume the main content layout or act like another artifact tab.
- The Pet can surface suggestions from the existing Proactive Suggestion / AI Compile / TaskManager signal sources rather than creating a separate intelligence pipeline.
- Suggestions shown by the Pet must be brief, source-backed, and actionable. Examples include "this Lead looks ready for AI Compile", "this Topic has enough material for report draft", "this thread needs human review", or "feedback arrived from Merge Portal".
- V0 Pet interaction is a lightweight popup/bubble only. It does not need full chat, long-form cards, or an independent workbench.
- Primary V0 user case: after external capture succeeds, the Pet shows a confirmation bubble. Examples:
  - Codex sends a point to SPA Inbox and SPA confirms "Saved to Inbox".
  - Claude Code sends a note to SPA Inbox and SPA confirms source plus destination.
  - SeaTalk or another connector forwards content to SPA Inbox and SPA confirms accepted/created Lead.
- Confirmation bubbles should show enough context to build trust: source app/channel, destination such as Inbox, created object type/id when available, and one click to open the created item.
- Successful capture confirmation bubbles auto-dismiss by default after a short interval, so the Pet confirms that SPA accepted the input without creating extra user work.
- Secondary V0 user case: future-function reminders. The Pet may show reminders for upcoming or newly available capabilities such as "AI Compile is ready", "feedback pull is available", "Topic report draft can be generated", or "integration setup needs attention".
- Future-function reminder bubbles must be very low frequency in V0: show at startup or at most once per day. They must be dismissible and should support at least `Open`, `Dismiss`, and later `Snooze`.
- The Pet must not execute external actions automatically. It can open the relevant SPA surface, copy a prompt, start a local-only compile after explicit user action, or dismiss/snooze the suggestion.
- The Pet must respect local-first privacy. It should not send desktop context, screen content, or private data to cloud services by merely being visible.
- The Pet should be quiet by default: no frequent intrusive popups, no blocking overlays, and no automatic reappearance after the user hides it unless the user has enabled that behavior.

Architecture requirements:

- On Wails v2, the implementation must not fake a desktop pet by placing a large renderer overlay inside the main SPA window. The desired user experience is a shell/native companion surface.
- Because Wails v2 is primarily single-window, the implementation should be treated as a shell capability: either a supported native companion window/panel, a thin companion helper process, or a future Wails/multi-window upgrade path.
- Main SPA renderer code may own pet settings and suggestion rendering components, but shell lifecycle, window position, always-on-top behavior, and show/hide state belong under the Wails shell boundary.
- The Pet must share product settings and suggestion contracts with the main app. It must not maintain a parallel database or duplicate suggestion generation logic.
- Diagnostic logs should record pet enable/disable, show/hide, suggestion surfaced, suggestion opened, and pet errors without logging private suggestion bodies by default.

## 2026-05-19 Topic-Based Product Direction

Current planning should treat SPA and Merge Portal as one distributed knowledge-production system:

```txt
Human member <-> personal SPA
  capture fragments / compile knowledge / prepare reports
      -> reviewed signals and report drafts
          -> Merge Portal topic aggregation
              -> PIC review / feedback / upward merge
                  -> pulled feedback and next-step compilation back in SPA
```

Direction updates from the latest product framing:

- SPA means `Super Personal Assistance`, emphasizing a stronger always-on personal AI/agent assistant rather than a generic local memory utility.
- The primary work model is now topic-based. A Topic can be a durable direction such as metric optimization or a concrete uncertain problem; it is similar to a Project but more research-like and fluid.
- The product should assume more employees work like researchers: ideas, badcase analysis, solution thinking, and unresolved knowledge gaps are first-class work signals rather than side notes.
- Reporting should be generalized beyond "weekly report". The product must support report cadences such as ad hoc, every 3 days, weekly, biweekly, or monthly. V0 may still ship the first artifact as weekly synthesis, but product language and workflows should be designed around `report`.
- SPA is the distributed personal side: capture fragments with very low friction, compile them with AI, prepare the last mile for human review, and keep local ownership.
- Merge Portal is the centralized topic side: aggregate signals and reports across members, topics, and subtopics; assist PIC merge work with AI; reduce communication cost; and preserve who commented, who merged upward, and how knowledge moved.
- The system should explicitly support `topic` and `subtopic` roll-up. L1 and L2 topics use the same core model; the only meaningful difference is that an upper topic may receive pushes both from members and from child topics.
- Feedback is part of SPA's canonical thread model. Portal comments, upward-merge actions, and later upper-level comments should all be pullable back into local SPA inbox/thread context with author identity and provenance.

The product should feel like an always-present desktop companion rather than a standalone web page. It has a macOS Dock app, menu bar entry, quick capture entry point, local HTTP API, CLI, MCP server, and external integrations so the user, IM channels, skills, and coding agents can write into or talk through the same memory base.

## 2026-05-23 Capture Integration Architecture

SPA's expanding capture surface must be kept decoupled from the main product shell. Telegram, SeaTalk, clipboard, browser, Codex/Claude agent routes, webhooks, future mobile IMs, feedback pull, report generation, and scheduled AI work should not each hard-code their own product routing, loop, config UI, and persistence shape.

See `prd/capture-integration-architecture-2026-05-23.md` for the detailed architecture proposal.

Required architecture direction:

- Introduce a stable `Capture Protocol` for external/local sources to emit normalized `CaptureEvent`, `ContextDigestRun`, `DigestItem`, `CaptureSourceRef`, and route metadata. Main product logic should depend on this protocol instead of provider-specific payloads.
- Introduce a `CaptureIngestionService` that owns dedupe, `InboundMessage` creation/reuse, route-to-Lead behavior, provenance preservation, and optional auto AI Compile. Connector workers and HTTP endpoints should call this service instead of directly stitching together DB + Lead + AI logic.
- Introduce a `ConnectorRegistry` so connectors expose config/status/actions through a common interface. Provider-specific adapters can remain separate modules, but `server.ts` and renderer Integrations should not need bespoke hard-coded flows for every new connector forever.
- 2026-05-23 connector expansion decision: each external platform or local tool must have a provider-specific Connector adapter registered with `ConnectorRegistry`. Connectors share a stable interface for config schema, auth or pairing, supported transports, permissions, health/status, actions, task definitions, capture normalization, command/chat modes, and optional push/pull contracts. New platforms such as Telegram, SeaTalk, WeCom, DingTalk, Feishu/Lark, QQ Bot, WeChat Official Account, Obsidian, Merge Portal, Admin Portal, Codex, and Claude Code should not add bespoke server or renderer flows outside the connector boundary.
- Personal-account scraping, private client hooking, or policy-bypassing automation is not a valid connector mode. Platforms such as QQ and WeChat should be integrated only through official bot, official account, enterprise, open-platform, approved local relay, export/import, or explicit user-approved paste/share handoff modes.
- Introduce a general `TaskManager` for manual runs, scheduled runs, retries, cancellation, backoff, progress, resource budgets, health alerts, and persistent job history. Telegram polling, SeaTalk Later sync, SeaTalk Group Tracking, feedback pull, report generation, and background AI Compile are all task/job variants.
- Manual and scheduled triggers are task-management concerns. They must enqueue the same job type and execution path; a scheduled task must not use broader reads or a different connector implementation than a manual task.
- Scheduled capture jobs should be trigger-style and bounded. A failed scheduled run should complete the current cycle as a failed task with retained error/result diagnostics and no automatic retry storm; the next scheduled cycle can try again. Repeated failures should be visible through task history and diagnostics, and future AI debug/suggestion jobs can analyze those records instead of connector loops trying to self-heal indefinitely.
- TaskManager startup should recover interrupted jobs. If the app restarts while a task is `running`, the next core startup should mark that stale job as failed/interrupted rather than leaving it apparently running forever.
- Capture/read connectors that touch local high-volume data must implement a `ReadPlan` step. Configuration such as Later, tracked group id, cursor, time window, pinned messages, mentions, search query, limits, and requested columns must be compiled into a bounded source/table/index-specific query before reading data.
- Capture connectors must not silently drop authorized user-origin inputs because of content-shape assumptions such as "no text", "unsupported media", or "not classifiable yet". Once a source is explicitly paired/authorized and the event is a normal user input, SPA should create an Inbox Lead with the best available text, attachment metadata, or generic provenance fallback; AI Compile and human review decide usefulness later.
- Main product modules should consume Leads, DigestItems, and Artifacts. They should not import SeaTalk/Telegram/browser-specific readers.
- Connector adapters must report actual bytes/messages/duration and health status back to TaskManager so performance problems are visible and actionable.
- 2026-05-23 implementation slice: `CaptureIngestionService` and `TaskManager` now exist in the TypeScript backend, `task_jobs` persist job state/history, Office IM intake uses the shared capture path, and SeaTalk Later manual plus scheduled runs use the same `seatalk.later.sync` task type. The next slice should generalize connector registration and add task/resource-budget UI.
- This architecture must remain compatible with a future Wails + Go backend. React UI should depend on stable JSON-compatible capture/task/connector contracts, not on TypeScript-only backend internals. Do not migrate to Wails before extracting `CaptureIngestionService`, `TaskManager`, and connector/read-plan boundaries; otherwise the migration would simply port current coupling into Go.

## 2026-05-23 Obsidian Integration V0

SPA should integrate with large local knowledge tools such as Obsidian through a bounded integration layer. V0 is not an Obsidian plugin and does not make SPA a Markdown editor clone. Obsidian is a source channel and provenance surface; SPA remains the AI Compile and Topic flow layer.

Requirements:

- The user can configure Obsidian under Agent > Integrations > Obsidian.
- V0 configuration includes a local Vault path, enable/disable state, poll interval, and an explicit `Import Existing Notes` backfill switch.
- SPA scans local `.md` files only. It must skip hidden folders such as `.obsidian` and must not write back to the Vault in V0.
- The first sync with `Import Existing Notes` off seeds a cursor and does not import historical notes. This prevents accidental Inbox flooding.
- When `Import Existing Notes` is on, SPA may backfill existing markdown notes in bounded batches.
- Subsequent syncs import changed markdown files into Inbox as Leads through `CaptureIngestionService`, preserving the Obsidian note path, local file reference, content hash, modified time, and connector version in provenance metadata.
- Obsidian-created Leads use the same Lead -> AI Compile -> artifact flow as manual/API/IM Leads. They must not create Topics automatically.
- The integration surface shows status: vault found/missing, running/stopped, notes scanned, Leads created, skipped count, last sync, duration, last warning, and last error.
- Manual sync and scheduled polling must use the same sync implementation.

## 2026-05-23 Admin Portal And Cloud Control Plane

SPA also needs a separate Admin Portal product module for product operations and maintenance. This must live outside the local SPA desktop app and outside Merge Portal. The initial development directory is `Admin-Portal/`.

Admin Portal owns:

- Device/software installation registry.
- Heartbeat ingestion and DAU-style metrics.
- Cloud defaults for Brain prompts, AI Compile prompt packs, product config, and feature flags.
- Google-login protected admin web UI.
- Remote maintenance command queue for selected devices.
- Sanitized debug bundle collection for maintenance.
- Team connector relay services, starting with QQ Bot Relay for shared organization-owned bot capture.
- Admin audit logs.

SPA desktop remains local-first. Admin Portal must not become a cloud mirror of personal knowledge. V0 must not collect raw Leads, Threads, local files, screenshots, IM bodies, or user-authored private content by default.

Device identity requirements:

- On first launch, SPA creates a stable local `device_id` and `installation_id`.
- `device_id` must not expose hardware serial number directly. It should be app-generated or derived through a privacy-safe hash.
- `installation_id` can reset when the user intentionally resets SPA identity.
- `software_id` identifies the SPA product/build lineage, allowing future product variants.
- Heartbeat payloads include app version, build channel, platform, OS version, architecture, capability list, run id, and health summary.

Heartbeat and metrics requirements:

- SPA sends a heartbeat after startup and periodically while active when Admin is configured.
- Admin records last seen time, active day, app version, build channel, platform, and health summary.
- DAU is computed from distinct active devices/installations by day.
- Admin dashboard should show active devices today, 7-day activity trend, app version distribution, and recent error summaries.

Cloud defaults requirements:

- Admin stores versioned default prompt packs and product config.
- SPA users may keep local custom prompt/config overrides.
- Pulling Admin defaults must not silently overwrite user custom prompts. It should power an explicit "restore factory defaults" or "pull latest defaults" action.
- Prompt/config versions should be traceable by channel such as `dev`, `beta`, and `stable`.

Remote command requirements:

- Admin can enqueue commands for a specific `device_id` / `installation_id`.
- SPA polls for commands only when Admin is configured and the device is authenticated.
- V0 command types are `collect_debug_bundle`, `refresh_cloud_defaults`, and `report_status`.
- `collect_debug_bundle` uses the local diagnostics harness and uploads sanitized logs through an Admin-provided signed upload URL.
- Commands have lifecycle states: `queued`, `claimed`, `running`, `succeeded`, `failed`, `expired`, and `canceled`.
- Every admin command must record requester, target, timestamps, expiry, result summary, and error.

QQ Relay requirements:

- Admin Portal can create member route bindings with route key, member id, optional device id, and pull secret.
- QQ Bot Relay ingests official QQ Bot events server-side, uses `/start <route_key>` or `/pair <route_key>` to bind a QQ conversation to a member route, and queues later events for that route.
- Member SPA polls the relay outbound with route key plus pull secret, ingests events locally into `InboundMessage -> Lead`, and acknowledges delivered relay events.
- Relay storage is an operational delivery queue and binding map, not a long-term personal knowledge archive.

Authentication and security requirements:

- Admin human access uses Google login.
- Admin supports roles: `owner`, `maintainer`, and `viewer`.
- SPA device authentication is separate from Google login and should use revocable installation/device credentials.
- Admin actions and device commands must write audit logs.

See `Admin-Portal/docs/prd.md`, `Admin-Portal/docs/architecture.md`, and `Admin-Portal/docs/api-contract.md` for the first development contract.

## 2026-05-24 Metrics Management Product Module

Metrics Management is a standalone first-class product module. It should be designed and implemented independently from Topic and Merge Portal so the organization can operate a metric-driven mode before the Topic workflow is fully rolled out.

See `prd/metrics-management.md` for the dedicated PRD.

Product architecture direction:

- Metrics, Topic, and Organization/Permission Management are peer modules. They should be independent but integrated through shared Product line, Domain, admin/PIC identity, permissions, and API contracts.
- Metrics must not be treated as only an optional Topic setting. Topic and Merge Portal may reference Metrics later, but Metrics owns metric definitions, values, metric sets, update history, permissions, APIs, and key-based authentication.
- Metrics code should be isolated in its own product/module boundary. New Metric data models, APIs, UI, tests, and auth logic should not be implemented inside Topic setup, Merge Portal topic-model files, or SPA artifact/report code except through shared organization/permission contracts.
- Merge Portal's Product line, super admin, Domain, admin, and PIC concepts should become shared organization primitives for Metrics and future Topic management instead of being duplicated per module.
- Metrics should expose stable APIs so Codex, Merge Portal, future skills, and agents can read or update metrics after authentication and permission checks.

Core Metrics concepts:

- `Metric`: a first-class business measure with name, natural-language口径, optional SQL口径, value type, current value, related Domains, read ACL, write ACL, and status.
- Metric values must support pure numbers, percentages, strings, compact human-readable values such as `120K` or `3.5 million`, and currency-like descriptions. Store display value and raw comparable value when available instead of forcing every metric into one numeric shape.
- `MetricUpdate`: an auditable action record showing who updated a metric, when, what changed, why, through which source, and, for API/agent writes, which key fingerprint was used.
- `MetricSet`: a managed collection that organizes Metrics into L1/L2/L3 hierarchy. A Product line super admin can create a Metric Set and assign one or more Metric Set admins.
- `MetricSetItem`: the placement of a Metric inside a Metric Set with level, parent, sort order, and optional relationship note. The system must reject cycles, skipped levels, and hierarchy deeper than L3.

Product experience requirements:

- Metrics Management should appear as a first-class module with surfaces such as Metric Sets, Metrics registry, Access Keys, and shared Admin/Organization setup.
- 2026-05-24 Merge Portal entry correction: Product line workspaces must expose Metrics Management as a visible first-level header entry alongside Desk, Reports, and Docs. The entry should route to `/<product-line>/metrics`, not live inside Topic setup or Docs, and should make clear that Metrics is an independent module with Metric Sets, Metrics registry, Access Keys, permissions, and audit updates.
- 2026-05-24 product-experience correction: the Metrics entry must open an operational workbench, not a documentation-style landing page. The first screen should prioritize the active Metric Set table, hierarchy rows, metric definition fields, search, add-row, save state, and adjacent registry/access-key operations. Explanatory copy should be secondary and compact.
- 2026-05-25 superseding Metric Set editor UI: Metric Set editing should use a directory/file-tree style interaction rather than a flat table. L1 and L2 should behave like collapsible folder nodes, L3/Metric definitions should appear as editable child rows/cards, and admins should be able to expand/collapse hierarchy just like browsing a structured file tree.
- 2026-05-24 Metric Set definition correction: Metric Sets belong to metric definition and hierarchy management, so the Metric Set table must not include a "current value" column or inline metric-value editing. Current values belong to Metric detail/value update surfaces and their MetricUpdate audit flow.
- 2026-05-25 Metric meta display correction: once Metric Set hierarchy is visible through the tree/folder interaction, the expanded Metric meta card should not repeat business direction, L1, L2, or L3 fields. That card should focus only on the Metric object's own base metadata: metric name, key, value type, Domain, read-only ACL, read/write ACL, natural-language definition, SQL definition, save, delete, and updated timestamp. Hierarchy placement remains Metric Set context, not Metric meta.
- 2026-05-25 superseding Metrics Admin workbench design: Metrics should default to a Metric Set Admin workflow console. The visible Metric Set hierarchy should expose only L1/L2/L3, not a separate Business Direction layer. Metric Meta editing must only edit Metric-owned fields: name, key, value type, associated Domains, read-only people, read-write people, natural-language definition, and SQL definition. Current values stay in Metric View. Access Key creation/management stays in an independent Access Keys tab and must not be embedded in Metric Meta editing. A right-side Save Requirements panel may show concrete save blockers such as missing name, missing associated Domain, missing read-write person, invalid hierarchy, and audit coverage.
- 2026-05-26 A2 Metrics Admin workbench superseding UI: Metrics should use a `Tree + Metric Meta Drawer` layout. The left zone selects Metric Sets and creates new sets through a name/owner/admin dialog. The center zone manages only the L1/L2/L3 hierarchy and shows concise scan columns for Domain summary, permission summary, and status. The right Metric Meta Drawer owns name, key, value type, Domain selection, read-only people, read-write people, natural-language definition, SQL, validation blockers, save, and delete. The old separate right-side Save Requirements panel should be folded into the drawer near Save, and the center tree must not become a full spreadsheet.
- 2026-05-26 Personal Metric Focus direction: after the Metrics source-of-truth/admin layer is stable, the user-facing read layer should focus on metrics returned for the current access-key principal. `Metric View` should evolve toward a `My Metrics` experience that defaults to the permission-aware `metrics_list?accesskey=...` response, while still preserving the canonical Metrics source-of-truth boundary.
- 2026-05-26 superseding Metric UX scope: the current `spa-metric-ux-0526` direction is `My Metrics` only. Metric Q&A, chat-style metric answering, report wording generation, anomaly explanation, broad BI question answering, follow/unfollow, local favorite lists, value updates, Metric Meta edits, access-key writes, and other write operations are not active requirements for this branch/current V0 scope.
- 2026-05-26 Merge Portal My Metrics API direction: My Metrics should be backed by a Merge Portal read API shaped as `metrics_list?accesskey=...`. Merge Portal OAuth login state establishes the human session, the configured SSH-like device/user access key resolves to an email principal, and Metric Meta owner/read ACL/write ACL decides which metrics are returned. The `accesskey` parameter should identify a configured key/fingerprint/public-key credential reference; private SSH key material must not be placed in URLs.
- 2026-05-26 SSH-key metric data-channel direction: the real product difficulty is building a reusable SSH-key authenticated metric data communication foundation because metric data is permissioned. `metrics_list` is only the first read operation. The same channel should later support metric writes by resolving key identity, checking key scope, enforcing Metric Meta write permission, requiring source/reason context, and writing MetricUpdate audit records. The current My Metrics UI remains read-only.
- 2026-05-26 SSH implementation correction: `metrics_list?accesskey=...` must not treat the access key or fingerprint as a bearer token. It should follow the SSH public-key authentication pattern used by Git over SSH: the caller references a configured public key, signs a canonical request/challenge with the matching private key, and Merge Portal verifies the signature using the registered public key before resolving the email principal. The API must reject missing signatures, bad signatures, stale timestamps, replayed nonces, revoked keys, and keys without `metric:read`.
- 2026-05-26 Merge Portal API boundary correction: the `metrics_list` API belongs on the Merge Portal side. Merge Portal must use the verified public key to identify the configured email, then query/filter Metric Meta by owner/read ACL/write ACL and return only matching metrics. The response must preserve Metric Set L1/L2/L3 composition for display rather than returning only a flat list.
- Personal metric focus must not turn Metrics into a generic BI dashboard. V0 should use the trusted metric model, current values, definitions, freshness/as-of time, update reasons, owner/write ACL summary, Domain context, and the API-returned metric list to help the user view the metrics available to that access-key principal.
- 2026-05-25 Metric definition data correction: business direction must remain Metric Set placement context (`rollup_note` / source column context), not part of `Metric.definition_text`. New imports, seed data, and UI display should not prefix metric口径 with `Business direction: ...`.
- 2026-05-24 Metric Set creation update: creating a Metric Set must open a focused dialog where the user sets Metric Set name, admin email, and owner before the empty set is added to the sidebar and selected.
- 2026-05-24 same-page definition update: Metric Set and Metric definition must be maintained in the same table page. Adding a metric row is the act of defining a Metric, not a separate detached registry workflow. Each row must expose save and delete icons; row save must validate metric name, hierarchy shape, read/write ACL, and configured Domain.
- 2026-05-24 persistence closure: Merge Portal Metrics UI actions must persist through the Metrics API before showing success. Row save, row delete, Metric Set create/delete, Metric View value update, Access Key create/revoke, hierarchy save, and Audit Log reads must not remain local-only demo state.
- 2026-05-24 value-view separation update: current values belong to a separate `Metric View` / `指标查看` page. It must filter readable metrics by current user permission and allow direct value editing only when the user has read/write permission.
- The Metric Set tree editor should support adding metrics, linking existing metrics, editing row/card fields, moving/reparenting rows, bulk edits where practical, inline validation, visible unsaved-change state, and explicit save.
- Metric detail should show definition, SQL口径, current value, value type, related Domains, permissions, Metric Sets where it appears, update history, and API access examples when useful.

Permission and authentication requirements:

- Product line super admins can create Metric Sets and assign Metric Set admins.
- Metric Set admins can manage Metric Set hierarchy and default permissions.
- Metric-level read and write permissions are separate and are assigned by email in V0. Groups/roles may be added later.
- 2026-05-24 ACL semantics update: Metric row permissions must be split into read-only and read/write lists. Read-only means can view but cannot update. Read/write means can view and update. Empty read-only ACL means product-line public-readable, but read/write ACL must contain at least one email.
- 2026-05-24 Domain validation update: every Metric must specify at least one Domain from the shared Merge Portal / Organization Domain registry. Multiple Domains are stored as JSON. Free-text Domain entry must be rejected.
- Every definition, value, permission, hierarchy, status, or metadata write must create a MetricUpdate.
- 2026-05-24 Audit Log update: saving or deleting a Metric, deleting a Metric Set, and updating current values must create audit records. Audit records store before/after payloads, but user-facing Audit Log must not display before/after values by default.
- Metrics should support SSH-key-like access keys associated with employee email, similar to common personal access key workflows. The protected resource is metrics rather than code.
- The server stores public key/fingerprint metadata and never stores private keys.
- Keys have scopes such as `metric:read`, `metric:write`, `metric_set:read`, `metric_set:write`, and later `org:read`.
- API requests authenticated by key resolve to an email principal, then pass through normal metric permission checks. Key scope alone is not enough to bypass Metric ACLs.
- 2026-05-25 unified MCP/API auth clarification: SPA app, Codex agent, and other MCP/API clients should use the same authorization path: validate access key, resolve email identity, check required scope, then check whether that email appears in the Metric read-only or read-write people list. Access Keys prove identity and scope; Metric Meta people lists decide read/write permission.
- 2026-05-24 permission-rule documentation update: Metrics API, MCP/agent skill operations, and UI validation must follow `prd/metrics-permission-rules.md`; policy changes must update that rule doc and enforcement code together.
- 2026-05-24 MCP closure: the local MCP server must expose Metrics tools that reuse the same permission policy: `metrics_query`, `metric_set_read`, and `metric_value_update`. MCP value writes must record `MetricUpdate.source = mcp`.
- 2026-05-24 Access Keys UX update: the Access Keys tab should follow a GitHub SSH keys-style interaction: account/email-bound key list, prominent "new key" action, authentication key section, per-key fingerprint, created date, last-used status, read-only/read-write mode, scopes, and explicit delete action for unrecognized or retired keys.

V0 scope:

- Standalone Metrics module.
- Product line and Domain reuse from the Merge Portal-style organization model.
- Metric registry and Metric Set tree editor.
- L1/L2/L3 metric hierarchy.
- Metric definitions with natural-language口径 and optional SQL口径.
- Manual/API metric value updates.
- MetricUpdate audit log.
- Email-based read/write permissions.
- SSH-key-like access key registry and scoped API authentication.
- Tests must cover permission-critical paths with self-created fixture data and cleanup: missing required fields, invalid hierarchy levels, invalid/missing Domain, access-key scope denial, ACL denial, authorized value update, and generated audit logs.
- 2026-05-24 corrected ShopeePay import: delete the previously imported ShopeePay Metrics and Metric Set demo data, then reimport the supplied table with column 1 as `business direction` / descriptive context, column 2 as `L1 Metric`, column 3 as `L2 Metric`, and `L3 Metric` intentionally blank until a later requirement adds it. Business directions such as App Growth, Overall Growth, Cost Reduction, and ShopeePay PnL Overview must not be treated as L1 metrics.

Out of scope for V0:

- Automated SQL execution against production data warehouses.
- BI charting dashboard as the primary product experience.
- Topic-dependent metric setup.
- Hierarchy deeper than L3.
- Full approval workflow for metric definition changes.

## 2026-05-22 Product Spine Confirmation

The confirmed SPA x Merge Portal golden path is:

```txt
Capture
  -> AI Compile
      -> Human Review
          -> Match Existing Topic
              -> Push as Signal or Report Material
                  -> Merge Portal Feedback
                      -> Feedback returns to the source SPA thread
```

This path should guide product, prompt, API, and architecture decisions until the first end-to-end loop is proven.

Confirmed product decisions:

- `AI Compile` is the preferred user-facing name for SPA's AI processing work. Internal implementation may still use pipeline/run records for auditability, but UI, prompts, and product copy should describe the user-visible behavior as AI Compile rather than generic pipeline execution.
- Topic workspace priority is knowledge browsing first and reporting second. A normal Topic page should feel roughly 60% like browsing and refining the Topic's follow-ups, badcases, goodcases, ideas, insights/key findings, and decisions, and roughly 40% like report/merge readiness. Reporting should feel like a natural outcome of accumulated Topic knowledge, not the only reason to use the Topic every day.
- 2026-05-25 Topic aggregation update: Topic pages should aggregate lean artifacts as a context workbench, not as a dashboard or report-first surface. V0 should default to a newest-first mixed Focus Feed across Follow-up, Badcase, Goodcase, Idea, and Insight, with lightweight lenses such as All, Follow-up, Cases, Ideas, and Insights. Report readiness is a quiet secondary panel, while Agent/Codex actions such as summarize topic, find decisions, prepare weekly material, or investigate an idea are primary ways to continue from organized context.
- An idea starts as a fragment. AI Compile should first understand the source input, especially when the source is an image or screenshot, then transform the fragment into readable structured idea data. It should also help the user see the idea's relationship to an existing Topic and provide critique, suggestions, and affirmations.
- Matching a Topic happens against existing configured Topics only. AI Compile may recommend the best existing Topic or ask the user to choose, but must not create a Topic or treat Topic as a free-form tag.
- Merge Portal V0 should focus on one closed collaboration loop: SPA pushes selected signals or report material, PIC or peers comment/merge in Portal, and feedback is pulled back into the source SPA thread. V0 also needs enough Topic/subtopic management, route-key setup, and future login placeholders to make that loop realistic.
- Topic and subtopic should be product language. L1/L2/L3 may remain implementation or admin hierarchy language, but member-facing and PIC-facing flows should explain that subtopics can contribute like member sources into a parent Topic.
- SPA should avoid making every daily workflow report-shaped. Report material should accumulate from ordinary knowledge browsing, idea review, badcase analysis, and feedback handling.
- 2026-05-22 Topic layout correction: Topic and Topic Group management pages must follow the unified `list -> detail -> back to list` interaction pattern. The default Topic page is a full-width scannable list; selecting or creating a Topic opens a dedicated detail page. Do not use a persistent left-list/right-detail split for these surfaces.

## 2026-05-22 Thread Artifact Model And AI Compile Routing

SPA should treat `Thread` as the conceptual base class for ongoing work artifacts. Existing Lead storage/API can remain for compatibility, but product behavior should converge toward:

```txt
Lead in Inbox
  -> AI Compile routing
      -> Follow-up Note | Badcase | Goodcase | Idea | Insight / Key Finding
          -> Human review / correction
              -> Topic knowledge / report material / optional Merge Portal push
```

Confirmed type model:

- `lead`: raw intake object that lands in Inbox from API, office IM, Codex agent, Claude agent, clipboard, browser capture, skill routes, or future scheduled listeners.
- `follow_up`: the successor to the generic Note module. It covers follow-up notes, lightweight knowledge points, ordinary todo-like messages, and fallback cases when AI cannot confidently classify into a more specific type. It should be a lightweight natural-language card, with future due date and reminder settings reserved here.
- `badcase`: a first-class negative case card, because reports and Topic learning need problem examples and lessons. It should explain what happened, why it matters, and what to do or remember, instead of exposing many analysis-form fields.
- `goodcase`: a first-class positive case card, because reports and Topic learning need reusable successful patterns. It should explain what worked, why it matters, and any reusable hint, instead of exposing many evidence-form fields.
- `idea`: a proposal, opportunity, product/technical thinking, or solution idea that needs refinement. It should read as a compact AI-organized idea card, not a research worksheet.
- `verification`: compatibility type name for the product-facing Insight / Key finding artifact. It contains a lightweight conclusion and reason. It is not an experiment-planning workflow and does not require a Topic before save.

Lead AI Compile routing:

- External APIs, office IM, Codex agent, Claude agent, browser capture, skill routes, and future listeners should write incoming data as Leads into Inbox first.
- Add a product configuration toggle for whether newly created Leads automatically run AI Compile routing. The default is `off`; manual AI Compile from Inbox remains the reliable default.
- AI Compile routing is not simple classification. If SPA decides or is instructed to produce a `badcase`, `goodcase`, `idea`, `verification`, or `follow_up`, it must transform the raw Lead into the target type's concise natural-language card fields. The product should use AI's language-organizing strength and avoid creating excessive schema fields and code paths.
- The Lead compile prompt must receive raw source data, source metadata, existing configured Topics, optional user requested target type, target schemas, prompt/rule/persona context, and provenance ids.
- AI should materialize exactly one primary target artifact after compile, while preserving edit, convert, and recompile paths for user correction. Optional secondary suggestions may be kept in Trace but must not create extra artifacts automatically.
- AI must not create new Topics during routing. It can only match existing configured Topics or ask the user to select/create a Topic manually.

Clipboard update:

- Confirmed clipboard capture still saves into Inbox as a Lead.
- The clipboard confirmation UI should include an optional target dropdown: Lead/default, Follow-up, Badcase, Goodcase, Idea, Insight.
- This target dropdown stores user intent on the Lead, such as `requested_target_type`; it does not bypass Inbox or directly create the target artifact.
- When the user later triggers AI Compile, the requested target type is passed as an instruction so AI formats the output toward that structure.

Manual creation and correction:

- Badcase, goodcase, idea, follow-up, and insight can be created directly from their own tabs.
- Each supported tab uses the same list/detail pattern: open tab -> list sorted newest first -> click row -> detail page -> back to list.
- 2026-05-22 implementation guardrail: artifact tabs must not use a split/narrow-list layout with a permanent empty detail region. The engineering surface should be a shared artifact harness so Follow-up, Badcase, Goodcase, Idea, Insight, and any future artifact type inherit the same full-width list, detail, create, modal-create, and type-correction behavior.
- Each type has a create surface. Creating from the type's own tab opens a full create page; creating from another type's detail page can open a modal. Both launch shapes must use the same form logic, validation, save/cancel behavior, and API contract.
- If AI classifies or compiles into the wrong type, the detail page must support human correction through a `Convert to...` or `Recompile as...` action.
- Correcting from type A to type B should open type B's create form initialized by AI using the original raw Lead, current artifact content, user instruction to convert to B, existing configured Topics, and type B's schema.
- The original artifact should not be silently overwritten. Saving the converted artifact creates or updates according to explicit user action and preserves provenance.

Insight / Key finding:

- Insight can be created directly from the Insights tab.
- Insight can be created from badcase, goodcase, or idea detail pages with AI help, asking AI to extract a conclusion/finding rather than design an experiment.
- Insight does not require an existing Topic. Assigning a Topic is useful for report compilation, but quick capture should remain low-friction.
- Topic pages should show related badcases, goodcases, ideas, insights, and follow-ups so Topic knowledge browsing includes case studies and report-ready conclusions.

## 2026-05-16 Merged Product Direction

Current planning should merge the implemented product and the latest group-communication thinking into one spine:

```txt
Fragment capture
  -> Inbound routing
      -> Lead / Chat / Command
          -> Agent processing
              -> Reviewed artifact
                  -> Project Report / Proactive Suggestion / Merge Proposal
```

Near-term SPA should be a strong local personal assistant before becoming a cloud group product. The local app must prove that it can capture scattered fragments, compile them into Project context, remember weekly work without user recall burden, and proactively suggest the next useful action with source evidence.

What to keep and strengthen:

- Lead-first capture from desktop, browser, IM, CLI, MCP, local tools, and future skill/API messages.
- Project workspace as the main work room for knowledge, leads, reports, access, and later merge candidates.
- Assistant/agent section as the home for Chat, a Settings directory for Brain/Rules/Integrations/Agent API, proactive Suggestions, and the future Agent workbench.
- Project Reports as the first proof artifact for fragment compilation and recall.
- Whiteboard as a visual thinking workspace that can later feed the same artifact pipeline.
- Local-first ownership, masked secrets, traceability, user review, and approval before external action.

What is explicitly not the next direction:

- Rebuilding standalone Today or global Weekly modules.
- Treating Projects as only settings records or fake navigation slots.
- Building a generic note/knowledge CRUD app before proving agent compilation.
- Building realtime group chat replacement features.
- Sending coworker/group/external-tool actions automatically before rules, evidence, and approval are implemented.

2026-05-15 product positioning update:

- SPA is not an Obsidian clone. Obsidian is a local-first Markdown thinking environment; SPA is a local-first personal work agent.
- SPA should borrow Obsidian's trust model: local ownership, durable readable artifacts, linking, and extensibility.
- SPA's differentiator is agentic work processing: Lead -> Pipeline Run -> Agent Steps -> Human Review -> Artifact.
- Project Workspace is the primary context for accumulated work memory. Weekly, reports, knowledge, threads, and access should all become visible through Project context.
- Markdown and DOCX are durable output and interoperability formats. SQLite can remain the operational store, but user-trusted artifacts should be exportable and eventually mirrorable as files.

## Target User

Primary user: a Mac-based knowledge worker who frequently works across topics, projects, meetings, product research, notes, follow-ups, and recurring reporting.

Key needs:

- Capture work fragments quickly before context is lost.
- Classify raw input into project/topic memory without heavy manual filing.
- Separate raw leads from validated knowledge.
- Preserve uncertainty as questions or gaps instead of pretending everything is known.
- Reuse accumulated memory for reports and future project/topic reasoning.
- Work naturally even for users who would not maintain a heavy Obsidian or Notion knowledge base by hand.
- Let agents such as Codex interact with the same local memory through MCP and HTTP APIs.

## Product Principles

- Local-first: the primary data store is local SQLite under `~/Library/Application Support/SPA/memory.sqlite`.
- Traceable: summaries, tags, and generated drafts should stay connected to raw inputs.
- Conservative: Brain output must not invent facts that are not present in the source material.
- Human-in-the-loop: uncertain items should become gaps or questions for the user.
- Conversational: the assistant must have a first-class chat surface for asking, searching, summarizing, and discovering from local knowledge.
- Personified assistant: SPA should feel like a high-knowledge personal assistant with a stable persona, judgment style, and behavior rules, not only a passive tool surface.
- Rules-governed autonomy: user-configured rules should define how SPA handles ambiguous situations, interruptions, privacy, follow-up, tool delegation, and proactive advice.
- Tool-aware local delegation: SPA can recommend or invoke local tools, APIs, CLI, MCP servers, and desktop integrations when useful, but should keep user authorization and local data boundaries clear.
- Proactive but accountable: SPA may initiate suggestions based on local knowledge, Project Reports, and future cloud collaboration signals, but every suggestion must show evidence, rationale, confidence, and the proposed next action.
- Topic-keyed merge routing: local Project/Topic keys should help SPA recognize where a fragment belongs and whether it should become a merge-candidate seed, while keeping upward cloud/group merge gated by review and approval.
- Topic-first work support: SPA and Merge Portal should optimize for long-lived directions, uncertain problem spaces, and researcher-like workflows where ideas, badcases, and solution hypotheses evolve continuously instead of appearing only at report time.
- Extensible: threads use typed records plus JSON metadata so future plugins can add more thread types.
- Prompt-editable: Brain behavior must be configurable through user-editable prompts.
- Multi-interface: desktop UI, HTTP API, CLI, and MCP server should operate on the same data.
- Agent-centered integrations: external IMs, skills, and agent APIs should be configured under Agent surfaces, not hidden inside Brain model configuration.
- Trilingual UI by design: SPA and Merge Portal should support Chinese, English, and Indonesian UI switching through centralized translation keys and language packs. Product chrome, navigation, menus, buttons, labels, and common statuses should render from language packs; user-authored content, project names, member names, source summaries, route keys, Topic Group keys, and API names should not be automatically translated.
- 2026-05-24 terminology decision: `Topic` is a core product term and should remain untranslated in every UI language. Chinese, Indonesian, and future language packs should display `Topic` rather than localizing it as `话题`, `Topik`, or another local equivalent.
- Feature/data separation: user-facing functions such as Inbox, Artifacts, Projects, Agent, Archive, and Project Reports are product surfaces; they must not be modeled as fake projects or business ownership values. `Today` and `Week` are time lenses or date controls, not standalone primary modules.
- Minimal operational chrome: until a metric has a clear user job and performance budget, SPA should avoid decorative count/stat panels in primary surfaces. Inbox, Topic workspace, and report pages should prioritize list content, actions, and artifact review over dashboard-style statistics.
- Progressive disclosure for system fields: SPA may persist rich metadata such as source, status, classification tags, knowledge tags, raw trace rows, proposal reasons, and provenance links, but list views and default detail pages should not expose non-interactive internal fields as primary UI. Default surfaces should show the user-facing object, editable content, and next action; system metadata belongs in search, routing, automation, export/provenance, or an explicit collapsed technical details area.
- Lead initiated: leads are the primary starting point for agentic processing. Inbox remains a user-friendly function for viewing and processing active leads, but the underlying data object is Lead.
- Agentic pipeline: AI processing should be represented as visible pipeline/agent work that creates proposals and artifacts, not as hidden automatic mutation.
- Project-first workspace: Projects should be working rooms for leads, knowledge, threads, reports, agent runs, and access; they should not be only classification records.
- Provenance-first artifacts: every durable artifact should expose the source leads, knowledge, pipeline run, and human review path that produced it.
- File-over-app trust: important artifacts should be exportable as readable Markdown or DOCX; future Project export or Markdown mirror should preserve user ownership beyond the app UI.
- Personal-to-group bridge: SPA should start as a personal assistant, but support an explicit path for approved personal ideas, work成果, cases, badcases, reports, and action signals to merge into small-group discussion.
- Fragment-first capture: SPA should serve messy work fragments before they become polished notes, including IM discussions, coding-agent interactions, meetings, webpages, files, mobile messages, and later-read requests.
- Group action synthesis: a future cloud group portal should help a group PIC synthesize member ideas, weekly reports, merge proposals, and open gaps into coordinated action proposals.
- Distributed-personal plus centralized-merge architecture: personal SPA instances should do capture, compile, and review locally, while Merge Portal should do topic aggregation, PIC merge, routing, and upward synthesis centrally.
- Configured-topic boundary: Topic is a workflow/routing object, not a loose summarization tag. AI compile, local classifiers, skill/API intake, and pipeline processing must not create new Topics or Project/Topic workspaces from inferred text. They may only match and attach to Topics that already exist in the user's configured SPA Topic list or configured Project/Topic keys. Topic creation, rename, and deletion must be initiated by the human user through the SPA UI or explicit management API.
- AI Compile as the common execution language: lead triage, clipboard judgment, idea compile, report draft, feedback compile, and future merge preparation should be treated as variants of AI Compile. Desktop UI, HTTP API, CLI, MCP, and skills may expose different entry points, but they must converge on the same compile behavior, provenance, prompt versioning, and review semantics.
- 2026-05-25 compile-workflow accuracy update: Inbox AI Compile must become a staged, observable workflow rather than a single opaque classification call. Each run should combine source normalization, modality understanding, target-schema routing, artifact transformation, warnings/questions, and materialization, using the configured Agent Soul and source/modality/target skills. Different channels such as Agent/Codex, SeaTalk Later, SeaTalk group digests, Clipboard, Telegram, and Merge Portal feedback may enter with different source shapes, but must converge into the same traceable workflow. User corrections, conversions, field edits, and recompile choices should be captured as evaluation signals for prompt/skill tuning.
- V0 should expose this as a four-stage workflow: `Normalize`, `Understand`, `Route+Transform`, and `Materialize`. The combined `Route+Transform` stage is acceptable for V0 so the user gets direct artifact creation quickly; later versions can split routing and schema transformation when prompt evaluation data shows where mistakes occur.
- Compile Trace should use progressive disclosure. Default Lead/artifact detail should show a compact human-readable path such as source, understanding summary, target decision, and created artifact. Expanding Trace should reveal the four stage outputs, warnings, diagnostics, prompt/skill versions, and materialization ids for debugging and prompt tuning.
- Topic daily value before report pressure: Topic pages should optimize for ongoing knowledge browsing, idea refinement, badcase/goodcase learning, verification thinking, and follow-up tracking. Report readiness should be visible and actionable, but should not dominate the default Topic experience or make the product feel like a weekly-report machine.

## Product Model

SPA separates product surfaces, domain data, and workflow states.

Product surfaces:

- `Inbox`: lead processing queue and workbench. Inbox is a feature, not a project and not a data entity.
- `Artifacts` or knowledge views: confirmed memory, follow-ups, badcases, goodcases, ideas, insights/key findings, decisions, PRD updates, and reports.
- `Whiteboard`: standalone visual knowledge workspace for arranging SPA knowledge cards, relationships, groups, and agent-generated thinking on an infinite canvas.
- `Projects`: real business projects, topics, or areas, presented as workspaces for leads, knowledge, threads, reports, agent runs, and access. Projects aggregate artifacts and produce weekly/project reports.
- `Topic`: a durable direction, problem space, or operating area. A Topic may look like a Project in local SPA, but it explicitly supports uncertainty, ongoing idea production, badcase analysis, and roll-up reporting/merge behavior.
- `Agent`: sibling workbench entry in the lower assistant/agent section for future delegated tasks, plans, tool actions, approvals, and agent progress. Chat, Settings, Suggestions, and Agent remain sibling entries; Brain, Rules, Integrations, and Agent API live under Settings rather than under Agent.
- `Integrations`: Agent sub-surface for external IMs, office tools, skill message routes, webhooks, tokens, pairing, and connector health. It is not a generic inbound-message browser.
- `Archive`: local Markdown-vault export and retrieval view for objects intentionally removed from active SPA workflows.

Domain data:

- `Lead`: raw business signal that starts processing and appears in Inbox. Conceptually this is the raw intake subtype of the broader Thread/artifact model, although existing storage/API may keep a separate Lead table during migration.
- `IntegrationConnector`: configured external channel such as Telegram, future office IMs, webhooks, or skill message routes.
- `InboundMessage`: normalized external message/event before it becomes chat context, a Lead, or an agent action.
- `PipelineRun`: one execution of an AI/agent processing flow for a lead or artifact.
- `AICompileRun`: the user-facing execution concept for AI work that turns raw or semi-structured input into useful structure. It may map internally to `PipelineRun`/`AgentStep`, but product surfaces should call it AI Compile and keep input, output, prompt version, model/provider, source ids, confidence, and human review state traceable.
- `AgentStep`: one agent's work inside a pipeline run.
- `AssistantPersona`: configurable characterization of SPA as a high-knowledge personal assistant, including expertise areas, tone, working style, boundaries, and default judgment posture.
- `AssistantRule`: user-authored or system-provided behavior rule with scope, priority, enabled state, and source. Rules govern how SPA responds, suggests, escalates, delegates to tools, and protects privacy.
- `ProactiveSuggestion`: SPA-initiated recommendation with evidence, rationale, confidence, suggested action, target tool/channel, status, and user decision history.
- `ToolRecommendation`: a suggestion to use a local or external thinking/working tool such as Codex, Gemini, browser reading, office IM follow-up, or a local CLI/API/MCP action.
- `Artifact`: generated or confirmed output such as memory, thread, Note, report, PRD update, task, or decision.
- `Whiteboard`: saved visual workspace containing cards, groups, connections, layout state, and source references.
- `WhiteboardCard`: text or referenced SPA object placed spatially on a Whiteboard.
- `WhiteboardConnection`: labeled visual relationship between Whiteboard cards or groups.
- `WhiteboardGroup`: named visual cluster of Whiteboard cards.
- `ProvenanceLink`: relationship from an artifact back to source leads, knowledge, pipeline runs, prompts, or human review events.
- `Project`: true business ownership or classification context.
- `ProjectTopicKey`: local user-configured recognition key for a Project or Topic. It can add classification/topic hints during capture and optionally mark a fragment as a future merge-up candidate mapped to a cloud Topic Group key.
- `MemoryEntry`: confirmed reusable knowledge, not raw input. It remains useful for durable knowledge/export, but active product tabs should increasingly use thread-derived artifacts such as follow-ups, badcases, goodcases, ideas, and insights/key findings.
- `Thread`: canonical base work object for ongoing knowledge artifacts. Supported product-facing thread types are `lead`, `follow_up`, `badcase`, `goodcase`, `idea`, and `verification`; existing `gap` can remain during migration but should converge into follow-up, idea, or verification behavior based on user need.
- `FollowUp`: generic follow-up note, lightweight knowledge point, ordinary todo-like message, or fallback artifact when AI cannot confidently classify into a more specific type. Future due date and reminder fields belong here.
- `Badcase`: first-class negative case card with what happened, why it matters, optional lesson/next action, and source trace.
- `Goodcase`: first-class positive case card with what worked, why it matters, optional reusable hint, and source trace.
- `Insight`: lightweight conclusion card with finding, concise reason, optional Topic, status, and source trace.
- `Group`: future cloud collaboration space composed of members and approved shared artifacts.
- `TopicGroup`: cloud group routing and synthesis unit with a stable unique key, L1/L2/L3 hierarchy, contributor list, and merge-up target. The displayed PIC is derived from the contributor whose role is `pic`. Members use the key to find where weekly reports, badcases, and ideas should be pushed.
- `TopicContributor`: route-addressable contributor inside a Merge Portal Topic. Contributor role is an extensible enum starting with `pic`, `member`, and `subtopic`. Human contributors store name, email account, role, optional job function, and status. A child Topic linked to a parent Topic appears in the parent as a contributor with role `subtopic`, so parent Topics can receive child synthesis pushes through the same route model used for human members.
- `TopicReportTemplate`: Topic-scoped report template configuration. A PIC can upload an offline document, let AI parse it into normalized Markdown, and generate editable report prompt/skill instructions that later guide SPA member report drafts and Merge Portal PIC synthesis output.
- `TopicReportPush`: a generalized pushed report artifact for a Topic cadence, such as ad hoc, every 3 days, weekly, biweekly, or monthly. `MemberReportPush` in V0 can remain the first concrete implementation shape.
- `MemberReportPush`: a member-submitted weekly report or report summary pushed into the group portal for PIC review, with member, project/week, pushed/missing/late status, source summary, and merge/review state.
- `TopicGroupWeeklySynthesis`: template-aligned weekly synthesis for one Topic Group and week. It merges accepted member pushes or child Topic Group syntheses by template section, sub-topic/direction, source provenance, confidence, and open gaps.
- `SignalComment`: a comment attached directly to a pushed idea, badcase, weekly report, or weekly template section in Merge Portal. Comments are the natural source of feedback in V0.
- `FeedbackEvent`: pullable delivery event that lets a member's local SPA receive relevant signal comments or PIC decisions, preserve author identity, and attach the feedback under the original local signal/thread.
- `MergeUpFeedback`: a feedback event indicating that a signal or report was merged upward by a named user/topic path, even when no free-form comment was written. This should be representable using the canonical feedback event contract rather than a disconnected notification type.
- `MergeProposal`: user-approved candidate that promotes a local personal artifact into a group portal.
- `MergeFeedback`: structured PIC response to a merge proposal or group artifact, such as accept rationale, rejection reason, clarification request, evidence request, redaction suggestion, action suggestion, or contract assignment. In V0, MergeFeedback should be implemented as a typed feedback event or decision that still points back to the source signal/comment context.
- `GroupContract`: source-backed group commitment assigned to a member, mirrored into that member's personal assistant reminders.
- `ActionProposal`: PIC-facing proposed group action generated from merged ideas, reports, badcases, gaps, and contracts.
- `CompiledSignalOutcome`: local SPA output created after feedback is pulled, either a new/revised idea or thread with provenance and AI supplement, or a close/archive decision.

2026-05-19 clarification:

- The long-term product language should prefer `report` over `weekly report` unless the cadence is truly weekly.
- Existing V0 requirements, APIs, and UI labels that still use `weekly` may remain as the first implementation wedge, but they should be treated as an implementation slice of the broader report model.
- L1 and L2 Topic Groups should share the same merge and routing abstractions. A parent topic differs mainly by accepting pushes from child topics in addition to direct member pushes.

Information architecture taxonomy, 2026-05-15 update:

- Time lenses: `Today`, `Week`, date ranges, and calendar selections. These are filters, date controls, or Project report scopes, not durable data objects and not primary left-nav modules.
- Feature surfaces: `Inbox`, `Artifacts`, `Whiteboard`, `Projects`, `Agent`, and `Archive`. These are user workflows, not stored ownership values.
- Domain objects: `Lead`, `Project`, `MemoryEntry`, `Thread`, `WeeklyReport`, `WeeklyTemplate`, `PipelineRun`, `AgentStep`, and `Artifact`.
- Artifact or thread type lenses: `Follow-up`, `Badcase`, `Goodcase`, `Ideas`, `Insights`, decisions, reports, and similar views. These may be cross-project retrieval views or Topic-scoped tabs, but they must be visually distinguished from feature surfaces and time lenses.
- 2026-05-16 update: the primary left navigation must tell the data story in order: `Inbox` receives Leads, `Artifacts` exposes reviewed outputs/lenses, `Whiteboard` visually arranges knowledge and relationships, `Projects` gathers artifacts into business context and produces reports, and `Agent` provides advanced conversation and processing capability.
- Primary navigation excludes standalone time modules. Today/Week can remain only as local date shortcuts inside filters or report controls.
- 2026-05-16 rename: the user-facing lens formerly called `Evidence` is now `Notes`. Notes means fragment knowledge such as screenshots, webpage links, text snippets, document references, observations, proof points, and positive/negative examples. Legacy internal entry types may remain `evidence`, `goodcase`, and `badcase` until a data migration is worth doing, but UI copy should avoid presenting "evidence" as the product module name.
- 2026-05-22 superseding update: `badcase` and `goodcase` are now product-facing first-class tabs and Topic artifact types because case studies and the underlying problem/solution analysis are central to reports and Topic learning. The generic Note direction should become `follow_up` for fallback notes, ordinary knowledge points, and todo-like messages.
- Metrics and badges must state or imply a clear scope and object type. A UI row must not place time lenses, feature surfaces, and artifact/data types beside each other as equivalent concepts.
- A count shown in the UI must map to a named data source and scope: for example "Project Leads", "Open Project Gaps", "Reports This Week", or "Inbox Leads Needing Review".
- If a concept is only a workflow or lens, it should be rendered as navigation, a tab, a filter, or a calendar control rather than as a peer object metric.

Workflow states:

- Lead states should express processing lifecycle, such as captured, processing, needs review, materialized, archived, or dismissed.
- Pipeline step states should express execution lifecycle, such as pending, running, succeeded, failed, skipped, or waiting for human input.
- Project should never be used to encode workflow state.

Canonical flow:

```txt
Lead
  -> Pipeline Run
      -> Agent Steps
          -> Suggestions / Questions / Classifications
          -> Artifact Proposals
              -> confirmed Memory
              -> Thread
              -> Weekly Draft
              -> PRD Update
              -> Notes Library Item
              -> Task / Follow-up
```

## Implemented Scope

### Development Workflow

- 2026-05-19 removed OpenSpec workflow: direct implementation without a pre-change proposal layer. PRD files (`prd/`) remain the consolidated product source of truth; update them when product behavior, prompts, workflow decisions, or scope changes.
- 2026-05-17 dev startup stability update: local SPA development must provide repeatable commands to diagnose and recover from close/start drift. `npm run dev:doctor` should inspect SPA-related Vite, core, wrapper, Electron, and expected-port state without killing anything; `npm run dev:clean` should terminate only this workspace's stale SPA dev processes; `npm run dev:fresh` should clean then start the normal dev app.
- The normal development server must not silently drift away from the configured renderer/API ports. If the expected Vite or API port is occupied, `npm run dev` should fail clearly so the developer can run doctor/clean instead of loading a stale renderer or API.
- 2026-05-23 dev shell cleanup: `npm run dev` is the safe Web SPA path and must not open the Electron wrapper automatically. The legacy Electron shell remains available only through `npm run dev:electron` while Wails parity work continues; `dev:fresh` and `dev:app` should use the same safe Web SPA path unless a developer explicitly asks for the Electron shell.
- 2026-05-17 SPA unit coverage loop: root SPA development should include deterministic unit tests and a coverage command as part of Goal/RALPH loop closure. The first coverage target is high-coverage pure project logic: CLI args, Brain adapter, classifier, date helpers, weekly template parsing, weekly draft generation, and renderer i18n behavior. Electron shell, full renderer page behavior, server/MCP process flows, and deeper SQLite integration should be covered by follow-up loops rather than faked in this first slice.
- 2026-05-17 Merge Portal unit coverage loop: Merge Portal Goal/RALPH closure should include deterministic Vitest/jsdom unit and component coverage for the whole runtime prototype surface, including `App.tsx`, fixture data, i18n, and the render entry. The coverage target is near-100% for measured product behavior, while explicitly defensive branches that cannot be reached through the V0 UI may be documented or excluded rather than tested through artificial product states.

Acceptance criteria:

- A developer can run `npm run dev:doctor` to see expected port listeners and matched SPA dev processes without side effects.
- A developer can run `npm run dev:clean` to clear stale SPA workspace processes without broad-killing unrelated Electron or Node apps.
- `npm run dev` starts only the local core service and strict Vite renderer; it must not launch `.tmp/SPA.app` or any Electron wrapper by default.
- A developer can run `npm run dev:electron` when explicitly testing the legacy Electron shell.
- A developer can run `npm run test:unit` and `npm run test:coverage`; the first deterministic module set should maintain near-100% measured coverage while later loops expand the included surface.
- A developer can run `npm run test:merge-portal` and `npm run test:merge-portal:coverage` from the repository root; Merge Portal coverage must stay above the configured near-100% thresholds and complement, not replace, `typecheck`, prototype smoke, and build.

### Internationalization

- 2026-05-17 trilingual UI decision: SPA and Merge Portal should keep a first-class language selector with Chinese (`zh`), English (`en`), and Indonesian (`id`) options.
- UI copy for high-frequency product chrome should be centralized in language-pack modules with stable dot-path translation keys instead of hard-coded component literals.
- Language selection should persist locally per product in V0, without adding backend schema or cloud profile dependencies.
- The first i18n scope prioritizes shell/navigation, page titles and subtitles, menu-like controls, settings/admin labels, common buttons, status labels, empty states, and Merge Portal workbench copy.
- Domain and user content must stay source-authentic across language changes: user-authored notes, source summaries, project names, member names, Topic Group keys, route keys, API names, and fixture records are not automatically translated.
- 2026-05-24 Merge Portal language selector correction: the language selector itself should remain recognizable across languages by keeping its visible lead label in English as `Language`; its accessible label should also remain English as `Interface language`.
- 2026-05-23 language chrome correction: language switching is a global preference and must not occupy each page/module action bar as a wide `Language + select` control. The primary shell should expose it as a compact top-right globe icon or place it inside Settings; page-level feature controls must keep their own space.

Acceptance criteria:

- SPA and Merge Portal each expose a language selector in product chrome.
- Selecting Chinese, English, or Indonesian changes translated UI chrome immediately and survives reload/reopen through local storage.
- New high-frequency UI labels use translation keys with all three language values.
- Language switching does not rewrite stored content or identifiers.

### Desktop Shell

- SPA runs as a local desktop app named `SPA`. Wails + Go is the forward path for the desktop shell; the existing Electron shell is retained only as legacy compatibility/reference code.
- The app should use a macOS Dock identity and menu bar/tray presence where supported by the active Wails shell.
- 2026-05-23 Wails migration direction: Wails + Go is now the active desktop-shell architecture for future iterations. The migration remains technical-shell-first: Wails must package and run the same React renderer and local API contracts, so product naming, left navigation, tab ordering, list/detail/create harness, Topic behavior, AI Compile behavior, and stored data semantics do not change as a side effect of the shell migration.
- Electron is legacy/frozen compatibility code, not an active parallel implementation target. Future shell/lifecycle/native integration changes should be made in Wails + Go only, unless the user explicitly asks for an Electron-specific hotfix, rollback, or removal.
- SPA must not dual-maintain the same shell behavior in Electron and Wails. Shared product behavior belongs in renderer/core services and stable JSON-compatible contracts; shell-specific code should stay thin.
- 2026-05-25 runtime profile requirement: Wails shell startup must be driven by an explicit runtime profile rather than scattered relative/absolute path assumptions. Supported profile names are `local-dev`, `dogfood-dmg`, and `release-dmg`. The profile resolves the core mode, repo root, app resources directory, user data directory, diagnostics directory, build version, and whether repo root is required.
- `local-dev` uses the checked-out repository and developer npm/tsx runtime. `dogfood-dmg` may embed the current repo root as a build-time macro so local iteration DMGs can be launched from Finder or a mounted DMG without relying on cwd. `release-dmg` must not depend on the source repo or developer npm; until bundled-core packaging exists, release packaging must fail fast instead of shipping a broken app.
- Wails build scripts should inject profile macros through build flags, including runtime profile, repo-root macro, and product version. Core child processes should receive normalized `SPA_RUNTIME_PROFILE`, `SPA_REPO_ROOT`, `SPA_RESOURCE_DIR`, `SPA_DATA_DIR`, `SPA_LOG_DIR`, and API port variables so TypeScript core code does not infer deployment mode from `process.cwd()`.
- `npm run wails:verify` must include a runtime profile harness that fails if profile constants, build macro injection, dogfood DMG labeling, release-dmg fail-fast behavior, core `SPA_DATA_DIR` support, or profile tests are removed.
- 2026-05-23 sidebar chrome correction: the left navigation must support a collapsed icon-only rail, similar to Obsidian-style side chrome, so artifact/detail pages can reclaim horizontal operation space. Collapsed state should keep primary navigation available through icons and tooltips, hide secondary text/subtopic lists, and persist locally as a user chrome preference. The collapse/expand control should read as a clear static directional control, not a decorative animated button: use double-chevron style affordance such as `>>` for expand and `<<` for collapse, with only restrained hover feedback.
- Known Wails parity gaps must stay explicit rather than hidden in product behavior: stable tray/menu-bar presence, global shortcut parity, and image/screenshot clipboard capture need additional native work before Wails can replace Electron for always-on capture.
- 2026-05-16 desktop shell correction: the renderer must respect the macOS titlebar/traffic-light safe area. Page titles, sidebar brand, and primary controls must not render underneath window controls, and the top strip should remain draggable like a normal desktop app.
- 2026-05-17 desktop lifecycle correction: closing the window may hide SPA, but explicit Quit actions from the app menu, `CommandOrControl+Q`, or tray menu must actually exit the app instead of being intercepted by hide behavior; after the window is hidden, clicking the macOS Dock icon or choosing Open SPA from the tray/menu must restore and focus the existing window.
- Quick capture is available from the app and via the global shortcut `CommandOrControl+Shift+Space`.
- Closing the window hides the app instead of quitting it.

Acceptance criteria:

- `npm run dev:electron` launches Vite, the local core service, and the SPA Electron desktop shell.
- The app can focus the capture field from the tray or shortcut.
- The product name appears as SPA in the app shell.
- The SPA left sidebar can be collapsed to an icon-only rail and expanded again without changing the active page.
- Closing the window hides SPA, and the hidden window can be reopened from the Dock, tray, or app menu without relaunching.
- `CommandOrControl+Q`, the app menu Quit action, and tray Quit exit SPA instead of reopening or re-hiding the window.
- `npm run wails:build` builds a Wails Mac app that loads the same React UI and local SQLite-backed API data as the Electron shell, without introducing alternate spike UI or split list/detail layouts.
- Wails first-screen Inbox loading succeeds without requiring manual refresh after the local core starts.
- 2026-05-25 DMG/Finder startup correction: a packaged Wails app launched by double-clicking the `.app` from a DMG must start the local core even when macOS does not provide the developer shell `PATH`. The shell should resolve `npm` through explicit configured/common install paths, set a safe child-process `PATH`, and log the resolved executable path or candidate list.
- Dogfood DMGs must record `Runtime profile: dogfood-dmg` in their package README and must launch successfully from a mounted DMG using the embedded repo-root macro. Attempting `release-dmg` packaging before bundled-core support exists must fail with a clear error.
- `npm run shell:guard` blocks accidental legacy Electron edits and default dev scripts that launch Electron.
- `npm run wails:verify` is the required local verification gate for Wails shell refactor changes; it must run the shell boundary guard, typecheck, unit tests, Go tests, Go race tests, packaged Wails smoke, and patch whitespace checks.
- 2026-05-23 Inbox correction: Inbox must not show a standalone Clipboard button in the top action bar, and SPA should not surface automatic clipboard-capture confirmation prompts when the app focuses or quick capture opens. Clipboard/native read capability may remain behind the shell boundary for future system-level capture design, but it is not a visible Inbox entry in the current UX.

### Diagnostics And Logging

- 2026-05-23 diagnostic logging requirement: SPA must maintain stable local JSONL diagnostics for the Wails shell and TypeScript core so startup, core lifecycle, API load failures, AI Compile runs, and connector sync failures can be debugged without relying on ad hoc process inspection.
- Diagnostic logs should default to `~/Library/Logs/SPA` on macOS and support `SPA_LOG_DIR` override for tests or packaged smoke runs.
- Wails shell logs must include app start/shutdown, run id, shell pid, repo root, API port/base, core spawn pid, core ready/timeout/exit/recovery, second instance launch, and menu/window actions.
- Core logs must include server start/shutdown, run id, core pid, db path, HTTP method/path/status/duration/request id, request failures, AI Compile lead distribution/thread compile/conversion draft start/complete/fallback/fail events, and connector sync start/complete/fail summaries.
- Logs must not store raw Lead content, IM bodies, prompts, tokens, API keys, or secrets. Use ids, counts, durations, status, type, provider/model names, and error messages only.
- Debug harness commands should exist for common local diagnosis: `npm run logs:paths`, `npm run logs:doctor`, `npm run logs:tail`, and `npm run debug:bundle`.
- `npm run wails:verify` should include a diagnostics harness check so logging tooling stays available during shell refactors.

Acceptance criteria:

- Starting Wails creates or appends `spa-shell.jsonl` and `spa-core.jsonl` under the diagnostics log directory.
- A single `SPA_RUN_ID` ties shell and core events from the same app session together.
- `npm run logs:doctor` prints log paths, log file sizes, current SPA-related processes, and recent warnings/errors without mutating app state.
- `npm run debug:bundle` creates a local archive with logs, process state, port state, package scripts, git status, and sanitized environment metadata.
- Key product paths emit structured events: core startup, API request completion/failure, Lead processing, AI Compile, Telegram sync, and SeaTalk Later sync.

### Capture, Leads, And Memory Entries

Supported entry types:

- `lead`
- `follow_up`
- `badcase`
- `goodcase`
- `idea`
- `verification`
- `decision` (future or secondary artifact)

Supported entry statuses:

- `raw`
- `triaged`
- `confirmed`
- `used`
- `archived`

Requirements:

- The user can capture project updates, ideas, notes/source material, risks, todos, decisions, and knowledge gaps as leads.
- New capture should default to creating a Lead that appears in the Inbox feature.
- 2026-05-22 thread artifact update: Leads are raw intake. AI Compile or direct create can produce follow-up, badcase, goodcase, idea, or verification artifacts. Badcase and goodcase are first-class because weekly/report work often needs case study material and the underlying problem/solution analysis.
- 2026-05-13 update: core/API capture semantics must default to Lead creation across the default capture path; confirmed MemoryEntry creation remains available through explicit memory-entry APIs for reviewed knowledge.
- 2026-05-16 update: Personal fragment capture should explicitly cover office IM conversations, coding-agent discussions and badcases, meeting concepts/gaps, webpages for later reading or assistant reading, local file references, and mobile IM messages.
- 2026-05-16 update: Capture surfaces should prefer lightweight "lead first, clarify later" interactions over demanding full note organization at capture time.
- 2026-05-15 update: Lead capture must support image inputs in addition to text. An image Lead represents a visual work signal, such as a webpage screenshot, product UI, chart, competitor reference, design issue, or evidence image.
- 2026-05-16 update: Inbox should accept multiple Note-bound input modalities: text fragments, screenshots/images, webpage links from the browser extension, selected text, and document/file references. Each item enters as a Lead first, then may become a Note, idea, gap, decision, todo, or report source through the pipeline.
- 2026-05-16 document-reference update: local documents should enter Inbox as references, not copied document bodies or duplicated files. A document Lead should preserve filename, local path, capture source, and reference type in metadata so the local assistant can open/read the source later when explicitly needed.
- 2026-05-16 clipboard update: when the desktop app opens or gains focus and the clipboard contains a screenshot/image, meaningful text/link, or document reference, SPA may show an independent modal dialog asking whether to save it to Inbox. The app must not silently place the prompt inside the Inbox page and must not save clipboard content automatically; insertion requires explicit user confirmation, should preserve source metadata, and should remember dismissed clipboard signatures to avoid repeated automatic prompts.
- 2026-05-22 clipboard target-hint update: the clipboard confirmation modal should include an optional target dropdown (`Lead/default`, `Follow-up`, `Badcase`, `Goodcase`, `Idea`, `Insight`). Confirming still saves to Inbox as a Lead. The dropdown stores the user's requested target type on the Lead so AI Compile can later use it as an instruction for structured conversion.
- 2026-05-23 paste-boundary correction: `Ctrl+V` / `Cmd+V` inside SPA must remain native paste for normal editing and must not read the clipboard, prevent default paste behavior, or open the clipboard capture modal. Automatic clipboard sensing is limited to app open/foreground transitions. During normal in-app use, clipboard-to-Inbox capture must require an explicit SPA action such as the visible Inbox Clipboard button.
- 2026-05-23 Merge Portal paste shortcut: when the user pastes a standalone Merge Portal route key in the Inbox new-lead text box, SPA should treat it as a setup handoff rather than a Lead. For the fixed shortcut format `merge-t-<domain>-<topic>-<member-id>`, SPA should navigate to Settings > Integrations > Merge Portal, prefill the route key, fetch Topic metadata, and let Save remain the explicit pair-acceptance step. This exception is limited to the Inbox capture text field and must not reintroduce global paste interception.
- 2026-05-16 clipboard judge update: when the user confirms saving clipboard content, SPA can call a configurable Brain/LLM `clipboard_judge` step before creating the Inbox Lead. The judge should generate a specific title and tags from the clipboard content; AI-generated titles use the display format `clipboard:<specific title>(from AI)`. If the Brain provider is unavailable or cannot judge the content, SPA should fall back to a conservative local `clipboard:<preview>` title and still preserve the user-confirmed capture.
- 2026-05-15 update: Chrome capture should support three web Lead sources: current webpage URL/bookmark, selected webpage text, and a specific image.
- Webpage URL Leads should preserve page URL, page title, frame URL when present, capture source, and capture time in metadata.
- Selected text Leads should preserve the selected text as raw content and store page URL/title plus selection length in metadata.
- Image Lead assets should be stored as durable local files under the SPA application-support asset area, initially `~/Library/Application Support/SPA/lead-assets/images/YYYY/MM/DD/`.
- Image Leads must preserve provenance in metadata, including source channel, original URL or filename, local stored path, mime type, byte size, hash, and capture time.
- Add a product configuration switch `auto_compile_new_leads` or equivalent. Default is `off`. When enabled, new Leads may automatically run AI Compile routing after creation; when disabled, users trigger AI Compile manually from Inbox.
- Auto AI Compile must be reviewable and reversible. It may create a draft artifact or compile proposal, but it must not silently push externally, create Topics, or overwrite human-reviewed artifacts.
- 2026-05-22 implementation guardrail: API/office-IM routed Leads should also respect the same auto-compile switch. When AI Compile selects a target type, the created artifact must receive the structured fields returned by Lead Distribution Compile, not only a type label.
- 2026-05-22 agent API update: Codex/Claude/MCP-style capture routes may pass `requested_target_type`; SPA stores it on the Lead as user intent and does not skip the Inbox/review path.
- 2026-05-23 superseding insight guardrail: Insight artifacts do not require Topic before save. If no existing Topic is matched or selected, AI Compile should still preserve the key finding and leave Topic blank for later assignment.
- Chrome web capture should be implemented through a Chrome Extension because Chrome does not reliably expose image context-menu objects to macOS Services. The extension should add context-menu items for `Save page to SPA`, `Save selected text to SPA`, and `Send image to SPA`, and call the local SPA API with source provenance.
- macOS Services/Quick Actions should remain a fallback path for Finder image files and selected image URLs. The first version may use Automator/Services workflows that call the SPA CLI/API; a future packaged version can replace this with a native AppKit service provider if needed.
- MemoryEntry represents confirmed reusable knowledge. It should be created after triage, review, or explicit user confirmation.
- Raw lead content must be preserved.
- Unassigned or not-yet-classified project association must be represented as empty, null, or undefined; it must not be stored as an `Inbox` project assignment.
- Confirmed memory entries should be searchable by project, topic, type, status, text, and date range.
- 2026-05-23 archive direction: Archive should behave like a local Obsidian-style vault, not only a DB status filter. The user chooses a local archive repository directory. Each archive action writes a Markdown file into that repository using the archive action date in the user's local timezone.
- Archive repository directories should be organized as three levels: year -> month -> week range. The week range is Monday through Sunday in local time. For example, an item archived on May 23, 2026 belongs under a week representing May 18 through May 24, 2026, such as `2026/May/2026-05-18_to_2026-05-24/`.
- Archive files should optimize for future human retrieval, not perfect application restore. SPA should still mark the source object as archived so it disappears from active views, but V0 does not need to reconstruct the exact original object from the Markdown file.
- Archived Markdown should include a readable title, source text or summary, original object type/id, source/provenance references, archive timestamp, and structured fields represented as Markdown/frontmatter tags where practical.
- Non-text or large attachments should not be embedded directly in Markdown as base64 by default. Archive should copy or reference attachment files in an adjacent assets folder and link them from the Markdown with relative paths. The Markdown remains the index and human-readable description.
- 2026-05-23 implementation direction: Archive must expose a shared product-internal communication contract, not one-off page logic. Current and future SPA modules should call a common archive action with `object_type`, `object_id`, optional reason, and optional vault override. V0 object types are Lead, Thread artifact, MemoryEntry, Whiteboard, and Weekly Report. The shared action writes Markdown/assets, records an `ArchiveRecord`, and marks status-bearing objects as archived where the source model supports it.
- 2026-05-24 configuration update: Archive vault setup should provide a native directory picker in the desktop shell. Manual path entry remains useful for Web/dev fallback, but a packaged Wails app should let the user browse and select the local repository directory.
- 2026-05-24 UX correction: when the Archive vault is not configured, the missing-vault warning itself should expose a visible directory-selection action so the user does not need to search for the browser/picker control inside the setup form.

Acceptance criteria:

- Inbox capture creates a lead, not a fake `Inbox` project entry.
- Browser/Finder image capture creates an Inbox Lead with modality `image` and a local image asset file.
- Chrome page capture creates an Inbox Lead with modality `webpage`.
- Chrome selected-text capture creates an Inbox Lead with modality `text`.
- Chrome image right-click capture shows a `Send image to SPA` menu item when the local unpacked extension is installed.
- The Inbox UI can show an image Lead preview and preserve the raw source metadata for later AI processing.
- `POST /entries` remains available for confirmed memory creation and compatibility.
- `POST /leads/image` accepts an image URL, local file path, or base64 image content and creates an image Lead.
- `GET /entries` supports filters for project, topic, type, status, text, and date.
- `PATCH /entries/:id` updates mutable entry fields.
- CLI capture can save a lead or confirmed memory entry depending on command semantics.
- `POST /archive` accepts a shared archive request and returns the Markdown path, asset paths, skipped asset notes, and archive record.
- Lead, Thread, MemoryEntry, Whiteboard, and Weekly Report surfaces can expose Archive actions through the shared archive contract.

### Mobile IM Lead Capture

2026-05-13 requirement:

- SPA should support mobile-office capture from one or more IM channels so the user can send a message from a phone and have SPA create a Lead.
- IM capture should be channel-agnostic: each connector must normalize incoming messages into the existing `POST /leads` model instead of creating a separate IM-specific object.
- Recommended first connector is Feishu/Lark when the user's work context already uses Feishu/Lark, because it supports mobile chat, bot conversations, message receive events, and enterprise identity.
- Recommended solo/personal fallback is Telegram Bot when network access allows it, because the desktop SPA can poll bot updates without requiring a public inbound URL.
- WeCom, Slack, DingTalk, and WhatsApp Business should be treated as later connectors for specific ecosystems rather than the default first integration.
- Each inbound IM lead should preserve channel, sender identity when available, conversation or chat id, message id, timestamp, text, attachment metadata, and original payload reference in Lead metadata.
- Duplicate delivery from IM platforms must be deduplicated by channel plus message id before creating a lead.
- SPA should acknowledge successful capture back to the originating IM channel when the channel supports replies.
- IM connectors must not require users to manually classify project, topic, or entry type at capture time; Brain triage should infer these later and preserve uncertainty as gaps.
- Local-first deployments should prefer connector modes that do not require exposing the user's Mac on a public HTTPS endpoint when a platform supports long polling or outbound long connections.

2026-05-14 update:

- IM connectors are not only capture pipes; they are remote Agent entry points that may support lightweight chat, clarification, and command handling before materializing a Lead.
- Each connector should declare its default interaction mode, such as `chat`, `capture`, or `command_only`.
- When a connector supports chat, ordinary direct messages should go through the Chat/Brain path first. Explicit commands such as `/lead <text>` should create Leads.
- Chat from an IM can still become capture: the assistant may ask a clarifying question, summarize the user's intent, and then create a Lead when the user explicitly asks or uses a capture command.
- IM connector configuration belongs under Agent > Integrations, not inside Brain model configuration.
- Future office IMs should reuse the same connector model so Telegram, Feishu/Lark, WeCom, Slack, DingTalk, WhatsApp Business, and similar channels share setup, health, permissions, and routing concepts.
- 2026-05-23 connector expansion decision: "same connector model" means one provider-specific Connector adapter per platform, not a single ever-growing office-IM branch. The provider-neutral office IM intake endpoint is only a relay contract; platform-specific setup, auth, reply, command, read-plan, and health behavior belongs in adapters such as `telegram`, `seatalk`, `wecom`, `dingtalk`, `feishu`, `qq-bot`, or `wechat-official-account`.
- 2026-05-17 office IM API update: SPA should reserve a provider-neutral local intake endpoint for SeaTalk-like company office IMs. `POST /integrations/office-im/messages` accepts normalized provider, workspace, conversation, sender, message, attachment, route, project/topic hint, raw payload, and dedupe fields, then stores an `InboundMessage` and optionally routes it into a Lead.
- Office IM intake should produce Lead sources in the form `im:<provider>`, for example `im:seatalk`, while preserving provider-specific payloads inside metadata so future connector-specific signature, OAuth, reply, and setup flows can be added without changing the core capture contract.
- 2026-05-23 Integration UI correction: the current Integrations module should focus on connector setup and health, such as Telegram and SeaTalk settings. A general "recent inbound messages" section is not needed as a user-facing Integration setting; inbound records are an internal routing/audit layer and should surface only where they explain a concrete Lead, connector-specific health issue, diagnostics view, or future debug/log panel.
- 2026-05-23 Integration navigation update: Settings > Integrations should teach the user that every SPA external linkage is configured from one place. The Integrations page should expose an internal second-level connector rail with entries for Telegram, SeaTalk, QQ Bot, Codex, Claude Code, Merge Portal, and Admin Portal. Implemented connectors show real settings and health; planned connectors may show stable setup entry points without pretending backend configuration already exists.
- 2026-05-23 Merge Portal pairing update: the Merge Portal integration page should use a single route-key pairing flow. The user enters a `push_route_key`, SPA calls the Merge Portal pair/preview contract, displays the returned Topic Group metadata, and only persists the pair after the user clicks Save. Saving means the user accepts the pair; SPA stores the route key on the matching local Topic routing key and creates the local Topic if it does not already exist.
- 2026-05-23 QQ Bot relay decision: SPA should add QQ through the official QQ Open Platform Bot path, not through personal-account scraping. The default product path is team relay mode: one organization-owned QQ Bot sends events to Admin Portal QQ Relay, employees receive route keys and pull secrets, and each local SPA polls the relay outbound before normalizing events into `InboundMessage -> Lead`. Developer Bot mode can keep AppID/AppSecret credential testing and local `/integrations/qq-bot/events` intake for local testing, but ordinary employees should not need to register their own QQ Bot.
- 2026-05-23 SeaTalk connector scope update: SeaTalk should be one connector with multiple explicit intake modes, not only the current Later sync. V0 settings must separate `Later`, configured group subscriptions, and bot message subscriptions. Group subscriptions require an explicit conversation id/name and capture policy; bot subscriptions require a bot id or conversation id and may require a shared secret. All subscribed events normalize through `InboundMessage -> Lead` with source `im:seatalk`, while a generic recent-inbound list remains outside normal Integration settings.
- 2026-05-23 SeaTalk Integration UI update: the SeaTalk connector page should make the three intake modes visible as status cards rather than burying them in a flat form. The top of the page should show Later, Groups, and Bots with each mode's readiness/count signal, and clicking a card switches into that mode's configuration.

2026-05-22 SeaTalk Explorer research update:

- SPA should evaluate a local-only `SeaTalk Explorer` connector as a second office IM mode alongside pushed/relayed `office-im` intake. The pushed endpoint remains for explicit incoming messages; SeaTalk Explorer is for user-initiated read-only search, catch-up, mention review, pinned-message lookup, activity analysis, and selective capture from the SeaTalk data already present on the user's Mac.
- SeaTalk Explorer must be read-only. It must not send messages, mark messages read, alter pins, sync to SeaTalk, delete messages, mutate SeaTalk databases, or run a background crawler.
- SeaTalk Explorer should be discoverable from Integrations when local SeaTalk data exists, but the first actual query must be consent-gated and explain the local-only read scope. This is intentionally stricter than a silent default-on connector because office IM history is high-sensitivity enterprise data.
- Query results should be ephemeral by default. SPA may store connector settings, health state, and user-approved captures, but it must not mirror the full SeaTalk message database.
- User-approved SeaTalk captures should enter Inbox as Leads with source `im:seatalk-local` or an equivalent local-source value, preserving conversation name, sender, message timestamp, message/pin/mention type, local provenance ids, and capture query metadata.
- SeaTalk Explorer should expose high-level capabilities before raw SQL: conversation search, message full-text search, mention query, pinned-message query, conversation catch-up, and conversation activity. A read-only SQL escape hatch may exist only for trusted local debugging and should be disabled by default.
- Technical spike evidence from 2026-05-22: local SeaTalk Mac data includes `main_<local_user_id>.sqlite` and `search_<local_user_id>.sqlite` style files plus IndexedDB/LevelDB stores, but the sqlite files are not plain `sqlite3` databases and the app bundle includes `better-sqlite3-multiple-ciphers`. Direct read access therefore requires a feasibility spike and must not assume unencrypted SQLite.
- If direct local database access is blocked by encryption, policy, or schema drift, SPA should fall back to the existing office IM relay endpoint, user-approved export/import, or other authorized connector modes rather than bypassing SeaTalk protections.
- 2026-05-22 Later watcher update: SPA should prioritize `SeaTalk Later Inbox Sync` as the first productized SeaTalk slice. Later items are user-curated signals, so they can be synced to Inbox more safely than broad message history when the connector is enabled.
- SeaTalk Later sync should default to hourly polling. The minimum configurable interval should be no lower than 15 minutes for dogfood/debug, and repeated failures should trigger exponential backoff.
- On first enable, existing Later items should be seeded as already seen by default to avoid flooding Inbox. A separate explicit import/backfill action may import existing Later items.
- Each new Later item should create or reuse an `InboundMessage` with source `im:seatalk-later` and then route to a Lead. Dedupe should include user id, chat type, chat id, message id, and Later version rather than message id alone.
- Later Lead metadata should preserve chat type/name/id, sender id/name, sent time, message id, root message id, sequence, Later version, quote/root/thread context when available, links, detected time, and connector version.
- The Later connector should be split into reference discovery and message hydration. If discovery succeeds but hydration fails, SPA should report connector health clearly and avoid creating low-quality Leads unless the user explicitly requests diagnostic import.
- 2026-05-22 hydration update: when a SeaTalk SQLite helper path is configured and verified, manual historical sync should revisit existing routed Later refs and replace placeholder/ref-only Lead content with full message body plus structured message metadata. This prevents stale "message text was not hydrated yet" Leads after the helper becomes available.
- 2026-05-23 safety update: launching `/Applications/SeaTalk.app/Contents/MacOS/SeaTalk` with `ELECTRON_RUN_AS_NODE=1` to hydrate SQLite content is an experimental spike path only and must not be enabled by default. Dogfood showed it may trigger SeaTalk session/logout protection. Production SeaTalk hydration should prefer supported SeaTalk/bot/relay APIs or an independent read-only SQLite cipher reader over copied database snapshots that does not start the SeaTalk application binary. Current implementation keeps this helper disabled by default and requires `SPA_ENABLE_EXPERIMENTAL_SEATALK_APP_HELPER=1` for local developer-only use.
- 2026-05-23 performance review: do not copy the full SeaTalk chat SQLite database as part of routine sync. Local evidence shows the SeaTalk application-support folder can be multi-GB, with main chat databases around GB scale while the Later IndexedDB profile is much smaller. Copying small IndexedDB/metadata stores may be acceptable; copying `main_<user>.sqlite` or `search_<user>.sqlite` per sync is not acceptable for default behavior.
- Independent local readers should prefer short-lived read-only queries against bounded group/time/message-id ranges, with `query_only` semantics and no checkpoint/vacuum/write pragmas. If a consistent snapshot is required, use an explicit, user-visible diagnostic/export mode or an OS-level copy-on-write/SQLite-backup strategy only after measuring cost; never silently clone GB-scale chat files on every sync.
- Performance monitoring is a product requirement for SeaTalk Later sync. SPA should record scan duration, copied profile size, refs scanned, Leads created, child-process timeouts, consecutive failures, and last successful sync time.
- Performance alerts should surface in Integrations when a scan exceeds 30 seconds, fails twice consecutively, creates more than 50 Leads in one scan, has no successful sync for more than 24 hours, or leaves Chrome/SeaTalk helper child processes past timeout. Critical thresholds should disable or back off auto-sync until the user reviews the connector.

2026-05-23 SeaTalk Group Tracking update:

- SPA should add an explicit opt-in `SeaTalk Group Tracking` mode for high-value discussion groups. This is different from SeaTalk Later: Later captures user-marked individual messages, while Group Tracking lets the user choose a group and manually sync a bounded conversation window for AI context organization.
- SeaTalk group subscription is the lightweight event-driven counterpart to Group Tracking. A subscription can capture all messages, mentions, pinned messages, or keyword-matching messages from one configured group and route matching events directly into Inbox; full digest/catch-up flows still belong to bounded Group Tracking sync.
- SeaTalk bot message subscription is a connector intake for messages delivered by an authorized SeaTalk bot or relay. It should be independently configurable from Later and group tracking, support optional shared-secret verification, dedupe by bot/conversation/message id, and route accepted messages into Inbox as `im:seatalk` Leads.
- Group Tracking trigger mode is orthogonal to sync performance. Manual sync, scheduled sync, and future watch rules must all enqueue the same bounded sync job and use the same high-performance reader, cursor, resource budgets, cancellation, and health reporting. Manual trigger may be the first UI entry for consent and dogfood clarity, but it must not be treated as the performance solution.
- Scheduling belongs to SPA's task management module. Each tracked group can later define a disabled-by-default schedule, but the scheduler must only decide when to run the shared sync job; it must not use a different data path, copy strategy, or unbounded scan.
- Group Tracking implementation must avoid mechanisms that can perturb the live SeaTalk login session. Do not launch a second SeaTalk app runtime for routine sync. Prefer one of these ingestion paths in order: official SeaTalk/bot relay when available, trusted local relay from another approved client, independent read-only local DB snapshot reader, and only then a clearly labeled experimental helper.
- SeaTalk sync configuration must be compiled into a read plan before touching SeaTalk data. The plan decides which source to read, such as Later metadata, a specific group conversation, pinned messages, mentions, or search index; which ids and cursors constrain the query; which columns are needed; and what limits apply. The engine must not perform broad reads and then filter in SPA memory when a narrower source/table/index query is available.
- Later sync is a specialized read plan: read the small Later metadata store to obtain user-curated message refs, then hydrate only those specific message ids. Group Tracking is a separate read plan: read only configured group ids and bounded cursor/time windows. These plans should share scheduling/health infrastructure but not force the same data scan shape.
- Group Tracking must be incremental and bounded. Store a per-group cursor such as last message timestamp/id/sequence and query only messages after that cursor or within the selected time window. First sync must require a user-selected window and hard message cap rather than scanning the full group history.
- A tracked group configuration should include readable group name, stable SeaTalk group id, optional Topic binding to an existing configured Topic, default sync window, last synced message cursor or timestamp, max messages per sync, capture policy, and AI prompt profile.
- The first useful output of a group sync is a `SeaTalk Context Digest`, not raw message mirroring. The digest should identify decisions/conclusions, follow-up items, blockers, open questions, useful knowledge snippets, links/files mentioned, and possible Codex/AI continuation questions.
- The user should be able to review a digest and selectively save items into Inbox as Leads or directly draft follow-up artifacts. Default behavior should not auto-create many Leads from a noisy group unless the user enables an explicit rule.
- Group sync should preserve provenance for generated items: group name/id, message time range, sender names, source message ids, sync run id, prompt version, and whether the item came from a decision, follow-up, open question, or knowledge snippet.
- Group Tracking should support a continuation workflow: a conclusion or open question from the digest can become a Codex/AI prompt with the relevant bounded SeaTalk context attached, so the user can continue reasoning with an agent without manually copying chat history.
- Raw message storage should be minimized. SPA may keep small source snippets needed for provenance and review, but should not maintain a full SeaTalk group mirror unless a future explicit archival mode is designed.
- Performance limits should be stricter than Later: each group sync should cap message count, context tokens, helper query duration, and AI compile duration; large groups should ask the user to narrow the time window or keyword scope before processing.
- V0 performance defaults should be conservative regardless of trigger source: one SeaTalk reader job at a time by default, queued group syncs in SPA task management, default window 24 hours, default max 200 messages, hard cap 500 messages, no routine DB copy over 50 MB, warning above 10 seconds, hard timeout around 30 seconds, and visible cancellation/backoff in the UI.
- Health and performance alerts should surface per tracked group, including slow DB read, excessive message volume, hydration failures, prompt/context overflow, repeated sync failures, and no successful sync since the last requested run.

Acceptance criteria:

- Sending a text message to a configured IM bot creates one Lead in Inbox with source `im:<channel>`.
- 2026-05-14 update: for chat-default connectors, sending an ordinary direct message returns a chat response; sending `/lead <text>` creates one Lead in Inbox with source `im:<channel>`.
- Re-sending or re-delivering the same IM event does not create duplicate leads.
- Lead metadata stores enough source information to trace the Lead back to the IM message.
- SPA can run the existing lead processing pipeline on IM-created leads without a separate workflow.
- If the IM connector is disconnected or credentials are incomplete, SPA shows a clear setup or sync error and does not silently drop messages.
- A trusted local office IM relay can post a normalized SeaTalk/Feishu/Slack-style message to `POST /integrations/office-im/messages`; capture-mode messages create exactly one Inbox Lead, while `auto_route: false` stores the inbound message for later routing.
- If SeaTalk Explorer is enabled and readable, a user can ask for bounded local SeaTalk context such as unread important conversations, @me mentions, pinned messages, group catch-up, or message search without copy-pasting from SeaTalk.
- SeaTalk Explorer results can be explicitly saved into Inbox as Leads and then processed by the same AI Compile flow as other capture sources.
- With SeaTalk Later sync enabled, SPA checks for new Later items roughly once per hour, creates no duplicates across repeated scans, and shows last sync time, scanned count, created count, duration, and any warning in Integrations.
- If a Later scan is slow, repeatedly failing, stale, or unexpectedly large, SPA surfaces a visible performance/health alert instead of silently continuing.
- A user can configure a SeaTalk group subscription or bot subscription from Agent > Integrations > SeaTalk, then an authorized event for that configured group/bot creates one deduped Inbox Lead with source `im:seatalk`.
- A user can add a SeaTalk group to Group Tracking, manually trigger a bounded sync, review a context digest, and save selected follow-up items or conclusions into Inbox/Artifacts with source provenance.
- Group Tracking does not silently store or summarize all messages from all groups; it only processes explicitly tracked groups and bounded sync windows.
- Codex should provide a reusable global `seatalk-sync` skill so any Codex project/session can recognize SeaTalk requests, choose the safest bounded read/capture target, call local SPA SeaTalk APIs, and avoid broad local database reads or SeaTalk.app session side effects.

### Telegram Bot Lead Capture

2026-05-13 requirement:

- Telegram should be the first mobile IM connector implemented for SPA.
- Telegram capture should use Bot API `getUpdates` for the first version so a local-first desktop SPA does not need a public HTTPS webhook endpoint.
- 2026-05-23 scheduled-task correction: desktop Telegram background sync should run as bounded `telegram.sync` task cycles rather than an always-running custom poller. Scheduled cycles use short `getUpdates` calls (`timeout=0`), a small per-cycle update limit, single attempt, and the same handler as manual Sync. Failure skips the current cycle and leaves diagnostics/task results for later review.
- Telegram webhook mode may be added later for always-on server deployments, but it is not required for the first desktop version.
- Telegram connector configuration lives under Agent > Integrations. Brain focuses on model/provider and prompt behavior, not external channel setup.
- Telegram connector settings must include enabled state, bot token, bot username or identity from `getMe`, allowed users or chats, poll interval, long-poll timeout, auto-acknowledgement toggle, last sync status, and last error.
- Bot token must be stored as a secret and masked in public API/UI responses. It must never be written into Lead metadata, logs, or chat replies.
- The setup UI should support testing the bot token, generating a one-time pairing code, and binding the first Telegram private chat that sends `/start <pairing_code>`.
- Default access policy should accept messages only from paired private chats. Group chat capture should be disabled by default and, if enabled later, should require explicit allowlisting and either `/lead` command usage or bot mention.
- 2026-05-14 direction: Telegram should eventually become a chat-default connector. Ordinary paired private-chat messages should call SPA Chat/Brain and reply in Telegram, while explicit `/lead <text>` messages create Leads with source `im:telegram`.
- 2026-05-22 readiness update: current Telegram V0 is capture-first so the phone-to-Inbox loop is useful immediately. Ordinary paired private-chat text creates an Inbox Lead. Targeted commands `/lead`, `/idea`, `/badcase`, `/goodcase`, `/followup`, and `/insight` create Leads with `requested_target_type` metadata for AI Compile. Legacy `/verification` may remain as a compatibility alias. Chat-default Telegram replies remain a later mode, not part of the current ready path.
- 2026-05-23 mobile-payload capture correction: Telegram messages from paired private chats must create Inbox Leads even when they have no caption or text. Photo messages should download the Telegram file into local `lead-assets/images`, store `LeadImageAsset` metadata on the Lead, and display the image in Lead detail. If an older Lead only has photo metadata and no stored file id/path, the UI should show a metadata-only notice rather than an empty image area.
- 2026-05-23 image triage correction: when Telegram or any Inbox source creates an image Lead with a local asset, Run Triage / AI Compile must send the image to the active vision-capable Brain provider, generate a concrete visual description and business meaning, and use those fields for artifact descriptions and classification. Generic capture placeholders such as `Captured photo from telegram` must be treated as provenance, not as semantic content.
- The connector should support basic commands:
  - `/start <pairing_code>` to pair the chat.
  - `/help` to explain capture behavior.
  - `/status` to confirm whether SPA is connected.
  - `/lead <text>` as an explicit capture form.
  - `/idea <text>`, `/badcase <text>`, `/goodcase <text>`, `/followup <text>`, and `/insight <text>` as explicit compile-target capture forms.
  - Future mode: `/chat <text>` or ordinary private-chat text to ask SPA Chat when Telegram chat-default behavior is implemented.
- Lead metadata for Telegram messages should include update id, message id, message date, chat id, chat type, sender id, sender username or display name when available, command used, media type, caption presence, and connector version.
- Lead metadata should include `requested_target_type` when the sender uses a targeted command so the Inbox AI Compile step can transform the raw Lead into the correct artifact structure.
- When product settings enable automatic Lead AI processing, Telegram-created Leads should go through the same AI Compile path as UI, API, MCP, clipboard, and other inbound Leads.
- Telegram events must be deduplicated by `update_id` and by chat id plus message id before creating a Lead.
- The connector should persist the last processed `update_id` so restarts continue from the correct offset.
- SPA should send a short acknowledgement via `sendMessage` after successful capture when auto-acknowledgement is enabled.
- If a Telegram webhook is already configured for the bot, SPA should detect this during setup and explain the long-polling conflict. A user-initiated manual Sync may clear Telegram's webhook without dropping pending updates, then retry long polling; background polling must not silently clear webhooks.
- If SPA has been offline long enough that Telegram may no longer retain updates, the UI should show a stale-sync warning rather than implying all mobile messages were captured.
- Telegram scheduled sync interval should default to 60 seconds and reject sub-minute intervals in V0 to avoid excessive task records, local API churn, and unnecessary Bot API calls. Manual Sync remains available for immediate capture.

Acceptance criteria:

- User can open Brain > Integrations > Telegram, paste a BotFather token, test it, pair a private chat, and enable capture.
- 2026-05-14 update: user can open Agent > Integrations > Telegram, paste a BotFather token, test it, pair a private chat, choose interaction defaults, and enable the connector.
- Sending a Telegram direct message to the paired bot creates exactly one Inbox Lead with source `im:telegram`.
- Sending a Telegram photo-only direct message to the paired bot creates exactly one Inbox Lead with source `im:telegram` and media provenance.
- A newly received Telegram photo Lead displays the downloaded local image in Lead detail and preserves the local image asset path in Lead metadata without storing the bot token in the asset URL.
- Sending a paired Telegram private message with a user-origin payload that SPA does not yet structurally understand still creates exactly one Inbox Lead with source `im:telegram` and provenance metadata, rather than being marked ignored.
- 2026-05-14 future update: sending a Telegram direct message to the paired bot should return a SPA Chat response by default after Telegram chat-default mode exists; `/lead <text>` creates exactly one Inbox Lead with source `im:telegram`.
- 2026-05-22 V0 acceptance: sending a Telegram direct message to the paired bot creates exactly one Inbox Lead and, if auto Lead AI processing is enabled, routes it into AI Compile automatically.
- Sending `/lead follow up with buyer about renewal risk` creates a Lead whose raw content is `follow up with buyer about renewal risk`, not the command wrapper.
- Sending `/idea improve topic merge review` creates a Lead whose raw content is `improve topic merge review` and whose metadata includes `requested_target_type: "idea"`.
- Sending `/badcase`, `/goodcase`, `/followup`, or `/insight` follows the same raw-content and requested-target behavior.
- Acknowledgement message confirms capture without exposing internal IDs unless the UI design intentionally includes a short trace id.
- Duplicate Telegram update delivery does not create duplicate Leads.
- Disabling the Telegram connector stops polling without deleting existing Leads or pairing configuration.

2026-05-13 implementation:

- SPA exposes Telegram integration APIs at `/integrations/telegram/config`, `/integrations/telegram/status`, `/integrations/telegram/test`, `/integrations/telegram/pairing-code`, and `/integrations/telegram/sync`.
- Manual and scheduled Telegram syncs create `telegram.sync` task records with trigger source `manual` or `schedule`, preserving result, error, duration, and skip/warning metadata for later diagnostics and proactive suggestions.
- Telegram configuration, paired chats, pairing codes, and processed update ids are persisted in SQLite.
- The core service starts or stops a Telegram scheduled-sync worker according to saved connector configuration.
- Brain includes an Integration section for Telegram token setup, pairing code generation, manual sync, status, and paired chat visibility.

### Inbox Feature And Lead Processing

Requirements:

- Inbox remains a user-facing feature because users understand it as the place to handle newly captured and pending work.
- Inbox must not be stored as a project, project name, topic, or durable business classification.
- Raw or uncertain information should appear in Inbox as a lead before becoming durable knowledge.
- Leads must support source, raw content, summary, status, knowledge tags, classification tags, and metadata.
- Lead statuses are `inbox`, `triaged`, `threaded`, `merged`, and `archived`.
- Inbox should show active leads and support queue filters by source, status, priority, tags, and text when useful.
- Inbox should expose processing actions such as run pipeline, approve proposal, create memory, create thread, ask follow-up, archive, or dismiss.
- 2026-05-16 UI update: Inbox should borrow Gmail's dense inbox pattern for lead browsing: a clean row-based queue with light separators, compact source/status/date metadata, one-line title/preview text, and minimal chips. The left "sender" column should abstract the lead source into user-readable origins such as Codex, SeaTalk or other office IM, Clipboard, Chrome, Mac, Agent API, MCP, or Me/manual. Avoid card-heavy lead rows or large thumbnails in the queue; rich previews and pipeline details belong in a focused detail view after the user opens a lead.
- 2026-05-16 UI update: Inbox must not keep the New Lead capture form or pipeline summary permanently above the queue. Put a compact `New lead / note` action in the top bar; clicking it opens a dedicated creation page, then returns to the Inbox queue after save or cancel. This keeps the Inbox default state focused on reviewing and processing incoming items.
- 2026-05-16 list-first update: Inbox default state must prioritize seeing more leads at once. It should use an uninterrupted full-width list rather than a permanent right-side detail panel. Clicking a lead opens a dedicated lead detail page with a clear top `Back to Inbox` action; returning preserves the list browsing context. This supersedes the earlier split list/detail pane direction for the default Inbox experience.
- Running triage/pipeline should materialize eligible leads into artifact proposals such as idea, follow-up, badcase, goodcase, or verification. A visible `triaged` status alone is not enough if the lead contains an actionable idea or missing-context signal.
- 2026-05-23 image triage update: image Leads with a stored local asset must be visually understood during triage before classification. The resulting artifact should explain what the image shows and why it matters; if no local asset or vision-capable provider is available, SPA should say that image understanding is unavailable rather than presenting source placeholder text as the description.
- 2026-05-16 update: when a Lead is processed and no specific proposal is detected, SPA must not leave it as an invisible or untyped triage result. The default materialized artifact was historically a neutral `Note`, especially for webpages, images, selected text, references, documents, and other captured source material.
- 2026-05-23 superseding update: fallback or missing-context lead materialization should now prefer Follow-up when it needs user action, and neutral Notes only when it is durable source material without an action.
- 2026-05-15 Slice B/C update: Inbox lead detail must expose actual knowledge/classification tags, existing thread proposals created from the lead, and an explicit reason when no artifact/proposal exists yet.

Acceptance criteria:

- `POST /leads` creates a lead.
- `GET /leads` lists leads with status, source, project, text, and limit filters.
- `PATCH /leads/:id` updates summary, source, status, tags, and metadata.
- `POST /leads/:id/process` runs the thread proposal step, avoids duplicate active threads for the same lead/type, marks the lead `threaded` when proposals exist, and otherwise creates or reuses a default Note entry and marks the lead `merged`.
- Lead detail shows active thread proposals or generated Note artifacts for the same lead and keeps the no-artifact state visible instead of hiding it behind status text.
- Default Inbox browsing shows a full-width list without a persistent right-side detail panel; selecting a lead opens a detail page with a top return-to-list action.
- Projects list and project stats never show Inbox as a project.
- The former generic dashboard count endpoint should stay removed unless a future metric has a clear user job, semantic owner, and performance budget.

### Chat Assistant

2026-05-13 requirement:

- SPA must provide a dedicated Chat page because the product is the user's assistant, not only a memory CRUD surface.
- Chat must use the active Brain large-model provider configured in the Brain page.
- Each chat request should package the most recent 30 days of local knowledge as model context.
- Local knowledge context should include recent leads, threads, confirmed memory entries, and weekly reports when available.
- Chat should support knowledge search, knowledge summary, knowledge prompting, knowledge discovery, and follow-up thinking.
- Chat responses should combine local knowledge plus Brain reasoning, while keeping missing evidence and speculation visible.
- Chat should help the user manage knowledge, find knowledge, discover connections, and extend thinking into next questions or actions.
- 2026-05-13 update: Chat must be a pure conversation interface, not a list/detail knowledge browser. Internal data model terms such as `entry` or `MemoryEntry` must not appear in the Chat page UI.
- 2026-05-16 update: Agent Chat must preserve the most recent 200 desktop chat messages locally so switching away, reopening Agent Chat, or refreshing the app does not start from an empty transcript.
- Chat request context sent to the Brain provider can remain capped to the most recent turns supported by the API, initially 20 messages, while the UI transcript stores the recent 200 messages for continuity.

Acceptance criteria:

- The primary navigation includes a Chat page.
- Chat page uses a full conversation layout with message history, empty-state suggestions, mode shortcuts, and a bottom composer.
- Chat page does not show dashboard metrics, object lists, object detail panes, or `Select an entry` fallbacks.
- Reopening Agent Chat restores the latest desktop chat transcript up to 200 messages.
- `POST /chat` accepts a user message and optional conversation history.
- `POST /chat` selects the active or configured Brain provider and fails clearly if provider settings are incomplete.
- `POST /chat` sends a chat assistant prompt plus recent local knowledge context to the LLM.
- Chat UI exposes modes for ask, search, summarize, and discover.
- The UI may show lightweight source counts or citations within assistant replies, but must not use a persistent right-side context panel by default.

### Threads

Requirements:

- Leads can be processed into typed thread-derived artifacts.
- Thread-derived product types are `lead`, `follow_up`, `badcase`, `goodcase`, `idea`, and `verification`.
- Thread statuses are `open`, `in_review`, `merged`, and `archived`.
- `follow_up` replaces the generic Note direction for fallback notes, lightweight knowledge points, ordinary todo-like messages, and later reminder-oriented follow-up work. V0 should foreground title, note, optional next action, optional due date, and status.
- `badcase` should be a compact negative-case card with title, what happened, why it matters, optional lesson/next action, status, and source trace. Detailed cause analysis can stay in the natural-language body or Trace rather than separate default fields.
- `goodcase` should be a compact positive-case card with title, what worked, why it matters, optional reusable hint, status, and source trace. Evidence and constraints can stay in the natural-language body or Trace rather than separate default fields.
- Idea threads should be compact idea cards with title, idea, why it matters, optional next action, optional matched Topic, source trace, and status.
- Idea detail pages should not duplicate title as both page heading and form field. The bold heading is the editable title; status should be a compact control in the header rather than a dominant first form row.
- Idea detail pages should first show the original source material: raw user text for text leads, and the captured image/screenshot for image leads.
- Idea Topic assignment should be visible and editable as a dropdown over configured Topics only. Changing Topic updates the thread's classification/matched Topic tags; it must not create a new Topic.
- Idea detail pages should include a SPA Compile block. For image-origin ideas, Brain should first summarize what the image is about internally or in Trace, then produce a compact idea card rather than a large critique/suggestion worksheet.
- 2026-05-22 update, superseded on 2026-05-25: Idea detail still transforms source fragments into clearer idea artifacts, but the default page should stay lightweight: source/trace summary, idea, why it matters, optional next action, optional Topic, and status. Deeper critique, assumptions, risks, or validation thinking should happen through Agent/Codex follow-up when the user asks.
- The default action after idea compile is human review and refinement, not automatic push. SPA may recommend one concise next action, but any external push or report inclusion requires explicit user confirmation.
- `verification` threads are presented as Insights and should preserve title, finding, reason, optional Topic, status, and source trace. Insight can be saved without an existing Topic.
- Badcase, goodcase, and idea detail pages should be able to start an Insight create flow with AI-suggested key finding content. The user reviews and edits before save.
- If a generated or manually edited artifact is in the wrong type, the detail page should support `Convert to...` or `Recompile as...`. The target create form should initialize from the original raw Lead, current artifact content, user instruction, target schema, and existing configured Topics.
- Threads must remain editable after generation.

Acceptance criteria:

- `POST /leads/:id/process` or its AI Compile successor turns a lead into a reviewable follow-up, badcase, goodcase, idea, or insight draft.
- `GET /threads` supports type, status, lead id, project, and text filters.
- `PATCH /threads/:id` updates title, description, problem, question, answer, status, tags, and metadata.
- `POST /threads/:id/compile` runs the `idea_compile` Brain skill for idea threads, stores the result in thread metadata, and may update the thread title when the current title is generic or the user explicitly recompiles.
- Idea compile output contains at minimum source understanding when needed, structured reading, polished wording, Topic relationship, critique, suggestions, affirmations, and recommended next actions.
- Compiling an idea through UI, HTTP, MCP, CLI, or skill-originated flows must use the same AI Compile behavior and must not create new Topics.
- Follow-up, badcase, goodcase, idea, and insight tabs each provide list -> detail -> back-to-list behavior sorted newest first.
- Each type supports direct create from its own tab using a full create page.
- Creating a related artifact from another type's detail page may use a modal, but modal and full-page create share the same internal form logic and save/cancel behavior.
- Insight save does not fail when Topic is missing; Topic assignment remains optional but recommended for report compilation.
- Converting type A to type B opens a type B create flow instead of silently mutating the original artifact.

### Provenance And Durable Artifacts

2026-05-15 requirement:

- SPA should make artifact provenance visible before investing in decorative graph views.
- Every durable artifact should expose its source chain where available: source lead, pipeline run, agent proposal, human review, confirmed knowledge, and downstream report or PRD update.
- A structured Trace panel is the first required provenance UI. A visual graph can come later after source relationships are reliable.
- Weekly reports should show the confirmed knowledge and source leads used to generate the draft.
- Threads should show the lead or artifact that created or last updated them.
- Confirmed knowledge should preserve raw source text, source channel, review state, and project classification.
- 2026-05-15 Slice B/C update: Thread and confirmed knowledge detail panels should include a minimal Trace panel showing source lead/manual origin, source fields, tags/classification, and available proposal metadata.
- PRD updates should link back to the user requirement, prompt, or chat that produced the update.
- Durable artifacts should be exportable as readable files. Markdown is the preferred long-term readable format; DOCX is required where the user's reporting workflow needs it.
- Future Project export should produce a readable Markdown folder that can be browsed without SPA running.
- 2026-05-15 update: before a full Markdown mirror exists, SPA should provide a project-level weekly Markdown export bundle/API so a Project's reports can be downloaded as durable readable content.
- Future Obsidian bridge should be treated as interoperability, not as SPA's primary workflow.

Acceptance criteria:

- A user can open a thread, weekly report, or confirmed knowledge item and see what source material supports it.
- A weekly report can be exported as Markdown with enough metadata to identify Project, week, source knowledge, and status.
- SPA can later add a Markdown mirror or Obsidian vault export without changing the Lead -> Pipeline -> Artifact product model.

### Projects And Project Workspace

Project kinds:

- `project`
- `topic`
- `area`

Requirements:

- The user can create, update, and delete projects.
- 2026-05-20 update: the current user-facing label for this workspace concept should be `Topic`, not `Project`. Internal API/database names may remain `Project` temporarily, but navigation, creation, management, and empty states should say Topic so the product matches the topic-based work model.
- 2026-05-20 configured-topic correction: Topics are explicit workflow settings and must not be auto-created by AI compile, keyword inference, imported tags, classification tags, Lead processing, Thread processing, clipboard capture, IM capture, MCP/API capture, or report generation. These flows may only match existing configured Topics. Human users own Topic add/delete/rename from SPA management surfaces.
- Project descriptions should store scope, keywords, goals, related teams, and examples.
- Project descriptions are future classification context for Brain and local heuristics.
- Projects should become first-class workspaces, not only metadata rows.
- 2026-05-22 Topic workspace priority: the Topic page should be a knowledge-browsing and refinement workspace first, with report/merge readiness as a secondary but persistent layer. The default view should help the user scan Topic knowledge, follow-ups, badcases, goodcases, ideas, insights, decisions, and recent feedback; a report readiness area should summarize whether those materials can naturally become report content.
- Topic pages should expose the Topic's follow-ups, badcases, goodcases, ideas, and insights. Insights can be unassigned temporarily but become more useful when attached to a Topic for reporting.
- 2026-05-15 correction: Project workspace navigation must be based on user-facing jobs, not internal data tables. The preferred visible structure is a small set of understandable areas such as `Knowledge`, `Weekly Reports`, `Leads`, and `Settings/Access`. Internal concepts such as `Thread`, `AgentRun`, `PipelineRun`, and default `active` status should not appear as top-level tabs or badges until they are productized into clear user concepts.
- Project workspace is the preferred context for reviewing confirmed knowledge, unresolved gaps, generated reports, and access tokens.
- 2026-05-15 update: Project daily workspace should prioritize daily operations such as reviewing knowledge, processing leads/threads, and writing weekly reports. Project metadata editing, such as name, status, kind, and description, is a low-frequency settings task and must not occupy the default Project Overview.
- 2026-05-15 correction: normal project status, such as `active`, is a management property and should be visually silent by default. Only exceptional states such as paused, archived, disconnected, or blocked should be promoted in the Project workspace header.
- Weekly report creation belongs inside Project Reports and must not appear as a primary module.
- 2026-05-15 update: Project Reports must be an actionable project-scoped report workspace, not only a list. It should support week selection, knowledge-window selection, project template selection/import, project-scoped weekly generation, report import, report selection, editing, saving, AI review, report export, and project Markdown export.
- 2026-05-16 update: Each Project can configure Project/Topic routing keys. A key has a text key, label, kind (`project` or `topic`), match mode, enabled state, optional merge-up target key, and optional merge-trigger flag.
- Project/Topic keys are used by local capture and Lead creation as recognition hints: matching project keys should add Project classification context, matching topic keys should add topic/knowledge context, and all matches should be preserved in Lead metadata for later provenance and review.
- A merge-trigger key does not upload anything automatically. It marks the Lead or derived artifact as a local merge-candidate seed so later `MergeProposal` generation can suggest pushing it upward after redaction and explicit user approval.
- Project/Topic keys should be able to map local project/topic language to future cloud `TopicGroup` stable keys, including hierarchical keys such as `growth`, `growth.checkout`, and `growth.checkout.refunds`.
- 2026-05-16 push-route update: when a local Project/Topic is intended to push weekly reports, badcases, ideas, or merge proposals into Merge Portal, the user must save the exact `push_route_key` provided by the group, such as `merge-t-growth-checkout-mina`.
- The local `push_route_key` is the bridge between personal SPA and Merge Portal. Merge Portal owns route-key resolution into Topic Group and member identity; SPA stores the accepted route key and the Portal-returned metadata, and includes the route key on every future push payload from that Project/Topic.
- A `push_route_key` is a routing identifier, not an authentication secret. Pushing still requires explicit user approval and any configured connector/auth boundary; the route key only tells the portal where and under whose contribution the pushed material belongs.
- 2026-05-23 route-key pairing correction: users should not manually configure many Merge Portal fields in SPA. In Settings > Integrations > Merge Portal, route key is the primary input. Fetching the route key returns Portal-managed Topic metadata such as Topic Group key/name/level/parent/merge target/PIC/member/cadence/description. Save accepts that metadata and links or creates the corresponding local Topic.
- 2026-05-23 shortcut route format: Merge Portal distributes human-transferable route keys using the fixed prefix format `merge-t-<domain>-<topic>-<member-id>` so employees can safely copy/paste the key into SPA. SPA may detect the prefix for paste handoff, but must call the Merge Portal pair API to resolve Topic Group/member metadata instead of fabricating metadata locally.
- `Inbox` is a feature surface, not a project and not a workflow value stored in the project field.
- 2026-05-13 update: legacy databases may contain an `Inbox` project or entries assigned to `Inbox`; migration and API reads must tolerate those records and normalize them away from project ownership without crashing.
- Deleting a project should preserve existing entries and clear or mark their project association as unclassified rather than moving them to an Inbox project.
- Topic deletion must be discoverable from the selected Topic workspace itself, not only hidden inside a low-frequency settings/access panel.

Acceptance criteria:

- `GET /projects` lists projects with entry counts and latest entry time.
- `POST /projects` creates a project.
- `PATCH /projects/:id` updates name, description, kind, and status.
- `DELETE /projects/:id` removes the project and preserves associated entries without assigning them to Inbox.
- A Project page shows project-scoped leads, knowledge, weekly reports, and settings/access without forcing the user to jump through unrelated global pages.
- The Topic page header should expose visible management actions such as delete, while keeping lower-frequency route keys and access tokens in settings/access.
- A Topic default page should not open into report generation alone. It should provide a knowledge-browse first layout with a lighter report-readiness module that shows ready material, missing evidence, unresolved gaps, and suggested next compile/review actions.
- A Topic page can filter or tab through follow-ups, badcases, goodcases, ideas, and insights without showing metric strips or decorative counts.
- Internal thread/agent run details are available through contextual trace, proposal, or automation-history surfaces only after the UI gives them a clear user-facing meaning.
- A Project report shows which source knowledge and leads contributed to it.
- A Project lets the user create, list, update, enable/disable, and delete routing keys from its settings/access area.
- A captured Lead that matches an enabled Project/Topic key shows the resulting classification/topic hints and keeps the matched key evidence in metadata.
- Matching a merge-trigger key creates only local merge-candidate metadata; cloud/group sync remains blocked until a reviewed merge proposal is approved.
- A Project/Topic cannot be considered push-ready for Merge Portal until it has a saved `push_route_key` accepted by the Merge Portal pair API.
- A Merge Portal pair preview must not mutate local Topics. Local Topic creation and route-key persistence happen only after the user clicks Save.
- A Project/Topic that has pushed signals to Merge Portal should also support pull-ready feedback sync using the same route identity plus a per-route cursor.
- Pulled Merge Portal feedback must attach to the corresponding local source signal/thread when the target local signal id resolves; if it cannot resolve, SPA should show an orphaned-feedback recovery state rather than silently dropping or re-pushing it.

### Page-Level Product Design

Requirements:

- UI pages must be designed around the user's scenario on that page, not a shared CRUD shell.
- A large capture text box should appear only where lead creation is the primary task, especially Inbox/New Lead.
- Search should appear only when the page's primary task is finding or filtering a set of objects.
- Shared navigation can include a lightweight global New Lead action, but it must not dominate every page.
- 2026-05-15 update: remove the global mixed metrics strip from non-cockpit pages. Page headers should show page identity, current scope, and page-local primary actions only.
- Dashboard-style summaries should not appear in the current app. They may return later only when page-local, semantically owned by Inbox, Artifacts, Topics, or Agent surfaces, and cheap enough not to slow the main workflow.
- 2026-05-15 update: Project headers must show only user-understandable Project-scoped context and primary actions. They must not show global Today, Week, or Inbox counts. They should not show internal object counts such as Threads or Agent Runs as peer concepts unless those concepts are renamed and productized for the user.
- 2026-05-16 update: Ideas, Gaps, and Notes should be treated as artifact/thread lenses or views, not as peer concepts beside Today, Week, or Inbox. Notes replaces the previous user-facing `Evidence` label because it better explains fragment knowledge to the user.
- 2026-05-22 superseding UI update: the current product-facing artifact tabs should be Follow-up, Badcase, Goodcase, Idea, and Insight. Gaps and generic Notes can remain compatibility/internal concepts, but user-facing fallback knowledge should move toward Follow-up.
- 2026-05-16 list-first interaction update: Inbox, Notes, Ideas, and Gaps should share one consistent browse pattern. The first screen is a full-width list optimized for scanning many items; clicking an item navigates into a dedicated detail page; the detail page has a clear top return-to-list action; and the detail page layout reserves room for type-specific modules such as source preview, pipeline trace, suggested actions, relationships, follow-up questions, or custom editors. Do not keep a permanent right-side detail pane in these default list views.
- 2026-05-22 list/detail generalization: Inbox, Follow-up, Badcase, Goodcase, Idea, and Insight tabs must all use the same list -> detail -> back-to-list interaction pattern. Lists sort newest first. Each tab has a create action. Direct create from the tab opens a full create page; create from another detail page may open a modal using the same form and save/cancel logic.
- 2026-05-23 module independence update: Lead-derived product tabs should be implemented as independent modules, not only as `thread.type` filters inside one shared component. The shared harness may own navigation shape, list/detail/create shell, persistence calls, and provenance plumbing, but each module such as Follow-up, Badcase, Goodcase, Idea, and Insight should own its user-facing schema, labels, validation rules, compile prompt key, compile output renderer, detail sections, default actions, and correction/convert behavior. Topic workspaces and Inbox should consume these modules through a registry or adapter contract instead of hard-coding every artifact type.
- 2026-05-23 icon consistency correction: artifact empty states, detail placeholders, and navigation entries must use the same icon source for the same artifact view. For example, Goodcases should consistently use the goodcase/thumbs-up icon rather than falling back to the Ideas/lightbulb icon.
- 2026-05-23 artifact label consistency correction: product-facing labels for the case-study artifact types are `Badcase` and `Goodcase`. UI titles, create buttons, type pills, empty states, suggestions, and tag displays must not rename them to `Negative Note` or `Positive Note`.
- 2026-05-23 Gaps downline update: SPA should no longer position itself as a broad knowledge-gap completion tool. The user-facing artifact set is Follow-up, Badcase, Goodcase, Idea, and Insight, focused on daily records, idea/process management, and weekly-report material. Missing context, open questions, and uncertainty should be represented as Follow-up, Insight, report source-quality warnings, or explicit next actions. Existing `gap` data/types may remain only for migration compatibility, legacy reporting language, or internal classification, and must not appear as a standalone Gaps navigation item or product workflow.
- 2026-05-26 confirmation: Gaps is not retained as a user-facing SPA navigation item. Any remaining `gap` type handling is compatibility-only and must route to Follow-up or source-quality/report-warning flows rather than creating a visible Gaps surface.
- 2026-05-23 Insight reframing update: the former Verification tab is now product-facing Insights / Key findings. SPA should not force experiment structure because experiment execution usually happens outside SPA. 2026-05-25 simplification: Insight should be a lightweight conclusion card, not a research worksheet. V0 fields should include `title`, `finding`, `reason`, optional `topic_id`, `source_refs`, and `status` (`draft`, `confirmed`, `archived`). Evidence basis, implication, confidence, open questions, and report angle should not appear as separate default fields because they create too much interaction weight; if needed, supporting details can live in Trace/source or be synthesized into `reason`.
- 2026-05-25 lean artifact schema update: Follow-up, Badcase, Goodcase, Idea, and Insight should be AI-organized natural-language cards, not field-heavy questionnaires. Store full provenance, source refs, stage outputs, diagnostics, and correction feedback in Trace/metadata, but keep default artifact fields small.
- Follow-up V0 fields: `title`, `note`, optional `next_action`, optional `due_date`, `source_refs`, and `status` (`open`, `done`, `snoozed`). Due-date/reminder behavior remains reserved for later.
- Badcase V0 fields: `title`, `what_happened`, `why_it_matters`, optional `lesson_or_next_action`, `source_refs`, and `status` (`open`, `resolved`, `monitoring`). AI Compile should compress cause analysis into readable natural language and avoid fabricating causality.
- Goodcase V0 fields: `title`, `what_worked`, `why_it_matters`, optional `reusable_hint`, `source_refs`, and `status` (`active`, `validated`, `archived`). AI Compile must avoid overstating one-off success as a universal pattern.
- Idea V0 fields: `title`, `idea`, `why_it_matters`, optional `next_action`, optional `topic_id`, `source_refs`, and `status` (`seed`, `exploring`, `accepted`, `archived`). AI Compile should keep ordinary todos in Follow-up, should not create Topics automatically, and should leave deep critique/assumption/risk expansion to explicit Agent/Codex follow-up.
- 2026-05-25 artifact detail layout update: Follow-up, Badcase, Goodcase, Idea, and Insight detail pages should use an `Assistant Note Layout` rather than a form layout. The page defaults to reading mode with type/status/title, AI-organized natural-language sections, optional next-action/topic strip, compact source summary, and collapsed Trace. Inline editing is allowed, Save becomes prominent only after changes, `Convert to...` and `Recompile as...` live in the header, and `Mark wrong` lives inside expanded Trace.

Page requirements:

- Inbox: lead queue and processing workbench with lead statuses, pipeline/agent summaries, and human checkpoint actions. The default Inbox page is list-first and full-width. New capture enters through a top-bar `New lead / note` action that opens a dedicated creation page; the capture form and pipeline summary must not be permanently visible above the queue. Selecting a lead opens a dedicated detail page with a top back action instead of showing a permanent right-side detail panel. Header count/stat panels are intentionally absent until a specific review workflow needs them. 2026-05-25 update: when the user runs AI Compile on a Lead, V0 should normally materialize one primary artifact directly rather than requiring a proposal-first confirmation step. Business/content uncertainty should become Follow-up with warnings/questions and a suggested next action, while technical failures such as model/runtime/asset/vision/JSON errors should leave the item as Lead with `compile_failed` diagnostics for retry.
- After successful materialization, the source Lead should move out of the active Inbox queue with status `materialized`. It must not be deleted. It remains accessible through the created artifact's Trace/source panel, including source metadata, compile run, warnings, and correction feedback.
- Artifacts or Knowledge: confirmed memory, follow-ups, badcases, goodcases, ideas, insights/key findings, decisions, PRD updates, and reports. Search is appropriate here because retrieval is the core task. Follow-up, Badcase, Goodcase, Idea, and Insight may be filters or subviews here if they are represented as type lenses over real artifacts/threads. These views should follow the same list-first interaction: default to a scannable full-width list, open detail pages only after item selection, show a top back action in detail, and leave room for later type-specific custom detail modules.
- Whiteboard: standalone visual knowledge canvas for named whiteboards organized in a directory tree, with top tab-style whiteboard switching, double-click inline tab rename, and editable note cards created through explicit controls or double-clicking true blank canvas space. Single-clicking or dragging should select, pan, or move instead of creating accidental cards. New cards should appear near the visible canvas center, and empty transient notes should not disappear while the user is dragging or otherwise interacting with the card. It is a canvas-first thinking workspace inspired by Obsidian Canvas, not a generic drawing tool, CRUD page, or list/detail browser. Notes may later be considered by SPA pipeline for knowledge compilation, but MVP does not auto-ingest them. 2026-05-23 update: Whiteboard must remain a clean independent product module. It should not directly own Leads, Threads, Memory Entries, or Topic artifact schemas; any exchange with SPA knowledge/artifacts should happen through explicit source adapters, generic source references, or future compile/push actions. The whiteboard tree/vault should behave as a left-side drawer: collapsed by default into a narrow left rail so the canvas keeps most of the width, expanded from that same left rail, and able to collapse after selecting a board. The drawer trigger must not be moved into the top tab bar. Whiteboard tab close only closes the tab and switches to a neighboring open tab; it must not delete the saved whiteboard. The redundant canvas-level metadata bar for title, folder, topic, and save state should not render above the canvas; title editing belongs in the top tab, board navigation belongs in the left drawer, and autosave should stay passive. See `prd/whiteboard.md` for the dedicated module PRD.
- Projects: real project/topic/area workspaces for daily operations: reviewing knowledge, handling incoming leads, and producing weekly reports. No Inbox project, no large capture box, and no global metric strip. Project index should show project cards/list and creation affordance; a selected Project should show a compact Project workspace header and a few user-facing areas, not every backend object as a tab.
- 2026-05-15 update: when a user selects a concrete Project from the left navigation, the page is already in that Project context. Do not show a second center Project list or duplicate project picker; the Project workspace should occupy the content area directly. The Project list belongs only to the top-level Projects index.
- 2026-05-15 update: selected Project Overview should behave as a daily work hub. It should foreground recent knowledge and recent/project weekly report actions, while low-frequency project metadata management belongs under Access/settings rather than the Overview.
- 2026-05-15 correction: `Threads` and `Agent Runs` are not yet clear TOC-facing concepts. `Threads` should be exposed through productized artifact tabs such as Follow-up, Badcase, Goodcase, Idea, and Insight rather than as a raw backend concept. `Agent Runs` should usually be hidden under trace/automation history and shown only when it helps explain what AI did, why an artifact exists, or why no artifact was produced.
- Project Reports: report builder inside a concrete Project, with week/window selection, source quality, unconfirmed lead warnings, draft editing, import/export, AI review, and save actions. Calendar/week controls are local time lenses inside Projects, not global navigation modules.
- Agent: advanced conversation and processing workspace backed by Brain model configuration, Integrations, Agent API, and recent local knowledge. It should not be a generic object editor, object browser, or split list/detail page.
- Agent: 2026-05-16 update, Agent is a sibling workbench entry inside the lower assistant/agent section. It should not contain Chat, Brain, Integrations, Suggestions, or hidden run-history concepts as child navigation.
- Integrations: Agent second-level surface for Telegram, future office IMs, webhook connectors, and skill/API message routes. It owns credentials, pairing, health, permissions, default routing modes, and connector logs.
- Archive: local Markdown vault view for archived leads, threads, memories, reports, whiteboard exports, and dismissed suggestions. The primary job is to help the user find durable text outside the app, not to guarantee exact restoration. Search, object filters, archive-repository configuration, and links to exported Markdown/assets are appropriate.

Current frontend IA implementation decision, 2026-05-13:

- The first SPA renderer pass may use lightweight UI affordances for pipeline and artifact direction without requiring a complete pipeline backend.
- Inbox is the only page with the large New Lead capture form. Quick capture should open Inbox/New Lead rather than Today.
- The left navigation is `Inbox`, `Artifacts`, `Whiteboard`, `Projects`, then `Agent`. Week/date controls remain only inside Project Reports or other scoped filters.
- Projects should hide any legacy `Inbox` project returned by older APIs while core/API cleanup is in progress.
- 2026-05-15 update: The left navigation should not duplicate Projects as a separate lower sidebar section. The primary `Projects` nav item should expand when active to show real active Projects only; clicking the top-level `Projects` item returns to the all-project index, so no child `All` shortcut is needed.
- 2026-05-13 update: The left navigation must visually separate daily knowledge/product functions from agent-experience tools. Daily Knowledge appears first; Agent Tools appears later as its own section and includes Chat and Brain.
- Brain remains the current agent/prompt configuration surface until a future rename or dedicated Agents page is implemented.
- 2026-05-16 update: the lower assistant/agent section should expose `Chat`, `Settings`, `Suggestions`, and `Agent` in that order. `Settings` contains `Brain`, `Rules`, `Integrations`, and `Agent API`. `Agent` is not an expandable parent.
- 2026-05-14 update: Integrations should be pulled out of Brain. Brain remains responsible for model/provider selection and prompt/skill behavior; Integrations owns external channel and token configuration.
- 2026-05-15 update: Projects should be redesigned from a settings/list surface into a workspace. Project-scoped navigation should use the user's mental model first: Knowledge, Weekly Reports, Leads, and Settings/Access. Backend concepts can exist in the data model but must not leak into top-level navigation without product naming and a clear user job.

Acceptance criteria:

- Inbox is the first/default product surface and is the only page with the large New Lead capture form.
- Inbox must expose a visible desktop action to read the current clipboard and save text, links, screenshots, or local document references into Inbox; relying only on foreground focus detection is not enough, and keyboard paste must stay reserved for normal editing.
- Standalone time/report orchestration pages are absent from primary navigation and renderer page branches.
- Project weekly reports remain available inside Project context.
- Search/filter controls are page-specific and labeled according to the object they filter.
- Inbox remains understandable as a feature while its data model remains lead-based.
- Inbox, Follow-up, Badcase, Goodcase, Idea, and Insight default to full-width list pages for fast scanning; item details are opened as dedicated pages with top back-to-list controls, not as persistent right-side panes.
- Topic and Topic Group management also follows the same list-first rule: default to the list/tree list, open create/edit/settings as a dedicated detail surface, and provide a visible back-to-list action.
- The Inbox default page keeps `New lead / note` as a top-bar entry into a dedicated creation page; the lead capture form is not permanently mounted above the Inbox list.
- 2026-05-16 update: the left navigation should expose Chat, Settings, Suggestions, and Agent as primary entries in the lower assistant/agent section. Settings groups Brain, Rules, Integrations, and Agent API.
- Runs should not be shown as a current left-nav entry. Run history can remain a future trace/automation concept, but it should stay hidden until it has a clear user-facing job.
- Telegram setup moves from Brain to Agent > Integrations without changing stored Telegram configuration semantics.
- Project workspace navigation exposes project-scoped operations in user language instead of flattening project, scope, backend runs, and reports into unrelated panels.
- Today/Week/Inbox/Notes/Gaps are not shown together as one generic metrics row on Project, Inbox, Artifact, or Agent pages.
- Topic pages should not show metric strips or tab counts in the current UI; clicking a Topic must never leave global dashboard counters in the Topic header.
- Default/normal status labels such as `Active` are not promoted in Project daily workspace headers; exceptional states can be shown only when they require user attention.
- A selected Project page does not show the same Project again as a middle list item; the left project child navigation is the project selector.
- A selected Project Overview does not show the Project metadata editor by default; metadata editing remains available from the low-frequency Access/settings area.
- Project Reports use week/calendar controls as time selection, not as a peer metric beside data object counts.
- Inbox pages use the lead queue itself, not mixed global application counters or premature status-summary panels.
- Every visible count has an inspectable semantic owner: time lens, feature queue, domain object, workflow state, or artifact/thread type lens.

### Agent Workspace And Integrations

2026-05-14 requirement:

- The lower left-sidebar agent-related section contains places where the user talks to, configures, extends, and observes SPA's assistant/agent capabilities. `Agent` itself should not swallow these as a parent navigation container.
- Agent-related navigation should include:
  - `Chat`: direct desktop conversation with SPA over local knowledge.
  - `Suggestions`: reviewable proactive suggestions, tool recommendations, follow-ups, and future merge-candidate seeds.
  - `Agent`: future supervised agent workbench for delegated tasks, plans, tool actions, approvals, and progress.
- 2026-05-16 settings correction: `Brain`, `Rules`, `Integrations`, and `Agent API` are configuration/capability settings and should be grouped under a `Settings` directory in the left sidebar.
- 2026-05-16 navigation correction: Agent-related navigation belongs in the left sidebar, not as a crowded top tab row inside the page. `Chat`, `Settings`, `Suggestions`, and `Agent` are sibling entries, and `Settings` is a directory containing Brain, Rules, Integrations, and Agent API. `Runs` should not be displayed in current navigation.
- Integrations should be connector-based. Each connector declares channel type, transport, auth method, permissions, default routing mode, supported commands, and output targets.
- `ConnectorRegistry` is the scaling mechanism for Integrations: the UI should render connector entries from registry metadata over time, while connector detail pages can stay specialized when the platform needs custom pairing, route-key preview, consent gates, or task controls. Specialized pages still use the common config/status/action/task/capture contracts.
- Default routing modes should include `chat`, `capture`, `command_only`, and later `agent_action`.
- External messages from IMs, webhooks, agent APIs, or skills should be normalized into InboundMessage records before becoming chat turns, Leads, or agent actions.
- 2026-05-23 correction: InboundMessage normalization is product infrastructure, not a separate Integrations setting block. Integrations may show per-connector status, last sync, errors, and action logs, but should not show a standalone recent inbound-message list in the normal settings page.
- 2026-05-23 second-level navigation update: the Integrations page should include a connector-level subnavigation for Telegram, SeaTalk, QQ Bot, Codex, Claude Code, Merge Portal, and Admin Portal so the user consistently looks there for all app-to-external-system linkage settings.
- 2026-05-23 QQ Bot update: Integrations should include QQ Bot as a real Mobile IM connector entry. Its normal detail page should foreground Team Relay fields: relay URL, route key, pull secret, poll interval, enabled state, and manual Sync. Developer Bot mode can expose AppID/AppSecret, credential test, local event secret, and local pairing for developers.
- Skills should be able to "drop a message" into SPA through Agent API routes. That message can either become a Lead directly or enter a channel-like chat/clarification flow before capture.
- Chat inside IMs or skill channels should be allowed to do preliminary interpretation, clarification, and summarization before capture.
- Capture remains explicit when ambiguity matters. For chat-default channels, `/lead <text>` or an equivalent structured Agent API call should create a Lead.
- All Integration-created Leads must retain connector provenance in metadata and enter the same Inbox and processing pipeline as manual Leads.
- 2026-05-17 skill package update: SPA should maintain a repository skill catalog for agent-session capture packages. The first package, `spa-session-capture`, lets Codex and Claude Code users explicitly say "把这个点传给 SPA" or an equivalent phrase, then saves the selected session point as a local Inbox Lead with agent/source metadata.
- Session-capture skills must be portable across project and personal installs for Codex and Claude Code. They should use the same underlying Lead capture contract, avoid auto-capturing without explicit user intent, ask for clarification only when the referenced point is ambiguous, and redact secrets or unrelated personal content.
- 2026-05-16 update: SPA should support a PM Discussion Partner skill or prompt mode to help the user discuss product strategy, scope, workflows, group portal design, requirements, risks, and decisions before converting the discussion into formal artifacts.
- The PM Discussion Partner should be a discussion collaborator, not only an artifact generator. It should ask targeted questions, expose assumptions, compare options, identify trade-offs, capture open questions, and summarize decisions plus next actions.
- The PM Discussion Partner should be able to hand off to existing artifact-oriented skills such as PRD, solution brief, opportunity tree, acceptance criteria, meeting recap, or stakeholder update when the discussion has stabilized.

Acceptance criteria:

- User can open left-nav Chat, Settings, Suggestions, and Agent directly from the same lower assistant/agent section, then open Brain, Rules, Integrations, or Agent API from Settings.
- Suggestions and Agent are parallel navigation items; Agent is not an expandable container for Suggestions or settings-like surfaces.
- Integrations lists Telegram as the first connector and leaves room for future office IM connectors.
- Integrations exposes a second-level connector rail with Obsidian, Telegram, SeaTalk, QQ Bot, Codex, Claude Code, Merge Portal, and Admin Portal entries.
- Connector configuration includes credentials, pairing or authorization, allowed senders, default mode, command map, sync/polling status, last error, and enable/disable state.
- Integration action busy states are scoped by action and connector. For example, clicking Telegram Sync should only make Telegram Sync look busy; it must not put Save Telegram, Save SeaTalk, SeaTalk Sync, or unrelated connector controls into loading UI unless that exact action is running.
- Integrations does not include a generic "Recent inbound messages" settings section. Inbound routing evidence should appear in Inbox Lead provenance, connector-specific health/log affordances, or diagnostics/debug surfaces when needed.
- Agent API can later add skill message routes without inventing a second capture model.
- A message from Telegram or a future skill route can result in a chat response, a Lead, or both, depending on connector mode and command semantics.
- Codex and Claude Code users can install the session-capture skill, ask the agent to send the current point to SPA, and see the resulting Lead enter the same local Inbox/pipeline as other Leads.
- The user can invoke a PM discussion mode that maintains a lightweight running brief with current topic, assumptions, options, decisions, open questions, and recommended next artifact.

### Assistant Persona, Rules, And Proactive Suggestions

2026-05-16 requirement:

- SPA should be positioned as a human-like, high-knowledge personal assistant rather than a neutral command processor.
- The user must have a place to configure SPA's persona and rules. This should include what kind of assistant SPA should be, what problems it should handle directly, what situations require asking first, what should never be done automatically, and how assertive proactive advice should be.
- Rules are different from prompt skills. Prompt skills describe how a specific task is performed; rules govern SPA's general behavior across Chat, Brain processing, Project Reports, Integrations, Agent API, proactive Suggestions, future hidden run history, and future group workflows.
- Rules should support scopes such as global, Project, connector, group, report generation, proactive suggestions, and tool delegation.
- SPA should use local tools when appropriate: local HTTP API, CLI, MCP, desktop capture, browser extension, local files, and configured local agent surfaces. External services or cloud collaboration sources require explicit connector configuration and permission boundaries.
- SPA should proactively create suggestions when it finds important signals, risks, stale follow-ups, missing context, weak report evidence, unresolved group contracts, or opportunities to use another tool/person.
- Proactive suggestions can recommend actions such as asking Codex to inspect code, asking Gemini or another model to reason from a different angle, reading a webpage, capturing a lead, reviewing a Project Report, following up with a group member, or checking progress from cloud collaboration information.
- SPA may read Project Reports, local knowledge, local Leads/Threads/Notes, and future cloud group collaboration information to generate proactive suggestions.
- A proactive suggestion must include evidence, why now, recommended next action, target tool/channel/person when relevant, confidence, privacy considerations, and whether user approval is required.
- 2026-05-16 update: Suggestions must not be a feed of every knowledge fragment. SPA should run a scheduled Brain/LLM suggestion scan, default daily, that reviews recent knowledge, open gaps, Leads, and Project context, then uses common-sense judgment to decide whether anything is important enough to surface.
- The local app may prefilter candidate signals, but final suggestion publication should be decided by the configured LLM using Project relevance, source strength, actionability, urgency/staleness, and whether the user would reasonably benefit from being interrupted.
- 2026-05-16 implementation note: the app should expose a suggestion scan path that first builds strict local candidates, then asks the configured Brain LLM/prompt to select a small review set. The client may cache the scan result by local day/signature and allow a manual forced refresh from Suggestions.
- SPA should prefer silence when the evidence is weak, the action is generic, the source is just a neutral fragment, or the suggestion cannot name a clear next step.
- SPA must not contact coworkers, post to a group, invoke external services, or expose personal artifacts without explicit user approval unless a user-configured rule grants that permission.

Acceptance criteria:

- Agent has a Rules surface or equivalent configuration area for persona and behavior rules.
- The user can create, edit, disable, and delete rules.
- Rules can be scoped and prioritized so Project-specific or connector-specific behavior can override default behavior.
- Chat and proactive suggestions visibly follow configured rules.
- Proactive suggestions appear as reviewable items with status such as `suggested`, `accepted`, `dismissed`, `snoozed`, or `done`.
- Each suggestion shows source evidence and the suggested tool/channel/action before the user acts.
- Tool recommendations distinguish local tools from external/cloud tools.
- The Suggestions UI should stay simple: show only the short review list of high-value suggestions and the action needed. Do not expose scan mechanics, cadence/source-count dashboards, implementation notes, or prompt/system explanations in the user-facing UI.
- 2026-05-16 suggestion display requirement: Suggestions should be categorized because different kinds need different prompts, buttons, and target links:
  - `Follow-up`: stale or unprocessed Leads; primary button opens the Lead, prompt asks Brain to process it into an artifact or next action.
  - `Clarification follow-up`: missing context or unresolved questions that are actually actionable; primary button opens the Lead or Follow-up, prompt asks for the smallest next clarification/action. Do not expose a standalone Knowledge Gap suggestion type in the current UI.
  - `Report review`: Project report readiness or weak evidence; primary button opens the Project/Reports context, prompt reviews source quality and missing material.
  - `Tool delegation`: work better handled by Codex, browser reading, local CLI/API/MCP, or another model; primary button copies a tool-specific prompt and secondary link opens Chat or the relevant integration.
  - `Knowledge map`: related evidence/leads/questions that should become spatial thinking; primary button opens Whiteboard, prompt asks for cards, relationships, and missing context.
  - `Merge candidate`: local artifact that may later be shared to group/cloud; primary action prepares a privacy-aware merge prompt and must require explicit approval before external sharing.
- 2026-05-16 simplification: suggestion categories remain product metadata for prompt/action/link behavior, but the main UI should not force the user through category tiles. Each visible item should fit into a compact card with type, reason, small evidence sample, confidence/approval, and one primary action plus at most one secondary action.

### Brain Configuration

Supported providers:

- OpenAI-compatible OpenAI endpoint.
- DeepSeek endpoint.
- GLM endpoint.
- Custom OpenAI-compatible endpoint.

Requirements:

- Brain provider config should include base URL, API key, model, temperature, max tokens, and enabled state.
- API keys must be masked when returned to the renderer.
- Brain settings should be editable from the UI.
- 2026-05-13 update: Saving an enabled provider from the Brain UI must make that provider the active provider immediately; previously enabled providers should not silently remain the runtime default.
- 2026-05-13 update: Saving with a blank API key field, or with an already masked key value echoed by a client, must preserve the existing stored API key instead of overwriting it.
- 2026-05-13 update: Brain model/provider configuration must appear in its own dedicated section, separate from prompt editing.
- 2026-05-13 update: Brain prompts should be presented as skill-like functional rows, one row per scenario/function. Each row should use a left/right layout with the function description on the left and the editable prompt text on the right.
- 2026-05-13 update: Brain provider configuration is a single active configuration, not multiple visible provider slots. Choosing a provider and saving must activate that provider automatically; the UI should not require a separate enabled toggle.
- 2026-05-13 update: Reopening the Brain page should default to the saved active provider. If legacy data has no active provider but has a configured provider, the UI should default to the configured provider instead of the OpenAI default.
- 2026-05-13 update: When an API key is already configured, the Brain UI should show the masked key as the field value rather than as placeholder text, so the field reads as configured while still protecting the secret.
- The user can test a provider with dry-run or actual completion mode.

Acceptance criteria:

- `GET /brain/config` returns public provider config with masked keys.
- `PATCH /brain/config` updates one provider or multiple providers.
- After a Brain UI save of an enabled provider, subsequent Brain calls use the saved provider config without requiring a reload or manual disabling of another provider.
- After selecting DeepSeek or another provider and saving, the next Brain page load shows that provider by default.
- `POST /brain/test` validates enabled state, API key, base URL, model, and optional completion call.

### Project Reports

Requirements:

- Project Reports is the Project-scoped reporting surface. The first report artifact is a weekly report, but there is no standalone Weekly primary navigation module.
- Project Reports must provide a calendar/week selector so the user can choose which week to work on and which occurrence-time window to search for knowledge.
- Weekly reports are persisted artifacts with week start, week end, title, markdown body, status, selected projects, selected topics, template id, source entry ids, AI review markdown, and human notes.
- Report status must support `draft` and `ready`.
- Generating a report happens inside a concrete Project context, then uses the selected report template.
- Report generation should collect confirmed knowledge plus relevant Leads, Threads, Notes, and unresolved Gaps within the selected source window.
- Report generation must distinguish confirmed facts from unconfirmed source candidates and show source-quality warnings before the report is marked `ready`.
- Report templates must be manageable. Users can import Markdown or DOCX templates; SPA parses them into an internal template format with sections, prompts, required flags, and entry-type hints.
- Users can edit AI-generated report content before saving.
- Users can export reports as Markdown or DOCX.
- Project Reports can select/import templates, import finished reports, export a selected report, and export a project/week Markdown bundle as the first durable project-level file surface.
- Users can import a finished Markdown or DOCX report back into SPA for the selected week.
- SPA provides AI review suggestions for a weekly report, but the human decides whether to edit the content or change its status.
- Report drafts should distinguish progress, risks, decisions, evidence, todos, gaps, and missing signals.
- Report drafts should not represent unconfirmed ideas as completed results.
- 2026-05-16 update: Weekly report generation should be template-aligned to the user's real group-report format: progress/metrics, sub-topic progress and next-week plan, reusable conclusions, key insights/thinking, findings/problem-solving cases, PIC thinking reports, and industry references.
- SPA should encourage weekly report production throughout the week by accumulating candidate material into template slots, showing coverage gaps before Friday, and prompting lightweight capture when a required section lacks evidence.
- Weekly report encouragement should avoid nagging. The assistant should explain what is already ready, what is missing, and the smallest action needed to complete a useful report.
- Each Project must support access-token generation. Future external tools can use a project token to read that project's personal knowledge and weekly reports according to token scopes.

Acceptance criteria:

- `POST /reports/weekly` generates and saves a weekly report draft with project/template/source metadata.
- The Project Reports UI contains calendar controls, template selection/import, knowledge-window controls, report list, editor, status selector, AI review, import, and export actions.
- Report template import supports Markdown text and DOCX text extraction.
- Report editing persists through `PATCH /weekly/reports/:id`.
- Report review persists suggestions without automatically mutating human-edited content.
- Report export returns Markdown text or DOCX binary payload.
- Project-level weekly Markdown export returns readable Markdown containing matching reports and report metadata.
- Project access tokens can be created, listed, and revoked from the Project page.
- CLI weekly generation can create a draft for a given week and project.
- A Project Report draft can show template-section readiness for progress, insights, findings/problem-solving, PIC thinking, next-week plans, reusable conclusions, and references.

### Personal Assistance Group Communication

2026-05-16 discovery direction:

- Small high-frequency groups currently rely on office IM for quick synchronous communication, but IM alone does not preserve individual reasoning, weekly evidence, personal ideas, badcases, or source-backed follow-up.
- SPA should create a Personal Assistance mode where each member's local assistant captures and compiles personal fragments first.
- A future cloud group portal should merge only approved personal outputs into group-visible knowledge, discussion, reports, and action proposals.
- Personal-to-group merge should preserve provenance, contribution credit, source artifact type, project context, confidence, and approval state.
- Group contracts should be mirrored into the assigned member's personal assistant so reminders and blockers happen locally, not only in group chat.
- The group PIC workflow should synthesize member weekly reports, ideas, cases, badcases, and open gaps into coordinated action proposals with owner, rationale, source evidence, and unresolved questions.
- SPA should evaluate agent ecosystem integration as a capture strategy. Initial official ecosystem scan: Codex supports local CLI/app/IDE workflows, AGENTS.md, and MCP; Claude Code supports MCP, slash commands, subagents, hooks, and memory/settings; Cursor supports MCP, rules, AGENTS.md, and CLI/IDE MCP reuse; GitHub Copilot CLI/agent supports custom instructions, skills, custom agents, MCP servers, hooks, and plugins.
- See `prd/thread-artifact-workflow-2026-05-22.md` for the dedicated PRD covering thread-derived artifact types, AI Compile routing, clipboard target hints, direct create flows, manual correction/conversion, and the later superseding Insight reframing.

2026-05-16 Cloud Group Portal V0 preparation kickoff:

- SPA should begin Cloud Group Portal V0 product and architecture preparation now, in parallel with local-first SPA work.
- Preparation means defining the V0 object model, permission boundary, sync contract, PIC synthesis workflow, and test scenarios; it does not mean uploading personal artifacts or building cloud production sync yet.
- Cloud V0 should consume only approved local merge outputs or simulated fixtures until local `MergeProposal`, `ProvenanceLink`, redaction, and user approval flows exist.
- 2026-05-22 V0 scope confirmation: Merge Portal V0 should prove the closed loop of SPA push -> Portal comment/merge -> SPA feedback pullback. V0 can include Topic/subtopic management, route-key configuration, member keys, and login-ready placeholders, but should avoid expanding into a generic group knowledge base, social feed, realtime chat, or broad portal suite before this loop works.
- 2026-05-24 Product line management correction: Merge Portal should start with a hard-coded Product line registry shaped as Product line name/key plus super admin email. The URL form is `host/<product-line-key>`; entering that path establishes the current Product line space and the corresponding super admin permission context for development-stage UI.
- 2026-05-24 trial seed data correction: Merge Portal V0 development fixtures should initialize only two Product lines, `ShopeePay` and `DP`, both with `qihang.feng@shopee.com` as super admin. `ShopeePay` starts with four L1 Domains: `Payment Processing` with Domain PIC `Jenson` / `Jenson@shopee.com`, `Acquire Services` with Domain PIC `Jack` / `Jack@shopee.com`, `Merchant Services` with Domain PIC `Jack` / `Jack@shopee.com`, and `Promotion` with Domain PIC `zhaoyu` / `zhaoyu@shopee.com`. `DP` starts empty so the user can trial adding Domains and Topics through the UI.
- 2026-05-24 Google login direction: Merge Portal should require a Google OAuth login before entering a Product line workspace. During local development, appending `?mock=<email>` to the Product line URL represents a completed Google authorization and creates a mock Google session; `?mock=email` may fall back to the Product line super admin email for fast trial. Without the mock parameter, users see the normal Google sign-in page. A simple User page should show current email, auth provider/mode, Product line, role, and the Product line super admin email. Super Admin permission is derived from the logged-in email matching the current Product line's super admin email.
- 2026-05-24 superseding Merge Portal header layout correction: the Product line workspace chrome should use a single compact header row for brand/page title, Language, and primary actions such as Desk, Reports, Metrics, Docs, Configure Topic, Super Admin, settings, and User. Do not show a persistent global Topic context row on Docs, Metrics, Super Admin, or other non-Topic work surfaces. Topic scope, Topic breadcrumb, and operational counters belong inside the Topic Desk workbench where the user is actually working with a Topic.
- 2026-05-24 Docs directory direction: Merge Portal should expose a Product line-level `Docs` surface alongside Desk and Reports. Docs is the canonical functional documentation directory for SPA, Merge Portal, Metrics Management, organization/permission concepts, MCP services, open APIs, and reusable agent-skill creation blueprints. It should help internal users understand product modules and help Codex/Claude/Cursor-style agent users create their own skills without reverse-engineering APIs.
- 2026-05-24 superseding Docs structure update: Docs must be a directory of independent documents, not one long combined document. Each doc should have its own goal, target reader, update boundary, and Markdown content/generation brief so SPA, Merge Portal, Metrics Management, organization/permission, API integration, and each skill blueprint can be edited independently over time. The in-product Docs surface should behave as a document directory/reader rather than a single scroll-only omnibus page.
- 2026-05-24 superseding Docs presentation update: each independent Docs entry should also have a visual HTML page for richer communication. Markdown is the AI-editable content and generation brief, not the final user-reading artifact. It should hold facts, decisions, target reader, doc goal, update boundary, visual requirements, and HTML generation prompt/rules. HTML is the user-facing artifact and can use cards, hierarchy diagrams, flow diagrams, API chips, tables, and callouts to solve readability. The in-product Docs reader should embed the selected HTML doc and provide a full-page open action, but must not expose behind-the-scenes Markdown paths, content brief labels, generation rules, target-reader notes, or update-boundary maintenance notes in the user-facing UI.
- 2026-05-24 Docs reader reliability correction: the in-product Docs reader must not depend solely on iframe/static HTML loading to show content. It should render a first-class in-app preview for the selected document and keep the localized full-page HTML action as an optional richer reading path, so port/path/server failures cannot leave the reader area as a browser error page.
- 2026-05-24 Docs reader layout correction: the selected document title and summary should appear once, inside the document preview. Do not render a separate outer document title/summary header above the preview because it duplicates the same information and adds an unnecessary wrapper layer.
- 2026-05-25 superseding Docs center layout correction: the Docs surface should follow a conventional documentation-center pattern: one compact product header, a left document navigation rail, and a right reading pane. Do not render an extra top directory hero, recommended-skill chip bar, or generic explanatory banner above the reader. Recommended skill names and API details belong inside their specific skill/API documents, not in global page chrome.
- 2026-05-25 Docs writing quality correction: user-facing Docs must read as operational product documentation, not as internal planning notes or promotional copy. Each page should start from the reader's job, explain the object model and module boundaries, show concrete operations/validation/permission rules, and keep duplicated summaries, slogans, maintenance metadata, and HTML-generation explanations out of the reading path.
- 2026-05-24 Docs localization update: the Docs reader must follow the site Language selector. Every user-facing visual HTML doc must be generated in three variants: `zh` Chinese, `en` English, and `id` Bahasa Indonesia, served from `public/docs/{language}/{doc}.html`. The root `public/docs/{doc}.html` may remain as an English compatibility path. The surrounding Docs UI, document titles, summaries, preview label, and full-page action should also localize with the same selector. When a doc changes, update or regenerate all three localized HTML variants together and keep product terms such as SPA, Merge Portal, Metrics Management, Product line, Domain, Topic, Metric Set, ACL, access key, and route key stable across languages.
- 2026-05-24 Product Manifesto docs update: the earlier SPA x Merge Portal manifesto should be refreshed and added to Merge Portal Docs as its own `Product Manifesto` entry. The manifesto content must not be compressed into a short executive summary. It should preserve the prior manifesto's Product Soul, Topic-first work model, SPA/Merge Portal split, SPA positioning versus manual knowledge tools, report/signal lanes, Topic communication automation, and feedback-loop scenarios, while adding the newer Metrics Management and Organization/Permission boundaries. The in-product preview may be curated for scanability, but it must surface the major arguments; the full visual HTML should remain a richer reader-facing article in all localized variants.
- 2026-05-24 superseding skill-blueprint update: the Docs directory should not present `/topicswork`, `/metricsync`, and `/spa-capture` as finished runtime prompts. It should present them as skill creation blueprints that tell an agent builder the recommended user-facing skill name, internal package/folder id, scenarios, implementation steps, required MCP/API capabilities, authentication model, approval gates, output contract, provenance, and audit requirements. `/topicswork` covers configured Topic work, Merge Portal route keys, report/signal preparation, push approval, and feedback pullback. `/metricsync` covers Metrics API reads/writes with email-bound access keys, Metric Set hierarchy reads, metric value updates,口径, ACLs, and audit requirements. `/spa-capture` covers explicit agent-session capture into SPA through MCP `capture_lead`, `capture_memory`, or `POST /leads`, with clarification, redaction, and narrow-scope capture rules.
- 2026-05-24 superseding Docs quality correction: the in-product Docs preview must show the actual generated visual HTML document, not a simplified React summary that loses the document's logic, hierarchy, and skill-building guidance. Each visual doc should be written for a first-time reader: start from the mental model, then explain module boundaries, then operational flows, then integration/API and skill prompts. Skill blueprint pages must include use cases, implementation surfaces, approval/safety gates, an executable prompt skeleton, expected output contract, and fail-closed conditions. The generated HTML script must remain the source for localized preview pages so regenerating docs cannot downgrade them back into shallow cards.
- 2026-05-24 Metrics docs consolidation update: Metrics-related docs must consolidate the latest functional behavior from the product workbench into a user-readable path. `metrics-management-guide.md` should explain the Metric Set Table, Metric View, Access Keys, Audit Log, validation rules, permission checks, and Topic/Merge Portal boundary from a new-user perspective. `/metricsync` docs should explain how an agent builder creates a skill using Metrics APIs, access-key scope, object ACL, human approval, and audit expectations. For Metrics docs, Markdown must be the source artifact for localized visual HTML content; the docs generation pipeline should read the Markdown visual content model and regenerate `zh`, `en`, and `id` HTML variants together.
- The Docs directory should list integration capabilities that skill builders can depend on: SPA MCP tools (`capture_lead`, `capture_memory`, `query_leads`, `process_lead`, `query_threads`, `query_memory`, `create_weekly_draft`, `update_memory_status`), SPA local HTTP APIs such as `/leads`, `/leads/image`, `/threads/:id/compile`, `/weekly/reports`, `/integrations/merge-portal/pair/preview`, `/integrations/merge-portal/pair/accept`, `/metrics`, `/metric-sets/:id/tree`, `/metric-access-keys`, and Merge Portal APIs such as `POST /api/pair/preview`, `POST /api/merge-requests`, and `GET /api/feedbacks`.
- Super Admin management hierarchy is Product line -> Domain -> Topic -> Subtopic. In the Super Admin UI, L1/root nodes are Domains under the current Product line, L2 nodes are Topics, and L3 nodes are Subtopics. The first Super Admin capability is Domain definition/management inside the current Product line, before managing Topics under each Domain.
- 2026-05-26 acceptance requirement: Super Admin and Topic Setup must be deep-linkable first-level product-line routes. Opening `/product-line/super-admin` should restore the Super Admin surface directly, and opening/clicking Topic Setup should preserve its own route instead of falling back to Topic Desk.
- 2026-05-25 Topic Setup domain-model correction: Topic Setup should first define a clean domain model before further UI expansion. `TopicContributor` is a Topic contribution-source abstraction, not only a person/member table. It must support person contributors (`pic` and `member`) and Topic contributors (`subtopic`) through the same route-key and push-identification model. Subtopic contributors are projected from parent-child Topic relationships, visible in the parent Topic contributors area, and removable only by disconnecting or changing that parent relationship.
- 2026-05-25 Topic Setup flow decision: multiple entry points may open Topic Setup, including Domain detail, Topic Settings, Topic Desk, and Super Admin tree, but all must converge into one progressive single-page setup flow. Draft Topics are local-only until explicit save; draft route keys are preview-only and not copyable; active save requires exactly one PIC; optional metric refs and optional report templates do not block Topic save.
- 2026-05-26 acceptance requirement: saved Topic setup state must survive a page reload in the current prototype/dogfood runtime. A saved Topic must restore its key, name, contributors, generated contributor route keys, and report template raw/parsed Markdown so AI-assisted testing can verify real create/edit/save/reload behavior instead of only smoke-rendering the form.
- 2026-05-26 acceptance hardening: Topic setup persistence must be explicit. If browser/local storage write fails because storage is blocked, private-mode constrained, or quota-exceeded, Merge Portal must not claim the Topic was saved; it should keep the user on the editable state, show a clear local persistence failure notice, and log a structured `topic_setup_persist_failed` diagnostic event.
- 2026-05-26 seed-merge requirement: stored prototype Topic setup state must include a schema version and merge with newer seeded Product line/Domain/Topic fixtures on load. Local user edits may override matching seeded records, but stale stored arrays must not hide newly seeded Domains or Topics after product fixtures evolve.
- 2026-05-25 Topic Setup service boundary: implementation should separate `TopicSetupService`, `TopicHierarchyService`, `ContributorService`, `RouteKeyService`, and `TemplateParserService`. Template parsing should attempt AI parsing when available, fall back to deterministic parsing, and store editable Markdown and prompt artifacts with parser mode/status.
- 2026-05-25 Domain detail correction: clicking a Domain in Super Admin must open a Domain detail page, not the Topic setup form. The Domain detail page should show Product line, Domain key, Domain PIC/email, associated Topic/Subtopic counts, and the Topics under that Domain, with a clear action to create a new Topic in that Domain. Topic definition/editing must expose Domain as an explicit field; Parent Topic is only for Topic/Subtopic tree relationships inside the selected Domain.
- 2026-05-25 Topic draft creation correction: creating a Topic from a Domain must open an unsaved Topic draft first. The draft may show generated keys and route-key previews, but it must not appear in the Domain/Topic tree or become available to other surfaces until the user explicitly saves Topic settings. Leaving the draft without saving discards it.
- 2026-05-23 setup sequence correction: Merge Portal must support a Settings setup flow before normal Cowork use. The first setup step is defining a Topic, including Topic theme/name, optional metrics, optional parent Topic, and contributors. Contributor records include name, email account, role (`pic`, `member`, or `subtopic`), and optional job function. Job function is optional because many future users may default to broad full-stack responsibility.
- Topic setup must have an obvious entry from the regular Topic Desk, not only a small settings icon or a tree-only admin page. The selected Topic scope should expose a visible `Configure Topic` action that opens that Topic's settings detail directly, and the Settings tree should label new-topic creation with user-facing copy such as `New Topic` rather than level jargon like `L1`. Viewing and managing the full all-Topic tree is a Super Admin view, not the default Topic setup experience; during development it may be exposed through a temporary top-right `Super Admin` entry.
- Topic setup should not display inferred or non-decision fields such as hierarchy level, merge-up target, or report cadence. Level and merge target are derivable from the selected parent Topic. Report rhythm is an emergent team habit from actual reporting/push behavior, not a configuration requirement for defining a Topic.
- The parent selector should be labeled `Parent Topic` / `父级 Topic` and use an expandable Topic tree control instead of a flat dropdown. Flat select controls will not scale once teams have many Topics and subtopics; the picker should support tree disclosure and clear parent selection while preventing the current Topic's own subtree from being selected as its parent.
- Topic setup should not have a separate PIC owner field in the Topic definition card. PIC ownership is configured through the Contributors table by assigning a contributor role of `pic`; any stored Topic-level PIC display value should be derived from that contributor role.
- A Topic must have at most one contributor with role `pic`. If a user tries to assign another contributor as PIC while one already exists, Merge Portal should block the role change and show a tip dialog explaining that the Topic already has a PIC. To replace the PIC, the user must first change the existing PIC's role to `member`, then set the new contributor to `pic`.
- When a Topic chooses a parent Topic, the child automatically becomes a `subtopic` contributor of that parent. This is the canonical parent/child management model: parent Topics receive report and signal pushes from child Topics through the same contributor abstraction used for members and PICs.
- Topic parent assignment must be backend-validated. The system must reject parent changes that create a cycle or make the resulting Topic tree deeper than the configured global maximum depth. The default maximum depth is 3 levels; normal product copy should make clear that 2 levels is usually enough and deeper structures should be rare.
- After a Topic and its contributors are saved, Merge Portal automatically allocates a route key for every contributor, including `member`, `pic`, and `subtopic` contributors. Future SPA/Portal communication identifies the source contributor through this route key. Route-key generation, resolution, revocation, and preview belong to Merge Portal and must remain compatible with the `merge-t-<domain>-<topic>-<member-id>` clipboard/pairing handoff.
- Contributor route keys should be operationally copyable from Topic Settings. Each generated route key row should expose a copy icon next to the key, and deleting a contributor row should require an explicit confirmation dialog so PIC/admin users do not accidentally remove route-key routing setup.
- Adding a new contributor should begin as an empty draft row, not a fake `New member`. Merge Portal should not show or copy a default route key for an incomplete row. After the member name is entered, the contributor key and route key should auto-follow the normalized member name unless the contributor key has been manually edited.
- A Topic or subtopic can define its own report template. The PIC may import an offline report-template file; AI parses the document into Markdown and generates a report-production prompt/skill instruction from it. Merge Portal stores both the parsed Markdown template and the editable generated prompt. The PIC can review and edit the prompt from Topic Settings when AI parsing is unsatisfactory. Conceptually, the input is a human report template and the output is the prompt used for later report draft and merge synthesis generation.
- 2026-05-24 Topic Settings save UX correction: contributor and route-key editing must expose an explicit `Save Topic settings` action in the contributor configuration area, not only a generic page-level save button, so users can clearly apply changes after adding or editing contributors.
- 2026-05-24 Topic Settings template import correction: weekly report template setup must expose a visible `Import file` action, not only a paste textarea or parse button. After file import, the UI should show the imported filename, place the extracted text into the template text area, populate parsed Markdown and the generated prompt, and keep both editable before saving the Topic.
- 2026-05-24 Merge Portal diagnostics requirement: Merge Portal must maintain a structured audit/diagnostic event contract for SPA push, feedback pull, route-key resolution, auth/session, Topic admin, Metrics admin, and UI failure paths. Events should carry stable action names, category, result, timestamp, actor where available, Product line/Topic/route context, object identity, request id, idempotency key where relevant, machine-readable error code, and bounded metadata. In the V0 prototype these events may persist to browser localStorage plus an in-memory list, but the contract should be directly portable to server-side DB/admin-log storage later.
- 2026-05-24 Merge Portal route/API error requirement: route preview, merge request creation, and feedback pull must reject failures with stable machine-readable codes such as `route_key_required`, `invalid_route_key`, `unassigned_route_key`, and `inactive_contributor`; SPA and agent clients must not depend on free-text error messages for control flow.
- 2026-05-24 Merge Portal debug harness requirement: the prototype smoke harness must write a structured report artifact under `.tmp/merge-portal-smoke-report.json` so local and CI failures preserve checked files, invariant names, status, and timestamps instead of relying only on console output.
- 2026-05-24 Merge Portal diagnostic harness requirement: the repository must include a runnable diagnostic harness that fails when logging/audit invariants regress. It should check the event contract, API action names, route error codes, auth/Topic/Metrics audit coverage, route-key copy failure handling, trilingual failure copy, API diagnostic test coverage, and prohibited silent failure patterns. The harness report should be written under `.tmp/merge-portal-diagnostic-harness-report.json`.
- Once Topic setup is complete and contributors have route keys, the selected Topic's Cowork pages are the regular operational workspace. Cowork must stay Topic-scoped and expose separate experiences for `Signals` and `Reports`, because signal review and report review will need different UI patterns.
- Cowork `Signals` should show which contributors pushed ideas, badcases, goodcases, insights/key findings, solution hypotheses, or similar high-value Topic signals. Cowork `Reports` should show which contributors' reports are ready and pushed for the selected reporting window. These lanes must stay visually and navigationally distinct even if the PIC synthesis desk later summarizes both.
- Cowork detail pages should support embedded rich rendering for pushed signals and reports. HTML rendering is preferred for the review area because it gives stronger layout and image/media control; Markdown/structured source should still be retained for storage, provenance, prompt input, export, and safe fallback rendering.
- Signal and report field contracts should remain aligned between SPA and Merge Portal. Shared requirements, schemas, fixtures, or harness prompts should explicitly tell implementation agents to update both sides when a signal/report field changes, so SPA push, Portal review, and feedback pull do not drift.
- 2026-05-24 Report Sharing Surface direction: Merge Portal needs a product-line-level reader surface for final PIC-published reports, separate from Topic setup and Cowork production. It replaces email as the canonical browsing/archive surface by making reports discoverable through Product line -> Domain -> Topic -> Subtopic hierarchy and through report output time.
- The sharing surface has two primary reading modes. `By Topic` uses a left Topic directory with ongoing Topics by default and completed Topics under Archive. Selecting a concrete Topic opens the PIC's latest final saved/shared report, with period history as a later affordance. `Recent Reports` shows the latest 100 published reports in reverse chronological order with Topic name, output time, report period, and a report view link.
- 2026-05-24 Report Sharing entry placement decision: the sharing surface belongs in the product-line space as a top-level `Reports` / `汇报` entry beside `Desk` / `工作台`, while `Super Admin` remains a top-right management entry. It should not live under Topic setup or Super Admin because it is a daily reader surface, not a configuration view. The first route is `/<product-line-key>/reports`, with detail routes such as `/<product-line-key>/reports/topic/<topic-key>` and `/<product-line-key>/reports/report/<report-id>`.
- Report detail must use a unified report-rendering component across Merge Portal, future SPA surfaces, and future API/agent consumers. HTML is the preferred displayed artifact for rich AI-compiled reports, while Markdown or structured source must remain stored for provenance, prompt input, export, diffing, and fallback rendering.
- Only final published reports should appear in the sharing surface by default. Drafts, ready pushes, comments, feedback, and merge work stay in Cowork or future feedback-specific designs; this requirement must not revive the removed `Activity` / `My Activity` / `dynamic` surface.
- Future Merge Portal APIs should allow Codex, Claude, and skills to read, update, and publish report artifacts through the same canonical report record, permission model, and unified viewer rather than creating a parallel report display path.
- 2026-05-23 research-review correction: Topic Settings must be a live operating surface, not a disconnected admin mock. Saving Topic definition, parent, contributors, route keys, or report-template prompt must update the selected Topic scope used by the Desk. Parent Topic summary counts and Cowork lists must use the same descendant-inclusive scope, so a parent does not show signal/report counts that are invisible in the active lane. Comments and explicit upward-merge actions must create stateful feedback/notice events rather than demo alerts, because those events are the future SPA pullback surface.
- Cloud Group Portal V0 is PIC-first. The MVP should optimize for the PIC because the PIC owns the merge responsibility and turns member signals into group-visible artifacts, feedback, contracts, and action proposals.
- 2026-05-17 weekly system positioning: weekly reporting remains necessary and should be treated as the primary PIC adoption wedge for Merge Portal. The product should not remove the weekly system; it should avoid making weekly reporting an isolated manual editor. Weekly reports are the default management ritual and synthesis entry point, while SPA's differentiated value is preparing report-ready material from daily fragments before the weekly deadline.
- 2026-05-19 reporting generalization: weekly reporting remains the first V0 wedge, but the product model and copy should generalize toward `reporting` as a cadence-flexible activity. A Topic may merge every 3 days, weekly, biweekly, monthly, or ad hoc; SPA and Merge Portal should not hard-code user understanding to Friday-only weekly behavior.
- Product positioning should be expressed in three user-facing promises:
  - For members: SPA makes weekly reports no longer depend on memory. During the week, SPA captures ideas, badcases, cases, discussions, webpages, and AI conversations; at week end, the member mainly confirms, edits, and fills gaps.
  - For PICs: Portal makes weekly reports more than collected documents. It turns member pushes into template-section coverage, risk gaps, contribution visibility, group synthesis, and action proposals.
  - For the group: weekly reporting becomes the main collaboration merge ritual. Badcases, ideas, gaps, and actions can be absorbed through the weekly report structure instead of staying scattered across IM and personal notes.
- V0 has two co-primary priorities: `Weekly Synthesis Cockpit`, where the PIC opens Portal by default into the weekly synthesis surface, and `Member Push Readiness`, where a member's SPA clearly shows whether this week's material is sufficient and whether the Project/Topic is push-ready.
- 2026-05-17 implementation detail: `Member Push Readiness` should appear in local Project Reports and summarize three checks: weekly source material in the selected knowledge window, report state for the selected week, and route readiness from an enabled merge-trigger Project/Topic key with a parseable `push_route_key`. A green readiness state must still mean "ready for explicit approval", not "already pushed".
- Local Project/Topic keys should persist an optional `push_route_key` in the canonical `merge-t-<domain>-<topic>-<member-id>` format. SPA displays Topic Group and member metadata returned by Merge Portal instead of parsing identity locally.
- Merge is a PIC-governed promotion decision, not raw sync. V0 should merge only approved, summarized, provenance-backed personal outputs such as ideas/proposals, evidence or badcases, decisions, open questions/gaps, report highlights, action candidates, and contract candidates.
- 2026-05-16 merge input decision: V0 has two primary merge lanes. Lane 1 is member weekly reports pushed into the group portal; the PIC can see who has pushed, who has not, and which reports need review. Lane 2 is default-shared group signals such as badcases, ideas, and similar PIC-managed items.
- 2026-05-19 merge model clarification: topic report pushes and signal pushes should remain the two canonical merge lanes, but the report lane should be described as `member report` in product language whenever possible so the same model works across non-weekly cadences.
- This two-lane model intentionally simplifies the V0 design: the portal should not start as a generic group knowledge base, generic collaboration workspace, or all-purpose artifact intake.
- In product language, Lane 1 is `Reports` or `Member reports`, and Lane 2 is `Signals`. A signal can be an idea, badcase, analysis, solution hypothesis, open question, or other high-signal fragment that deserves Topic-level attention before or outside a formal report.
- Weekly report pushes should track member, week, project/scope, push status, source summary, evidence quality, PIC review state, and whether the report produced feedback, group digest content, action proposals, or contracts.
- 2026-05-16 weekly template merge update: the weekly report lane should be template-aware. It must not treat each weekly push only as a whole document; it should expose template-section coverage and merge by section, sub-topic, and direction.
- Topic Group weekly synthesis should support these template sections: progress/metrics, this-week sub-topic progress, next-week plan/target, reusable positive/negative conclusions, key insights/thinking, findings/problem-solving rows, PIC thinking by owner/direction, and industry references with key points.
- Weekly template section state should include ready, weak evidence, missing, conflicting, and accepted. PIC feedback should be able to target a specific section and requested next step.
- L3, L2, and L1 weekly syntheses should preserve the same section contract so weekly material can roll upward without manual rewriting.
- Badcases, ideas, and similar group-bound signals are share-default once submitted to the group lane, but they still require provenance, source summary, redaction state, and PIC management before becoming accepted group artifacts or actions.
- 2026-05-16 signal-feedback decision: feedback should arise naturally from comments on a signal data structure, not from a standalone feedback-first workflow. A pushed idea, badcase, weekly report, or weekly template section should accept comments from PICs or peer members, and comments intended for the source member become pullable feedback events.
- 2026-05-19 feedback propagation clarification: a Portal feedback event can be produced by direct comments, by an explicit upward-merge action, or by later upper-topic comments on merged material. The resulting feedback should preserve author, layer, route context, and source linkage so both intermediate PICs and original contributors can receive the relevant pullback into SPA.
- SPA should implement two collaboration APIs with Merge Portal: push selected signals to the portal's merge request API, and pull relevant feedback from the portal's feedback API.
- SPA should implement a Merge Portal pair API boundary before push/pull: preview by route key, then accept pair. Accepting the pair should be idempotent: reuse an existing local Topic and routing key when present; otherwise create the Topic and route key.
- 2026-05-26 Merge Portal launch-domain setting: SPA Settings must expose a configurable Merge Portal domain/origin, defaulting to the local development host during development. Pair preview, pair accept, and My Metrics `metrics_list` calls should derive their Portal endpoints from that setting so the production Merge Portal domain can be adopted by changing configuration rather than code.
- SPA push scope includes ideas, badcases, and weekly reports or weekly report sections. Each push must include route identity, source type, target local signal id, title/summary/body, provenance, redaction state, and idempotency key.
- SPA feedback pull should use route identity and cursor semantics. Returned feedback must include feedback id, target local signal id, portal source id, author name/key/role, comment body, requested next step when present, visibility, timestamp, and next cursor.
- Pulled feedback should render under the corresponding local idea, badcase, report section, or thread in SPA, including who gave the feedback. Feedback should not be presented only as a generic notification or separate inbox item.
- Feedback-bearing signals should not create unlimited back-and-forth loops by default. After feedback is pulled, SPA should offer an LLM compile pipeline that either creates a new/revised idea/thread with feedback provenance and AI supplement, or recommends close/archive with reason.
- Re-pushing a compiled output back to Merge Portal requires explicit member approval. The compile pipeline must not silently mutate the original signal or automatically start a new sync loop.
- 2026-05-23 Activity cleanup decision: Merge Portal should not expose `Activity` / `My Activity` / `动态` as a current top-level page, navigation item, or tracking lens. Feedback creation and display remain attached to selected reports/signals for now; feedback will return later through a separate new design rather than the old Activity surface.
- Merge Portal V0 prototype should expose the collaboration contract in-product: `POST /merge-requests` for SPA push, `GET /feedbacks` for SPA pull, target local signal id for reattachment, feedback author identity, and compile/archive next step.
- 2026-05-23 user-story-led redesign update: the default workspace should be a `PIC Synthesis Desk`, not a set of equal pages. `Signals` should become a source lane/filter inside the desk, `Actions` an output lens, and Admin/Settings a low-frequency utility. The former `Feedback` / `Activity` tracking lens is removed from current V0 and will be reconsidered only as part of a new feedback design.
- The `PIC Synthesis Desk` should use a three-part layout: left source rail, center synthesis canvas, and right context rail. The center synthesis output and template-section coverage should be more visually important than the source queue.
- Source rail groups should include weekly pushes, default-shared signals, missing/late contributors, and child Topic Group syntheses for roll-up mode.
- 2026-05-17 five-round PRD reflection update: the next UI simplification should default the left rail to `Needs Action` rather than exposing all source categories equally. Weekly pushes, signals, missing/late contributors, and child syntheses can remain as filters or conditional modes.
- The center canvas should make the synthesis draft/readiness the dominant first-view object. Selected source detail, provenance, redaction, and history should be supporting evidence, not the main visual object.
- The right context rail should show one recommended next action before exposing all decision chips. Advanced decisions can live behind `More actions`.
- SPA sync/API details such as `POST /merge-requests`, `GET /feedbacks`, route, cursor, and target local signal id should be collapsed under `Sync details` by default; PIC-facing copy should say who receives feedback and where it will attach.
- `Outcomes` should not remain a prominent visible lens until accepted outputs, action proposals, or contracts are stateful. `Activity` / `Feedback` should not remain a current visible lens; feedback will be redesigned separately while source-level comments remain available.
- 2026-05-16 topic group decision: V0 needs Topic Group routing, but Topic Group management is not a high-frequency homepage function. Admins/PICs should access the full left classic collapsible L1/L2/L3 tree and right settings panel from Admin/Settings, while the main PIC workspace shows only a compact Topic Group selector, breadcrumb, or scope chip.
- Topic Groups support a tree with maximum depth `L1`, `L2`, and `L3`; V0 does not support L4 or arbitrary-depth topic trees.
- Topic Group keys should be human-readable and hierarchical, such as `growth`, `growth.checkout`, and `growth.checkout.refunds`.
- Topic Group hierarchy enables layered upward merge: L3 accepted material can merge into its L2 parent, and L2 synthesis can merge into its L1 parent. In the Admin/Settings UI this should appear as collapsible tree navigation plus a simple merge-up target field rather than a separate diagram or flat card list.
- Topic Group V0 should support adding a top-level L1, inserting a child under L1/L2, saving settings, deleting only leaf Topic Groups, blocking duplicate keys, and blocking child insertion under L3.
- Local Project/Topic keys are the personal-side counterpart to cloud Topic Group keys. They help SPA recognize a fragment's intended project/topic and can mark it as a local merge-up candidate before the user decides whether to promote it into the portal.
- Merge outputs should be explicit: accepted proposals become `GroupArtifact`; incomplete proposals become `MergeFeedback`; execution-oriented proposals become `ActionProposal` or `GroupContract`; duplicate or unsafe proposals become rejected/archived decisions with reasons.
- V0 preparation should produce a concrete contract for `Group`, `TopicGroup`, `GroupMember`, `MemberReportPush`, `TopicGroupWeeklySynthesis`, `GroupArtifact`, `MergeProposal`, `MergeFeedback`, `GroupContract`, and `ActionProposal`.
- The first portal surface should focus on the PIC producing a Topic Group scoped weekly synthesis, while still exposing source review, group-visible merged artifacts, fast structured feedback to contributors, member report summaries, group contracts, unresolved questions, and PIC action proposals.
- Cloud Group Portal V0 should include these primary pages: Group Home, Merge Inbox, Feedback, Artifacts, Weekly/Reports, Contracts, Action Proposals, Members, and Settings.
- 2026-05-16 decision: the first V0 prototype should be a PIC `Merge Workbench` rather than the full page inventory. The workbench combines queue, proposal detail, provenance/redaction preview, decision chips, and embedded feedback composer into one review flow.
- 2026-05-16 expert layout review correction: the queue-driven `Merge Workbench` layout is provisional and should evolve into a `PIC Weekly Synthesis Cockpit`. Topic Group must be visible as compact work scope, not as a full tree on the homepage.
- 2026-05-16 user correction: Topic Group is not a high-frequency function. Full Topic Group tree and hierarchy editing should live under Admin/Settings; the primary work surface should show only a Topic Group selector, breadcrumb, or scoped chip.
- 2026-05-16 entry placement correction: Admin/Settings is a low-frequency utility entry and should not appear in the primary business navigation. It should be opened from a conventional top-right settings icon or a left-bottom utility area.
- UI design direction: the first prototype should use a dense PIC synthesis layout with compact Topic Group scope control, top scope bar, main selected-topic weekly workspace, and sticky context rail. It should not use a chat-first, social-feed, wiki, generic dashboard, broad portal-home layout, queue-first layout that hides the synthesis output, or homepage dominated by Topic Group administration.
- The selected Topic Group default workspace should be `Weekly Synthesis`, showing push roster, template section coverage, source snippets/provenance, and `TopicGroupWeeklySynthesis` output preview for the selected week.
- The weekly report lane should appear as source coverage inside Weekly Synthesis rather than the primary navigation model. Badcases, ideas, and similar group-bound signals should live in a `Signals` tab or lane for the selected Topic Group.
- Topic Group settings should be accessed from Admin/Settings with a classic L1/L2/L3 tree plus selected group identity fields for Topic ID key, name, parent Topic, description, and contributors. PIC ownership is assigned through the contributor role selector, not a standalone Topic identity field.
- Admin/Settings should configure member push keys. Each member in a Topic Group should have a stable member key so an incoming push can resolve both the Topic Group and contributor from a route such as `merge-t-growth-checkout-mina`.
- Push route keys are intentionally human-transferable in V0. The portal shows/copies the computed route, the PIC or admin gives it to the member offline or through existing IM, and the member saves it in their local SPA Project/Topic settings.
- The canonical push route format is `merge-t-<domain>-<topic>-<member-id>`. The portal resolves the route key through its route registry to the Topic Group and contributor/member row.
- A member's local SPA must attach the saved `push_route_key` to every pushed weekly report summary, badcase, idea, merge proposal, action candidate, or contract candidate. Without a route key, SPA can create local drafts but must not present the push as configured.
- If the portal cannot resolve a route, it should reject the push into an actionable error state such as unknown topic group, unknown member key, disabled member, or route revoked.
- Admin/Settings must not show real-time weekly operational statistics such as pushed, missing, late, feedback, child count, or routed-item count; those belong in Weekly Synthesis.
- The right decision rail should become a context rail that changes based on selected member, weekly template section, report, badcase, idea, child Topic Group synthesis, or missing contributor.
- PIC feedback should be convenient and structured: accept with rationale, reject with reason, request clarification, request evidence, suggest redaction/rewrite, convert to action, or assign/follow up as a group contract.
- Feedback should preserve routing intent: private to contributor, group-visible note, local PIC note, or sync-back item for the contributor's personal SPA when allowed.
- 2026-05-25 Topic page workflow update: the Topic operating page should have two main areas, `My Work` and `Topic Review`. Members default to `My Work`; PICs default to `Topic Review`; both roles can switch because PICs are also contributors and members can peer-review same-Topic work.
- Portal-visible submitted reports and signals are `proposal` contributions, not drafts awaiting a second Portal confirmation. `draft_local` is reserved for SPA or external agent tools before a push. Source contributions should avoid heavyweight states such as `in_review`, `accepted`, `published`, or `archived`; merge creates usage/provenance links, while acknowledgement is represented as feedback.
- Same-Topic members can give peer feedback to other contributors by default. Peer feedback is topic-visible and pullable by the source contributor's SPA. Feedback types should include `comment`, `ack`, `interesting`, `need_more_offline_discussion`, `request_change`, `merged_into_draft`, and `merged_up_notice`.
- Source owners may revise their own submitted proposals through revisions. Report revision should primarily use a `talk to agent` / agent-assisted editing flow; text signals can be directly edited; image, screenshot, HTML, or other hard-to-edit signal artifacts should use comments or clarification feedback instead of direct source mutation.
- Signal kinds should be registry-driven and extensible. Adding or changing kinds such as idea, badcase, goodcase, key finding, solution, or gap should update registry/filter/copy behavior without changing the merge, revision, usage-link, or feedback architecture.
- 2026-05-26 Topic Domain knowledge repo direction: each Domain should own one Git-backed knowledge repository for published Topic product knowledge. Merge Portal DB remains the workflow/state source for reports, signals, feedback, proposals, drafts, review decisions, and audit records; the Domain Git repo stores only approved weekly reports and reviewed knowledge artifacts. The repo is not a raw work dump and must not contain unapproved drafts, raw signals, private SPA material, or broader code assets.
- Domain knowledge repo structure should be Topic-first. The repo root has `index.md`; `domain-memory/` stores Domain-level approved memory; `topics/<topic>/current/` stores latest Topic memory; `topics/<topic>/history/<period>/` stores weekly report artifacts; `weekly-index/<period>.md` indexes Domain weekly output; and `archive/<year>/` stores older time-based history. Product line access is controlled by GitLab repo permissions rather than a new Merge Portal file-level permission model.
- Weekly report publish should enqueue an asynchronous Git submit task that writes `report.md`, `report-manifest.json`, and weekly index updates to the Domain repo. Git commit success is not part of the foreground publish success path. Drafts, proposals, raw pushes, and signals stay in Portal DB/SPA and do not enter Git.
- Git submit tasks should be visible in Audit Log with status `queued`, `running`, `success`, or `failed`, target paths, commit hash, source object id, requested actor, and error details. Failed tasks can be retried. Rollback V0 should stay simple: PICs correct content by publishing a new version or overwriting current memory, while Git history and audit log provide traceability.
- Knowledge distillation should be manually triggered by Topic PICs, not run by scheduled AI scans. After a report is published, Merge Portal should show a light prompt to start knowledge distillation. Only after the PIC starts a session should AI scan reports, signals, feedback, usage links, and existing current memory to generate knowledge experience cards with evidence refs, confidence, reusable lesson, conflicts/open questions, and suggested target path.
- Knowledge distillation must expose a Domain-level prompt/skill configuration in Merge Portal so PICs can inspect and tune the AI scan instructions, evidence policy, and output contract. Saving the config creates a new version, and each distillation session records the prompt config id and version it used for auditability.
- Topic PICs can edit, merge, reject, approve, or nominate knowledge experience cards. Approved Topic memory enqueues a Git submit task into the Topic current memory path. Domain memory candidates require Domain PIC review before entering `domain-memory/`.
- Domain PIC should have a Knowledge Audit page showing distillation history, Domain memory candidate review, related Git submit tasks, and a warning icon/tip for ongoing Topics that have no knowledge distillation in more than 30 days. The product should not automate the offline reminder workflow between Domain PIC and Topic PIC in V0.
- 2026-05-26 acceptance requirement: Knowledge Audit testing must cover the full manual path from a published report prompt to knowledge distillation, card approval, Topic memory Git task creation, and returning to Knowledge Audit with the queued memory task still visible.
- SPA synchronization should be simple file sync from the Domain Git repo with directory filtering, not a Memory Index API. SPA should include `domain-memory/`, ongoing Topic `current/`, recent Topic history, and optionally recent `weekly-index/`, while excluding `archive/`, inactive/completed Topic directories, and older history outside the retention window. Synced local memory should preserve provenance such as repo URL, commit, file path, product line, Domain, Topic, and synced time.
- V0 must preserve a clear privacy boundary: raw personal Leads, private notes, chat transcripts, and unapproved Project artifacts stay local by default.
- Implementation note (2026-05-26): V0 uses a local prototype queue and fixture-backed Git submit tasks. Git commit execution remains asynchronous and auditable; foreground report publish success is Portal visibility plus queued task creation.
- 2026-05-26 AI-assisted acceptance requirement: current-branch feature acceptance should be recorded under `test-plans/` with explicit user cases and repeatable automation where practical. The V0 automated acceptance layer must cover SPA Brain runtime/agent/skill visibility, removal of user-facing Gaps navigation, Merge Portal Super Admin and Topic Setup deep links, saved Topic setup reload behavior, storage-failure handling, stale setup-cache seed merge, corrupt setup-cache fallback, and the report -> distillation -> approved Topic memory -> Git task flow.
- 2026-05-26 acceptance runner reliability requirement: Playwright acceptance scripts that start local SPA/Merge Portal processes must clean up child processes on normal completion, SIGINT/SIGTERM, spawn errors, uncaught exceptions, and unhandled promise rejections. Generated screenshots, logs, and browser assets must live under ignored run-specific artifact directories, not fixed commit-specific paths.

Reference:

- See `prd/group-communication-ost.md` for the opportunity solution tree and experiment backlog.

### Interfaces For Agents

Requirements:

- SPA exposes a local HTTP API for the desktop app and external callers.
- SPA exposes CLI commands for capture and weekly draft generation.
- SPA exposes an MCP server so Codex or other agents can capture, query, process, and update memory.
- All interfaces must use the same local SQLite memory.
- 2026-05-14 update: SPA should expose Agent API concepts for external skills and agents to deliver messages, not only CRUD-style memory writes.
- Agent API message delivery should support structured sender identity, source connector or skill name, text/body, attachments metadata, desired routing mode, and optional target project/topic hints.
- Skill-delivered messages should reuse the same InboundMessage -> chat/Lead/agent action routing model as IM integrations.
- Agent API credentials, route configuration, scopes, and health should live under Agent > Integrations or Agent > Agent API, not under Brain.
- 2026-05-17 update: the repository should include installable Codex and Claude Code skill packaging for explicit agent-session capture into SPA. V0 may post directly to `/leads` as a local Inbox Lead while preserving source metadata; future routing can move through Agent API/InBoundMessage without changing the user-facing skill prompt.
- 2026-05-17 office IM update: Agent API should expose `POST /integrations/office-im/messages` as the V0 local relay endpoint for SeaTalk-like office IMs. Provider-specific auth/signature verification remains future connector work, but the inbound payload and idempotent routing contract should be stable now.

MCP tools:

- `capture_lead`
- `query_leads`
- `process_lead`
- `query_threads`
- `capture_memory`
- `query_memory`
- `create_weekly_draft`
- `update_memory_status`

Acceptance criteria:

- `npm run mcp` starts the local MCP server.
- MCP tools return structured JSON text responses.
- CLI, API, desktop UI, and MCP write to the same store.
- A future skill can send a message into SPA and have it become a Lead through the same path as Telegram `/lead`.
- A future skill can send a message into SPA Chat and receive a response when the route is configured for chat.
- A Codex or Claude Code session-capture skill can be verified locally with a dry-run payload and a real `POST /leads` capture when SPA core is running.
- A SeaTalk-like office IM relay can send a normalized message to the office IM endpoint and receive the created or reused `InboundMessage` plus created or reused Lead when auto-routing is enabled.

## New Requirement: PRD Memory

Requirement:

- The repository must keep product requirements in a `prd/` directory.
- Requirements, prompt behavior, workflow decisions, and acceptance criteria should be summarized into markdown files.
- Future requirement changes should be automatically consolidated into the PRD files when practical.
- Raw or unclear requirements should be parked in `prd/inbox.md` until clarified.

Acceptance criteria:

- `prd/requirements.md` holds the canonical product requirements.
- `prd/brain-prompts.md` holds prompt-derived behavior requirements.
- `prd/change-log.md` records dated requirement changes.
- `AGENTS.md` instructs future coding-agent sessions to update PRD files when user requirements change.

## 2026-05-25 - Inbox Compile V0 Behavior

- Inbox Compile V0 directly materializes one primary artifact from a Lead when AI compile succeeds.
- Successful compiled Leads move to `materialized` and leave the active Inbox. The source remains available through artifact trace.
- Business ambiguity, ordinary knowledge points, ordinary todos, or unclear target intent should become `follow_up`.
- Technical/model/asset/vision/JSON failures keep the Lead retryable in Inbox with compact failure diagnostics.
- User-facing artifacts use lean natural-language cards. Hidden provenance, stage trace, prompt/model metadata, and correction feedback live in metadata/Trace.
- User corrections are recorded locally as compile feedback events and may inform future Admin prompt-quality workflows only after explicit opt-in and redaction.

## 2026-05-26 - Topic Report Composer

- Topic pages should evolve from passive aggregation into a Topic output workbench. The primary job is helping the user produce member reports, pushable signals, and durable conclusions from recent Topic material.
- The default report composer uses a two-zone layout: a left `Latest 50 Signals` lane and a large `AI + Human Co-editor` draft surface with report focus notes above it.
- The left signal lane shows the latest 50 Topic signals by time descending, paginated 10 per page. It is not AI-ranked by default.
- Signal candidates include Follow-up, Badcase, Goodcase, Idea, Insight/Finding, SeaTalk digest outputs, Telegram/Agent capture-derived artifacts, and user-authored focus-note signals.
- Users select report source material by checking signal cards. Checked signals feed the current report draft and become candidates for later signal push.
- There should be no global `Select high value` or `Open source` action in the lane. Selection is done through checkboxes; source/provenance detail can be opened from an individual signal card.
- Report focus notes are a freeform area where the user writes the points they want the report to express. The copy should not imply the user is merely filling system-missing thoughts.
- Report focus notes always feed the report draft. There is no `Include in report` checkbox.
- A compact optional `Also push this as signal` checkbox controls whether focus notes should become a pushable signal candidate.
- AI highlight is a manual action. It may temporarily reorder, badge, or annotate the latest 50 signals using Topic knowledge and the previous Topic report, but it must not auto-select, modify source signals, or push anything.
- AI highlight comment notes must be short: at most 25 English words or an equivalent concise Chinese length.
- AI report generation should use selected signal snapshots, report focus notes, previous report context when available, and the synced Merge Portal member report template. It should follow the template as much as possible without inventing unsupported source material.
- The main report draft must be directly editable by the user and support small AI writing actions such as sharper rewrite or concise rewrite.
- Readiness, missing evidence, privacy, route, and template checks should appear only when the user saves/submits/pushes. Do not keep a permanent Review Rail in the normal composer.
- External signal/report push requires explicit human approval and must preserve provenance and redaction boundaries.

## 2026-05-26 - Doc Import Skill And Document Lead Splitting

- SPA should support an offline document import path that helps users keep their existing document-writing habits while converting useful document content into reviewable work assets.
- V0 should start with local Word `.docx` import instead of Google Doc live import because Google Doc account, link, and permission handling adds avoidable adoption and implementation risk.
- Importing a document should create exactly one parent Lead in the Inbox list. It must not immediately flood the Inbox queue with many child Leads.
- The parent Lead detail page should become a lightweight document decomposition workbench. It shows source summary, parse result, split proposals, actions, and trace.
- Child candidates from the document are `SplitProposal` records attached to the parent Lead until the user confirms or materializes them.
- Split proposals may represent progress, problem, risk, idea, badcase, goodcase, metric clue, next plan, insight, or report-source-only material.
- Each split proposal should show suggested title, summary, suggested target type, suggested Topic, source paragraph references, confidence, and reason.
- Users can ignore, edit, confirm as Lead, or compile a split proposal into Idea, Badcase, Goodcase, Follow-up, or Insight. Batch confirm and batch compile should require explicit preview/confirmation.
- Confirming a proposal as a child Lead or compiling it to an artifact must preserve `parent_lead_id`, `split_proposal_id`, source document metadata, and source paragraph/block provenance.
- Low-confidence proposals should not be selected by default in batch actions.
- The parent Lead should track which split proposals were proposed, ignored, confirmed as Leads, materialized as artifacts, or superseded, so refresh/retry does not duplicate work.
- Doc import should be modeled as three Skills rather than one monolithic prompt:
  - `Document Parse Skill`: converts `.docx` and future formats into a `DocumentTextPacket` with headings, paragraphs, table text, block ids, source positions, and parser warnings.
  - `Document Split Skill`: uses parsed text plus existing Topics, report templates, artifact taxonomy, Metrics concepts, and Merge Portal concepts to propose split candidates and reasons.
  - `Inbox Compile / Materialization Skill`: reuses the existing Inbox Compile path to convert selected proposals into formal child Leads or artifacts.
- Parsing, splitting, and materialization failures must be independently retryable. A parse failure keeps the parent Lead with file metadata; a split failure keeps parsed text and offers retry split; a materialization failure leaves the affected proposal actionable.
- Future PDF, Markdown, HTML, Google Doc export, and web article support should add parser adapters that emit the same `DocumentTextPacket` contract without changing the parent Lead detail workbench or split proposal model.
- Doc import must not automatically create Topics, push to Merge Portal, upload source documents, or rewrite the user's original document.
- See `docs/superpowers/specs/2026-05-26-doc-import-skill-design.md` for the approved design.

## 2026-05-26 - SeaTalk V0 Usability Loop

- The next SeaTalk priority is the V0 usability loop, not Group Tracking or command execution.
- The target user experience is: configure intentional SeaTalk sources, run or observe a sync, understand connector health, and confirm resulting SeaTalk Leads in Inbox with preserved provenance.
- The first implementation slice should be demo-first: use a mock configured self-chat source to validate the full settings -> sync -> Inbox Lead -> Lead detail -> AI Compile path without requiring real SeaTalk local data access.
- The user-facing UI should continue to present `SeaTalk` as the source. Later, self-chat, and relay/bot paths remain internal provenance or diagnostics unless a future design promotes them.
- The design should cover Integrations/Capture source status, manual sync actions, clear failure/warning copy, Lead list/source display, and Lead detail provenance.
- The design should avoid broad SeaTalk monitoring, normal mentions/replies/unread capture, direct self-chat command execution, and raw group-message Inbox flooding.
- See `docs/superpowers/specs/2026-05-26-seatalk-v0-usability-loop-design.md` for the approved design.

## 2026-05-26 - Artifact Detail Working Surface

- Artifact detail pages for Follow-up, Badcase, Goodcase, Idea, and Verification/Insight should prioritize a rich AI-organized body over form-like fields.
- The rich artifact body should be rendered from safe structured sections and media refs, not arbitrary HTML injection.
- Badcase and Goodcase details should show image evidence when available. Idea and Follow-up details may collapse images unless the image is central to understanding.
- Artifact pages should support compact type-specific AI actions that produce proposal comments below the artifact body.
- Proposal actions must use an AI proposal plus human approval model. Users can apply, edit then apply, dismiss, or ask again with steering instructions.
- Artifact pages should expose lightweight reuse intent markers: `Use in report` and `Push as signal`.
- Topic report composer should surface artifacts marked for report or push-as-signal, while preserving the default latest-50 signal browsing model and manual AI Highlight behavior.
- V0 storage for rich artifact body, proposal history, and reuse intent may live in `threads.meta_json` behind typed adapters instead of adding first-class tables.

## Open Questions

- Should SPA treat `Capture` as always creating both a memory entry and a lead, or should the user choose the destination?
- Should project classification use only local heuristics until Brain is enabled, or should Brain become the default when configured?
- What weekly report templates are required for the user's real reporting format?
- Which future thread types should be added after `idea` and `gap`?
- Should PRD updates become an MCP tool or remain a repository documentation workflow for now?
