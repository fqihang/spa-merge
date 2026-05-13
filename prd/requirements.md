# SPA Product Requirements

Last updated: 2026-05-13

## Product Summary

SPA, short for S Personal Assistance, is a local-first, agentic work-intelligence product. It starts from raw leads, runs AI/agent processing pipelines, and turns work signals into reviewed knowledge, decisions, reports, PRD updates, cases, and follow-up artifacts.

The product should feel like an always-present desktop companion rather than a standalone web page. It has a macOS Dock app, menu bar entry, quick capture entry point, local HTTP API, CLI, and MCP server so the user and coding agents can write into the same memory base.

## Target User

Primary user: a Mac-based knowledge worker who frequently works across projects, meetings, product research, cases, follow-ups, and weekly reporting.

Key needs:

- Capture work fragments quickly before context is lost.
- Classify raw input into project/topic memory without heavy manual filing.
- Separate raw leads from validated knowledge.
- Preserve uncertainty as questions or gaps instead of pretending everything is known.
- Reuse accumulated memory for weekly reports and future project reasoning.
- Let agents such as Codex interact with the same local memory through MCP and HTTP APIs.

## Product Principles

- Local-first: the primary data store is local SQLite under `~/Library/Application Support/SPA/memory.sqlite`.
- Traceable: summaries, tags, and generated drafts should stay connected to raw inputs.
- Conservative: Brain output must not invent facts that are not present in the source material.
- Human-in-the-loop: uncertain items should become gaps or questions for the user.
- Conversational: the assistant must have a first-class chat surface for asking, searching, summarizing, and discovering from local knowledge.
- Extensible: threads use typed records plus JSON metadata so future plugins can add more thread types.
- Prompt-editable: Brain behavior must be configurable through user-editable prompts.
- Multi-interface: desktop UI, HTTP API, CLI, and MCP server should operate on the same data.
- Feature/data separation: user-facing functions such as Inbox, Today, Archive, and Weekly are product surfaces; they must not be modeled as fake projects or business ownership values.
- Lead initiated: leads are the primary starting point for agentic processing. Inbox remains a user-friendly function for viewing and processing active leads, but the underlying data object is Lead.
- Agentic pipeline: AI processing should be represented as visible pipeline/agent work that creates proposals and artifacts, not as hidden automatic mutation.

## Product Model

SPA separates product surfaces, domain data, and workflow states.

Product surfaces:

- `Today`: cockpit for current work signals, review needs, and recent activity.
- `Chat`: conversational assistant over local knowledge and Brain model configuration.
- `Inbox`: lead processing queue and workbench. Inbox is a feature, not a project and not a data entity.
- `Projects`: real business projects, topics, or areas.
- `Artifacts` or knowledge views: confirmed memory, cases, threads, decisions, PRD updates, and reports.
- `Weekly`: report generation and review workspace.
- `Agents`: model, prompt, and pipeline configuration.
- `Archive`: recovery and audit view for archived objects.

Domain data:

- `Lead`: raw business signal that starts processing.
- `PipelineRun`: one execution of an AI/agent processing flow for a lead or artifact.
- `AgentStep`: one agent's work inside a pipeline run.
- `Artifact`: generated or confirmed output such as memory, thread, case, report, PRD update, task, or decision.
- `Project`: true business ownership or classification context.
- `MemoryEntry`: confirmed reusable knowledge, not raw input.
- `Thread`: ongoing idea, gap, research, or decision line.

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
              -> Case Library Item
              -> Task / Follow-up
```

## Implemented Scope

### Desktop Shell

- SPA runs as a local Electron desktop app named `SPA`.
- The app uses a macOS Dock identity and menu bar tray presence.
- Quick capture is available from the app and via the global shortcut `CommandOrControl+Shift+Space`.
- Closing the window hides the app instead of quitting it.

Acceptance criteria:

- `npm run dev` launches Vite, the local core service, and the SPA desktop shell.
- The app can focus the capture field from the tray or shortcut.
- The product name appears as SPA in the app shell.

### Capture, Leads, And Memory Entries

Supported entry types:

- `progress`
- `risk`
- `idea`
- `badcase`
- `goodcase`
- `decision`
- `todo`
- `gap`
- `note`

Supported entry statuses:

- `raw`
- `triaged`
- `confirmed`
- `used`
- `archived`

Requirements:

- The user can capture project updates, ideas, cases, risks, todos, decisions, knowledge gaps, and notes as leads.
- New capture should default to creating a Lead that appears in the Inbox feature.
- 2026-05-13 update: core/API capture semantics must default to Lead creation across the default capture path; confirmed MemoryEntry creation remains available through explicit memory-entry APIs for reviewed knowledge.
- MemoryEntry represents confirmed reusable knowledge. It should be created after triage, review, or explicit user confirmation.
- Raw lead content must be preserved.
- Unassigned or not-yet-classified project association must be represented as empty, null, or undefined; it must not be stored as an `Inbox` project assignment.
- Confirmed memory entries should be searchable by project, topic, type, status, text, and date range.
- Archive must hide entries from active views while keeping them in storage.

Acceptance criteria:

- Inbox capture creates a lead, not a fake `Inbox` project entry.
- `POST /entries` remains available for confirmed memory creation and compatibility.
- `GET /entries` supports filters for project, topic, type, status, text, and date.
- `PATCH /entries/:id` updates mutable entry fields.
- CLI capture can save a lead or confirmed memory entry depending on command semantics.

### Inbox Feature And Lead Processing

Requirements:

- Inbox remains a user-facing feature because users understand it as the place to handle newly captured and pending work.
- Inbox must not be stored as a project, project name, topic, or durable business classification.
- Raw or uncertain information should appear in Inbox as a lead before becoming durable knowledge.
- Leads must support source, raw content, summary, status, knowledge tags, classification tags, and metadata.
- Lead statuses are `inbox`, `triaged`, `threaded`, `merged`, and `archived`.
- Inbox should show active leads and support queue filters by source, status, priority, tags, and text when useful.
- Inbox should expose processing actions such as run pipeline, approve proposal, create memory, create thread, ask follow-up, archive, or dismiss.
- Running triage/pipeline should materialize eligible leads into thread proposals such as idea or gap. A visible `triaged` status alone is not enough if the lead contains an actionable idea or missing-context signal.

Acceptance criteria:

- `POST /leads` creates a lead.
- `GET /leads` lists leads with status, source, text, and limit filters.
- `PATCH /leads/:id` updates summary, source, status, tags, and metadata.
- `POST /leads/:id/process` runs the thread proposal step, avoids duplicate active threads for the same lead/type, and marks the lead `threaded` when proposals exist.
- Projects list and project stats never show Inbox as a project.
- Dashboard Inbox count comes from leads needing attention, not entries assigned to a fake project.

### Chat Assistant

2026-05-13 requirement:

- SPA must provide a dedicated Chat page because the product is the user's assistant, not only a memory CRUD surface.
- Chat must use the active Brain large-model provider configured in the Brain page.
- Each chat request should package the most recent 30 days of local knowledge as model context.
- Local knowledge context should include recent leads, threads, confirmed memory entries, and weekly reports when available.
- Chat should support knowledge search, knowledge summary, knowledge prompting, knowledge discovery, and follow-up thinking.
- Chat responses should combine local knowledge plus Brain reasoning, while keeping missing evidence and speculation visible.
- Chat should help the user manage knowledge, find knowledge, discover connections, and extend thinking into next questions or actions.

Acceptance criteria:

- The primary navigation includes a Chat page.
- `POST /chat` accepts a user message and optional conversation history.
- `POST /chat` selects the active or configured Brain provider and fails clearly if provider settings are incomplete.
- `POST /chat` sends a chat assistant prompt plus recent local knowledge context to the LLM.
- Chat UI exposes modes for ask, search, summarize, and discover.
- The UI shows the latest local context sources considered by the model.

### Threads

Requirements:

- Leads can be processed into typed threads.
- Initial thread types are `idea` and `gap`.
- Thread statuses are `open`, `in_review`, `merged`, and `archived`.
- Idea threads should preserve the problem, description, tags, lead source, and next-step context.
- Gap threads should preserve the question, optional human answer, source, and tags.
- Threads must remain editable after generation.

Acceptance criteria:

- `POST /leads/:id/process` turns a lead into zero or more threads.
- `GET /threads` supports type, status, lead id, and text filters.
- `PATCH /threads/:id` updates title, description, problem, question, answer, status, tags, and metadata.

### Projects And Classification Context

Project kinds:

- `project`
- `topic`
- `area`

Requirements:

- The user can create, update, and delete projects.
- Project descriptions should store scope, keywords, goals, related teams, and examples.
- Project descriptions are future classification context for Brain and local heuristics.
- `Inbox` is a feature surface, not a project and not a workflow value stored in the project field.
- 2026-05-13 update: legacy databases may contain an `Inbox` project or entries assigned to `Inbox`; migration and API reads must tolerate those records and normalize them away from project ownership without crashing.
- Deleting a project should preserve existing entries and clear or mark their project association as unclassified rather than moving them to an Inbox project.

Acceptance criteria:

- `GET /projects` lists projects with entry counts and latest entry time.
- `POST /projects` creates a project.
- `PATCH /projects/:id` updates name, description, kind, and status.
- `DELETE /projects/:id` removes the project and preserves associated entries without assigning them to Inbox.

### Page-Level Product Design

Requirements:

- UI pages must be designed around the user's scenario on that page, not a shared CRUD shell.
- A large capture text box should appear only where lead creation is the primary task, especially Inbox/New Lead.
- Search should appear only when the page's primary task is finding or filtering a set of objects.
- Shared navigation can include a lightweight global New Lead action, but it must not dominate every page.

Page requirements:

- Today: current-work cockpit with lead activity, review needs, failed or waiting agent steps, recent project activity, and weekly readiness. No large capture box and no generic search.
- Chat: dedicated conversational workspace backed by Brain model configuration and recent local knowledge. It should not be a generic object editor.
- Inbox: lead queue and processing workbench with New Lead capture, lead statuses, pipeline/agent summaries, and human checkpoint actions.
- Projects: real project/topic/area management and project knowledge context. No Inbox project and no large capture box.
- Weekly: report builder with week/project/topic selection, source quality, unconfirmed lead warnings, draft editing, and export/save actions. No generic capture.
- Agents: agent and pipeline configuration, prompt editing, model/provider settings, schemas, recent runs, and test playground. No generic capture.
- Artifacts or Knowledge: confirmed memory, cases, decisions, threads, PRD updates, and reports. Search is appropriate here because retrieval is the core task.
- Archive: recovery and audit view for archived leads, threads, memories, reports, and dismissed suggestions. Search and object filters are appropriate.

Current frontend IA implementation decision, 2026-05-13:

- The first SPA renderer pass may use lightweight UI affordances for pipeline and artifact direction without requiring a complete pipeline backend.
- Inbox is the only page with the large New Lead capture form. Quick capture should open Inbox/New Lead rather than Today.
- Today should present a cockpit/overview of leads, agent work, project context, and artifacts, with no generic capture or generic search.
- Projects should hide any legacy `Inbox` project returned by older APIs while core/API cleanup is in progress.
- Brain remains the current agent/prompt configuration surface until a future rename or dedicated Agents page is implemented.

Acceptance criteria:

- Today, Projects, Weekly, and Agents do not show the global capture form.
- Search/filter controls are page-specific and labeled according to the object they filter.
- Inbox remains understandable as a feature while its data model remains lead-based.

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

### Weekly Reports

Requirements:

- Weekly is a report workspace, not a generic capture/search page.
- The top of the Weekly page must provide a calendar/week selector so the user can choose which week to work on and which occurrence-time window to search for knowledge.
- Weekly reports are persisted artifacts with week start, week end, title, markdown body, status, selected projects, selected topics, template id, source entry ids, AI review markdown, and human notes.
- Report status must support `draft` and `ready`.
- Generating a weekly report requires selecting one or more Projects first, then selecting a report template.
- Weekly generation should search confirmed knowledge by `occurred_at` within the selected knowledge window, then render the selected template with project/topic filters.
- Weekly templates must be manageable. Users can import Markdown or DOCX templates; SPA parses them into an internal template format with sections, prompts, required flags, and entry-type hints.
- Users can edit AI-generated report content before saving.
- Users can export reports as Markdown or DOCX.
- Users can import a finished Markdown or DOCX report back into SPA for the selected week.
- SPA provides AI review suggestions for a weekly report, but the human decides whether to edit the content or change its status.
- Weekly drafts should distinguish progress, risks, decisions, cases, todos, and missing signals.
- Weekly drafts should not represent unconfirmed ideas as completed results.
- Each Project must support access-token generation. Future external tools can use a project token to read that project's personal knowledge and weekly reports according to token scopes.

Acceptance criteria:

- `POST /reports/weekly` generates and saves a weekly report draft with project/template/source metadata.
- The UI Weekly page contains calendar controls, project selection, template selection/import, knowledge-window controls, report list, editor, status selector, AI review, import, and export actions.
- Weekly template import supports Markdown text and DOCX text extraction.
- Report editing persists through `PATCH /weekly/reports/:id`.
- Report review persists suggestions without automatically mutating human-edited content.
- Report export returns Markdown text or DOCX binary payload.
- Project access tokens can be created, listed, and revoked from the Project page.
- CLI weekly generation can create a draft for a given week and project.

### Interfaces For Agents

Requirements:

- SPA exposes a local HTTP API for the desktop app and external callers.
- SPA exposes CLI commands for capture and weekly draft generation.
- SPA exposes an MCP server so Codex or other agents can capture, query, process, and update memory.
- All interfaces must use the same local SQLite memory.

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

## Open Questions

- Should SPA treat `Capture` as always creating both a memory entry and a lead, or should the user choose the destination?
- Should project classification use only local heuristics until Brain is enabled, or should Brain become the default when configured?
- What weekly report templates are required for the user's real reporting format?
- Which future thread types should be added after `idea` and `gap`?
- Should PRD updates become an MCP tool or remain a repository documentation workflow for now?
