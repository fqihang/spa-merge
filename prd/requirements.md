# SPA Product Requirements

Last updated: 2026-05-15

## Product Summary

SPA, short for S Personal Assistance, is a local-first, agentic work-intelligence product. It starts from raw leads, runs AI/agent processing pipelines, and turns work signals into reviewed knowledge, decisions, reports, PRD updates, evidence, and follow-up artifacts.

The product should feel like an always-present desktop companion rather than a standalone web page. It has a macOS Dock app, menu bar entry, quick capture entry point, local HTTP API, CLI, MCP server, and external integrations so the user, IM channels, skills, and coding agents can write into or talk through the same memory base.

2026-05-15 product positioning update:

- SPA is not an Obsidian clone. Obsidian is a local-first Markdown thinking environment; SPA is a local-first personal work agent.
- SPA should borrow Obsidian's trust model: local ownership, durable readable artifacts, linking, and extensibility.
- SPA's differentiator is agentic work processing: Lead -> Pipeline Run -> Agent Steps -> Human Review -> Artifact.
- Project Workspace is the primary context for accumulated work memory. Weekly, reports, knowledge, threads, and access should all become visible through Project context.
- Markdown and DOCX are durable output and interoperability formats. SQLite can remain the operational store, but user-trusted artifacts should be exportable and eventually mirrorable as files.

## Target User

Primary user: a Mac-based knowledge worker who frequently works across projects, meetings, product research, evidence, follow-ups, and weekly reporting.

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
- Agent-centered integrations: external IMs, skills, and agent APIs should be configured under Agent surfaces, not hidden inside Brain model configuration.
- Feature/data separation: user-facing functions such as Inbox, Today, Archive, and Weekly are product surfaces; they must not be modeled as fake projects or business ownership values.
- Lead initiated: leads are the primary starting point for agentic processing. Inbox remains a user-friendly function for viewing and processing active leads, but the underlying data object is Lead.
- Agentic pipeline: AI processing should be represented as visible pipeline/agent work that creates proposals and artifacts, not as hidden automatic mutation.
- Project-first workspace: Projects should be working rooms for leads, knowledge, threads, reports, agent runs, and access; they should not be only classification records.
- Provenance-first artifacts: every durable artifact should expose the source leads, knowledge, pipeline run, and human review path that produced it.
- File-over-app trust: important artifacts should be exportable as readable Markdown or DOCX; future Project export or Markdown mirror should preserve user ownership beyond the app UI.

## Product Model

SPA separates product surfaces, domain data, and workflow states.

Product surfaces:

- `Today`: cockpit for current work signals, review needs, and recent activity.
- `Chat`: conversational assistant over local knowledge and Brain model configuration.
- `Inbox`: lead processing queue and workbench. Inbox is a feature, not a project and not a data entity.
- `Projects`: real business projects, topics, or areas, presented as workspaces for leads, knowledge, threads, reports, agent runs, and access.
- `Artifacts` or knowledge views: confirmed memory, evidence, threads, decisions, PRD updates, and reports.
- `Weekly`: report generation and review workspace.
- `Agent`: top-level agent workspace for Chat, Brain, Integrations, Agent API, skills, prompt/model configuration, and agent pipeline operations.
- `Integrations`: Agent sub-surface for external IMs, office tools, skill message routes, webhooks, tokens, pairing, and connector health.
- `Archive`: recovery and audit view for archived objects.

Domain data:

- `Lead`: raw business signal that starts processing.
- `IntegrationConnector`: configured external channel such as Telegram, future office IMs, webhooks, or skill message routes.
- `InboundMessage`: normalized external message/event before it becomes chat context, a Lead, or an agent action.
- `PipelineRun`: one execution of an AI/agent processing flow for a lead or artifact.
- `AgentStep`: one agent's work inside a pipeline run.
- `Artifact`: generated or confirmed output such as memory, thread, evidence, report, PRD update, task, or decision.
- `ProvenanceLink`: relationship from an artifact back to source leads, knowledge, pipeline runs, prompts, or human review events.
- `Project`: true business ownership or classification context.
- `MemoryEntry`: confirmed reusable knowledge, not raw input.
- `Thread`: ongoing idea, gap, research, or decision line.

Information architecture taxonomy, 2026-05-15 update:

- Time lenses: `Today`, `Week`, date ranges, and calendar selections. These are filters or cockpit scopes, not durable data objects.
- Feature surfaces: `Inbox`, `Weekly`, `Agent`, `Archive`, and `Today`. These are user workflows, not stored ownership values.
- Domain objects: `Lead`, `Project`, `MemoryEntry`, `Thread`, `WeeklyReport`, `WeeklyTemplate`, `PipelineRun`, `AgentStep`, and `Artifact`.
- Artifact or thread type lenses: `Evidence`, `Ideas`, `Gaps`, decisions, reports, and similar views. These may be cross-project retrieval views or Project-scoped tabs, but they must be visually distinguished from feature surfaces and time lenses.
- 2026-05-15 rename: the user-facing lens formerly called `Cases` is now `Evidence`. Evidence means positive/negative proof points, examples, incidents, observations, or lesson sources. The underlying entry types may remain `goodcase` and `badcase` until a data migration is worth doing, but UI copy should avoid presenting "case" as a first-class product term.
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
              -> Evidence Library Item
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

- The user can capture project updates, ideas, evidence, risks, todos, decisions, knowledge gaps, and notes as leads.
- New capture should default to creating a Lead that appears in the Inbox feature.
- 2026-05-13 update: core/API capture semantics must default to Lead creation across the default capture path; confirmed MemoryEntry creation remains available through explicit memory-entry APIs for reviewed knowledge.
- 2026-05-15 update: Lead capture must support image inputs in addition to text. An image Lead represents a visual work signal, such as a webpage screenshot, product UI, chart, competitor reference, design issue, or evidence image.
- 2026-05-15 update: Chrome capture should support three web Lead sources: current webpage URL/bookmark, selected webpage text, and a specific image.
- Webpage URL Leads should preserve page URL, page title, frame URL when present, capture source, and capture time in metadata.
- Selected text Leads should preserve the selected text as raw content and store page URL/title plus selection length in metadata.
- Image Lead assets should be stored as durable local files under the SPA application-support asset area, initially `~/Library/Application Support/SPA/lead-assets/images/YYYY/MM/DD/`.
- Image Leads must preserve provenance in metadata, including source channel, original URL or filename, local stored path, mime type, byte size, hash, and capture time.
- Chrome web capture should be implemented through a Chrome Extension because Chrome does not reliably expose image context-menu objects to macOS Services. The extension should add context-menu items for `Save page to SPA`, `Save selected text to SPA`, and `Send image to SPA`, and call the local SPA API with source provenance.
- macOS Services/Quick Actions should remain a fallback path for Finder image files and selected image URLs. The first version may use Automator/Services workflows that call the SPA CLI/API; a future packaged version can replace this with a native AppKit service provider if needed.
- MemoryEntry represents confirmed reusable knowledge. It should be created after triage, review, or explicit user confirmation.
- Raw lead content must be preserved.
- Unassigned or not-yet-classified project association must be represented as empty, null, or undefined; it must not be stored as an `Inbox` project assignment.
- Confirmed memory entries should be searchable by project, topic, type, status, text, and date range.
- Archive must hide entries from active views while keeping them in storage.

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

Acceptance criteria:

- Sending a text message to a configured IM bot creates one Lead in Inbox with source `im:<channel>`.
- 2026-05-14 update: for chat-default connectors, sending an ordinary direct message returns a chat response; sending `/lead <text>` creates one Lead in Inbox with source `im:<channel>`.
- Re-sending or re-delivering the same IM event does not create duplicate leads.
- Lead metadata stores enough source information to trace the Lead back to the IM message.
- SPA can run the existing lead processing pipeline on IM-created leads without a separate workflow.
- If the IM connector is disconnected or credentials are incomplete, SPA shows a clear setup or sync error and does not silently drop messages.

### Telegram Bot Lead Capture

2026-05-13 requirement:

- Telegram should be the first mobile IM connector implemented for SPA.
- Telegram capture should use Bot API long polling through `getUpdates` for the first version so a local-first desktop SPA does not need a public HTTPS webhook endpoint.
- Telegram webhook mode may be added later for always-on server deployments, but it is not required for the first desktop version.
- Telegram connector configuration should live in the Brain page under a new Integrations section until a dedicated Agents or Integrations page exists.
- 2026-05-14 update: Telegram connector configuration should move to Agent > Integrations. The Brain page should focus on model/provider and prompt behavior, not external channel setup.
- Telegram connector settings must include enabled state, bot token, bot username or identity from `getMe`, allowed users or chats, poll interval, long-poll timeout, auto-acknowledgement toggle, last sync status, and last error.
- Bot token must be stored as a secret and masked in public API/UI responses. It must never be written into Lead metadata, logs, or chat replies.
- The setup UI should support testing the bot token, generating a one-time pairing code, and binding the first Telegram private chat that sends `/start <pairing_code>`.
- Default access policy should accept messages only from paired private chats. Group chat capture should be disabled by default and, if enabled later, should require explicit allowlisting and either `/lead` command usage or bot mention.
- Incoming text messages and captions should create Leads with source `im:telegram`.
- 2026-05-14 update: Telegram should become a chat-default connector. Ordinary paired private-chat messages should call SPA Chat/Brain and reply in Telegram. Explicit `/lead <text>` messages create Leads.
- The connector should support basic commands:
  - `/start <pairing_code>` to pair the chat.
  - `/help` to explain capture behavior.
  - `/status` to confirm whether SPA is connected.
  - `/chat <text>` or ordinary private-chat text to ask SPA Chat.
  - `/lead <text>` as an explicit capture form.
- 2026-05-14 update: the older "ordinary direct messages capture by default" behavior is superseded by chat-default behavior after Telegram chat mode ships.
- Lead metadata for Telegram messages should include update id, message id, message date, chat id, chat type, sender id, sender username or display name when available, command used, media type, caption presence, and connector version.
- Telegram events must be deduplicated by `update_id` and by chat id plus message id before creating a Lead.
- The connector should persist the last processed `update_id` so restarts continue from the correct offset.
- SPA should send a short acknowledgement via `sendMessage` after successful capture when auto-acknowledgement is enabled.
- If a Telegram webhook is already configured for the bot, SPA should detect this during setup and explain that long polling cannot run until the webhook is cleared or a different bot token is used.
- If SPA has been offline long enough that Telegram may no longer retain updates, the UI should show a stale-sync warning rather than implying all mobile messages were captured.

Acceptance criteria:

- User can open Brain > Integrations > Telegram, paste a BotFather token, test it, pair a private chat, and enable capture.
- 2026-05-14 update: user can open Agent > Integrations > Telegram, paste a BotFather token, test it, pair a private chat, choose interaction defaults, and enable the connector.
- Sending a Telegram direct message to the paired bot creates exactly one Inbox Lead with source `im:telegram`.
- 2026-05-14 update: sending a Telegram direct message to the paired bot returns a SPA Chat response by default; `/lead <text>` creates exactly one Inbox Lead with source `im:telegram`.
- Sending `/lead follow up with buyer about renewal risk` creates a Lead whose raw content is `follow up with buyer about renewal risk`, not the command wrapper.
- Acknowledgement message confirms capture without exposing internal IDs unless the UI design intentionally includes a short trace id.
- Duplicate Telegram update delivery does not create duplicate Leads.
- Disabling the Telegram connector stops polling without deleting existing Leads or pairing configuration.

2026-05-13 implementation:

- SPA exposes Telegram integration APIs at `/integrations/telegram/config`, `/integrations/telegram/status`, `/integrations/telegram/test`, `/integrations/telegram/pairing-code`, and `/integrations/telegram/sync`.
- Telegram configuration, paired chats, pairing codes, and processed update ids are persisted in SQLite.
- The core service starts or stops a Telegram long-poll worker according to saved connector configuration.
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
- Running triage/pipeline should materialize eligible leads into thread proposals such as idea or gap. A visible `triaged` status alone is not enough if the lead contains an actionable idea or missing-context signal.
- 2026-05-15 Slice B/C update: Inbox lead detail must expose actual knowledge/classification tags, existing thread proposals created from the lead, and an explicit reason when no artifact/proposal exists yet.

Acceptance criteria:

- `POST /leads` creates a lead.
- `GET /leads` lists leads with status, source, project, text, and limit filters.
- `PATCH /leads/:id` updates summary, source, status, tags, and metadata.
- `POST /leads/:id/process` runs the thread proposal step, avoids duplicate active threads for the same lead/type, and marks the lead `threaded` when proposals exist.
- Lead detail shows active thread proposals for the same lead and keeps the no-artifact state visible instead of hiding it behind status text.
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
- 2026-05-13 update: Chat must be a pure conversation interface, not a list/detail knowledge browser. Internal data model terms such as `entry` or `MemoryEntry` must not appear in the Chat page UI.

Acceptance criteria:

- The primary navigation includes a Chat page.
- Chat page uses a full conversation layout with message history, empty-state suggestions, mode shortcuts, and a bottom composer.
- Chat page does not show dashboard metrics, object lists, object detail panes, or `Select an entry` fallbacks.
- `POST /chat` accepts a user message and optional conversation history.
- `POST /chat` selects the active or configured Brain provider and fails clearly if provider settings are incomplete.
- `POST /chat` sends a chat assistant prompt plus recent local knowledge context to the LLM.
- Chat UI exposes modes for ask, search, summarize, and discover.
- The UI may show lightweight source counts or citations within assistant replies, but must not use a persistent right-side context panel by default.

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
- `GET /threads` supports type, status, lead id, project, and text filters.
- `PATCH /threads/:id` updates title, description, problem, question, answer, status, tags, and metadata.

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
- Project descriptions should store scope, keywords, goals, related teams, and examples.
- Project descriptions are future classification context for Brain and local heuristics.
- Projects should become first-class workspaces, not only metadata rows.
- 2026-05-15 correction: Project workspace navigation must be based on user-facing jobs, not internal data tables. The preferred visible structure is a small set of understandable areas such as `Knowledge`, `Weekly Reports`, `Leads`, and `Settings/Access`. Internal concepts such as `Thread`, `AgentRun`, `PipelineRun`, and default `active` status should not appear as top-level tabs or badges until they are productized into clear user concepts.
- Project workspace is the preferred context for reviewing confirmed knowledge, unresolved gaps, generated reports, and access tokens.
- 2026-05-15 update: Project daily workspace should prioritize daily operations such as reviewing knowledge, processing leads/threads, and writing weekly reports. Project metadata editing, such as name, status, kind, and description, is a low-frequency settings task and must not occupy the default Project Overview.
- 2026-05-15 correction: normal project status, such as `active`, is a management property and should be visually silent by default. Only exceptional states such as paused, archived, disconnected, or blocked should be promoted in the Project workspace header.
- Weekly report creation should be available through Project Reports, while global Weekly remains a cross-project orchestration view.
- 2026-05-15 update: Project Reports must be an actionable project-scoped report workspace, not only a list. It should support week selection, knowledge-window selection, project template selection/import, project-scoped weekly generation, report import, report selection, editing, saving, AI review, report export, and project Markdown export.
- `Inbox` is a feature surface, not a project and not a workflow value stored in the project field.
- 2026-05-13 update: legacy databases may contain an `Inbox` project or entries assigned to `Inbox`; migration and API reads must tolerate those records and normalize them away from project ownership without crashing.
- Deleting a project should preserve existing entries and clear or mark their project association as unclassified rather than moving them to an Inbox project.

Acceptance criteria:

- `GET /projects` lists projects with entry counts and latest entry time.
- `POST /projects` creates a project.
- `PATCH /projects/:id` updates name, description, kind, and status.
- `DELETE /projects/:id` removes the project and preserves associated entries without assigning them to Inbox.
- A Project page shows project-scoped leads, knowledge, weekly reports, and settings/access without forcing the user to jump through unrelated global pages.
- Internal thread/agent run details are available through contextual trace, proposal, or automation-history surfaces only after the UI gives them a clear user-facing meaning.
- A Project report shows which source knowledge and leads contributed to it.

### Page-Level Product Design

Requirements:

- UI pages must be designed around the user's scenario on that page, not a shared CRUD shell.
- A large capture text box should appear only where lead creation is the primary task, especially Inbox/New Lead.
- Search should appear only when the page's primary task is finding or filtering a set of objects.
- Shared navigation can include a lightweight global New Lead action, but it must not dominate every page.
- 2026-05-15 update: remove the global mixed metrics strip from non-cockpit pages. Page headers should show page identity, current scope, and page-local primary actions only.
- 2026-05-15 update: dashboard-style metrics are allowed on Today because Today is the cockpit, but they must be grouped by concept type instead of mixing time windows, feature queues, and artifact types in one undifferentiated row.
- 2026-05-15 update: Project headers must show only user-understandable Project-scoped context and primary actions. They must not show global Today, Week, or Inbox counts. They should not show internal object counts such as Threads or Agent Runs as peer concepts unless those concepts are renamed and productized for the user.
- 2026-05-15 update: Ideas, Gaps, and Evidence should be treated as artifact/thread lenses or views, not as peer concepts beside Today, Week, or Inbox. They may appear under Artifacts/Threads or inside Project tabs depending on the page context.

Page requirements:

- Today: current-work cockpit with lead activity, review needs, failed or waiting agent steps, recent project activity, and weekly readiness. It may show grouped dashboard metrics, but each group must name its concept family, such as Attention, Pipeline, Artifacts, and Reporting. No large capture box and no generic search.
- Chat: pure conversational workspace backed by Brain model configuration and recent local knowledge. It should not be a generic object editor, object browser, or split list/detail page.
- Inbox: lead queue and processing workbench with New Lead capture, lead statuses, pipeline/agent summaries, and human checkpoint actions. Header or summary counts should be lead/pipeline scoped, such as New Leads, Needs Review, Has Proposal, and No Artifact Yet.
- Projects: real project/topic/area workspaces for daily operations: reviewing knowledge, handling incoming leads, and producing weekly reports. No Inbox project, no large capture box, and no global metric strip. Project index should show project cards/list and creation affordance; a selected Project should show a compact Project workspace header and a few user-facing areas, not every backend object as a tab.
- 2026-05-15 update: when a user selects a concrete Project from the left navigation, the page is already in that Project context. Do not show a second center Project list or duplicate project picker; the Project workspace should occupy the content area directly. The Project list belongs only to the top-level Projects index.
- 2026-05-15 update: selected Project Overview should behave as a daily work hub. It should foreground recent knowledge and recent/project weekly report actions, while low-frequency project metadata management belongs under Access/settings rather than the Overview.
- 2026-05-15 correction: `Threads` and `Agent Runs` are not yet clear TOC-facing concepts. `Threads` may later become user-facing as `Ideas & Questions`, `Open Questions`, or another productized lens. `Agent Runs` should usually be hidden under trace/automation history and shown only when it helps explain what AI did, why an artifact exists, or why no artifact was produced.
- Weekly: report builder with week/project/topic selection, source quality, unconfirmed lead warnings, draft editing, and export/save actions. The calendar/week selector is the top time lens. Project tabs/cards below it own their knowledge, template, generation, reports, and status. No generic capture and no global metric strip.
- Agents: agent and pipeline configuration, prompt editing, model/provider settings, schemas, recent runs, and test playground. No generic capture.
- Agent: 2026-05-14 update, Agent is the top-level left-nav workspace for agent-facing surfaces. It should contain second-level entries such as Chat, Brain, Integrations, Agent API, Skills, and Runs.
- Integrations: Agent second-level surface for Telegram, future office IMs, webhook connectors, and skill/API message routes. It owns credentials, pairing, health, permissions, default routing modes, and connector logs.
- Artifacts or Knowledge: confirmed memory, evidence, decisions, threads, PRD updates, and reports. Search is appropriate here because retrieval is the core task. Evidence, Ideas, and Gaps may be filters or subviews here if they are represented as type lenses over real artifacts/threads.
- Archive: recovery and audit view for archived leads, threads, memories, reports, and dismissed suggestions. Search and object filters are appropriate.

Current frontend IA implementation decision, 2026-05-13:

- The first SPA renderer pass may use lightweight UI affordances for pipeline and artifact direction without requiring a complete pipeline backend.
- Inbox is the only page with the large New Lead capture form. Quick capture should open Inbox/New Lead rather than Today.
- Today should present a cockpit/overview of leads, agent work, project context, and artifacts, with no generic capture or generic search.
- Projects should hide any legacy `Inbox` project returned by older APIs while core/API cleanup is in progress.
- 2026-05-15 update: The left navigation should not duplicate Projects as a separate lower sidebar section. The primary `Projects` nav item should expand when active to show real active Projects only; clicking the top-level `Projects` item returns to the all-project index, so no child `All` shortcut is needed.
- 2026-05-13 update: The left navigation must visually separate daily knowledge/product functions from agent-experience tools. Daily Knowledge appears first; Agent Tools appears later as its own section and includes Chat and Brain.
- Brain remains the current agent/prompt configuration surface until a future rename or dedicated Agents page is implemented.
- 2026-05-14 update: the future rename is now decided. Left navigation should expose `Agent` as a first-level entry/group. `Chat`, `Brain`, `Integrations`, and future `Agent API` should appear as second-level entries under Agent rather than as unrelated peer pages.
- 2026-05-14 update: Integrations should be pulled out of Brain. Brain remains responsible for model/provider selection and prompt/skill behavior; Integrations owns external channel and token configuration.
- 2026-05-15 update: Projects should be redesigned from a settings/list surface into a workspace. Project-scoped navigation should use the user's mental model first: Knowledge, Weekly Reports, Leads, and Settings/Access. Backend concepts can exist in the data model but must not leak into top-level navigation without product naming and a clear user job.

Acceptance criteria:

- Today, Projects, Weekly, and Agents do not show the global capture form.
- Search/filter controls are page-specific and labeled according to the object they filter.
- Inbox remains understandable as a feature while its data model remains lead-based.
- 2026-05-15 update: the left navigation should expose one primary `Agent` entry/group instead of separate Chat and Brain peers.
- Agent opens an Agent Workspace with second-level tabs for `Chat`, `Brain`, `Integrations`, `Agent API`, and `Runs`.
- Telegram setup moves from Brain to Agent > Integrations without changing stored Telegram configuration semantics.
- Project workspace navigation exposes project-scoped operations in user language instead of flattening project, scope, backend runs, and reports into unrelated panels.
- Today/Week/Inbox/Evidence/Gaps are not shown together as one generic metrics row on Project, Inbox, Weekly, Artifact, or Agent pages.
- Project pages show only project-scoped metrics or tab counts, and clicking a Project never leaves global dashboard counters in the Project header.
- Default/normal status labels such as `Active` are not promoted in Project daily workspace headers; exceptional states can be shown only when they require user attention.
- A selected Project page does not show the same Project again as a middle list item; the left project child navigation is the project selector.
- A selected Project Overview does not show the Project metadata editor by default; metadata editing remains available from the low-frequency Access/settings area.
- Weekly pages use week/calendar controls as time selection, not as a peer metric beside data object counts.
- Inbox pages use lead pipeline status summaries, not mixed global application counters.
- Every visible count has an inspectable semantic owner: time lens, feature queue, domain object, workflow state, or artifact/thread type lens.

### Agent Workspace And Integrations

2026-05-14 requirement:

- Agent is the umbrella workspace for places where the user talks to, configures, extends, and observes SPA's agent capabilities.
- Agent second-level navigation should include:
  - `Chat`: direct desktop conversation with SPA over local knowledge.
  - `Brain`: model/provider configuration, prompt skills, and reasoning behavior.
  - `Integrations`: external IMs, office tools, webhook routes, skill message routes, pairing, credentials, permissions, connector health, and connector logs.
  - `Agent API`: future surface for agent-facing tokens, scopes, routes, MCP/API status, and skill-to-SPA message delivery.
  - `Runs`: future surface for pipeline runs, agent step history, failures, retries, and human review checkpoints.
- Integrations should be connector-based. Each connector declares channel type, transport, auth method, permissions, default routing mode, supported commands, and output targets.
- Default routing modes should include `chat`, `capture`, `command_only`, and later `agent_action`.
- External messages from IMs, webhooks, agent APIs, or skills should be normalized into InboundMessage records before becoming chat turns, Leads, or agent actions.
- Skills should be able to "drop a message" into SPA through Agent API routes. That message can either become a Lead directly or enter a channel-like chat/clarification flow before capture.
- Chat inside IMs or skill channels should be allowed to do preliminary interpretation, clarification, and summarization before capture.
- Capture remains explicit when ambiguity matters. For chat-default channels, `/lead <text>` or an equivalent structured Agent API call should create a Lead.
- All Integration-created Leads must retain connector provenance in metadata and enter the same Inbox and processing pipeline as manual Leads.

Acceptance criteria:

- User can open the left-nav Agent entry and switch between Chat, Brain, Integrations, Agent API, and Runs tabs in one workspace.
- Agent navigation can host Chat, Brain, Integrations, Agent API, and Runs without forcing these concepts into the same page.
- Integrations lists Telegram as the first connector and leaves room for future office IM connectors.
- Connector configuration includes credentials, pairing or authorization, allowed senders, default mode, command map, sync/polling status, last error, and enable/disable state.
- Agent API can later add skill message routes without inventing a second capture model.
- A message from Telegram or a future skill route can result in a chat response, a Lead, or both, depending on connector mode and command semantics.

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
- Project Reports can select/import templates, import finished reports, export a selected report, and export a project/week Markdown bundle as the first durable project-level file surface.
- Users can import a finished Markdown or DOCX report back into SPA for the selected week.
- SPA provides AI review suggestions for a weekly report, but the human decides whether to edit the content or change its status.
- Weekly drafts should distinguish progress, risks, decisions, evidence, todos, and missing signals.
- Weekly drafts should not represent unconfirmed ideas as completed results.
- Each Project must support access-token generation. Future external tools can use a project token to read that project's personal knowledge and weekly reports according to token scopes.

Acceptance criteria:

- `POST /reports/weekly` generates and saves a weekly report draft with project/template/source metadata.
- The UI Weekly page contains calendar controls, project selection, template selection/import, knowledge-window controls, report list, editor, status selector, AI review, import, and export actions.
- Weekly template import supports Markdown text and DOCX text extraction.
- Report editing persists through `PATCH /weekly/reports/:id`.
- Report review persists suggestions without automatically mutating human-edited content.
- Report export returns Markdown text or DOCX binary payload.
- Project-level weekly Markdown export returns readable Markdown containing matching reports and report metadata.
- Project access tokens can be created, listed, and revoked from the Project page.
- CLI weekly generation can create a draft for a given week and project.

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
