# PRD Change Log

## 2026-05-15

- Added `prd/product-redesign.md` after comparing SPA with Obsidian: SPA should borrow local-first trust, durable readable artifacts, linking, and extensibility, but remain a lead-initiated personal work agent rather than a Markdown note clone.
- Reframed the product promise as Lead -> Pipeline Run -> Agent Steps -> Human Review -> Artifact.
- Promoted Project Workspace as the primary context for leads, knowledge, threads, reports, agent runs, and access.
- Added provenance and durable artifact requirements: every durable artifact should expose source leads, pipeline runs, agent proposals, human review state, and downstream outputs where available.
- Added future Markdown export/mirror and Obsidian bridge direction as interoperability, not the core SPA workflow.
- Added `prd/development-plan.md` with execution milestones: Project Workspace, Pipeline Result visibility, Trace panel/provenance, Project Reports/Weekly consolidation, Agent Workspace, durable file export, and relationship map.
- Started Slice A Project Workspace Beta implementation: Projects now use workspace tabs for Overview, Leads, Knowledge, Threads, Reports, Agent Runs, and Access; project access moved into the Access tab, and project-scoped lead/thread filter APIs were added.
- Implemented the minimum Project Reports workspace: a Project can choose a week/window, generate a project-scoped weekly report, select/edit/save/review/export the report, and export a project/week Markdown bundle. Global Weekly remains the cross-project orchestration surface.
- Extended Project Reports so template selection/import and finished report import live inside the Project context, matching the decision that true weekly management belongs under Project -> Reports rather than only Global Weekly.
- Fixed Project workspace list behavior: selecting a specific Project now scopes the center list to that Project instead of continuing to show unrelated Projects.
- Removed the redundant `All` project chip from the sidebar; the top-level Projects navigation entry now owns the all-project index behavior, while child chips represent only real active Projects.
- Added a page-layout IA correction: Today/Week/Inbox/Evidence/Gaps must not appear as one generic metrics row because they mix time lenses, feature surfaces, domain objects, and artifact/thread type lenses. Page headers should now use only page-local scope, actions, and semantically owned counts.
- Implemented the IA correction in the renderer: navigation separates workflow surfaces from artifact lenses, non-cockpit pages no longer show the global mixed metrics strip, Today metrics are grouped by concept family, and Inbox shows lead pipeline status counts.
- Renamed the user-facing `Cases` lens to `Evidence`; SPA now treats positive and negative examples as evidence artifacts, while the legacy `goodcase`/`badcase` entry types remain internal until a future data migration is justified.
- Removed the redundant middle Project list from selected Project pages; the left Project child item is now the selector, and the Project workspace occupies the content area directly.
- Reclassified Project metadata editing as a low-frequency Access/settings task. Selected Project Overview should now focus on daily work, especially recent knowledge and weekly report actions, instead of spending large page area on name/status/kind/description fields.
- Added a TOC-facing Project workspace correction: Project navigation must map to user jobs such as Knowledge, Weekly Reports, Leads, and Settings/Access. Internal concepts such as Threads, Agent Runs, Pipeline Runs, and normal Active status must not appear as top-level UI concepts until they are productized and named in user language.
- Extended Lead capture from text to image: macOS Services/Quick Actions should be able to send browser image URLs or local image files to SPA, store the image under the local lead asset directory, create an image Lead in Inbox, and preserve image provenance for later AI/OCR/vision processing.
- Added the Chrome Extension direction for direct browser image right-click capture: Chrome should use an extension context-menu item that calls `POST /leads/image`, while macOS Services remains a fallback for Finder files and selected URLs.
- Expanded the Chrome Extension from image-only capture to web capture: current page/bookmark, selected text, and image context menus should all create Inbox Leads with page/source provenance.
- Implemented Slice B/C minimum visibility: Inbox lead detail now shows actual classification/knowledge tags, active thread proposals, and no-artifact reasons; thread and knowledge detail panels now include a minimal Trace panel with source/manual origin and source fields.
- Added weekly report trace panels in both Project Reports and Global Weekly editors so report artifacts show project/template/week/source-entry/human-status provenance.
- Implemented the Agent Workspace MVP shell: left navigation now opens Agent, with Chat, Brain, Integrations, Agent API, and Runs tabs; Telegram setup moved from Brain into the Integrations tab.

## 2026-05-14

- Promoted Agent into the intended top-level workspace for SPA's agent-facing surfaces, with Chat, Brain, Integrations, Agent API, and future Runs as second-level entries.
- Decided that Integrations should be pulled out of Brain: Brain owns model/provider and prompt behavior, while Integrations owns external channel credentials, pairing, permissions, health, routing modes, and connector logs.
- Clarified Telegram's future target experience: paired private-chat messages should default to SPA Chat/Brain responses, while `/lead <text>` explicitly captures a Lead.
- Generalized Telegram into an IntegrationConnector model for future office IMs, webhooks, Agent API routes, and skill-delivered messages.
- Added External Channel Interaction prompt requirements so IM and skill channels can do lightweight chat, clarification, and summarization before creating Leads.
- Cleared the Telegram Chat Mode item from `prd/inbox.md` after consolidating the decision into canonical requirements.

## 2026-05-13

- Created `prd/` as the canonical product requirements directory.
- Consolidated existing SPA goals, workflows, API/MCP/CLI scope, Brain prompts, and data model into `prd/requirements.md`.
- Split Brain prompt behavior into `prd/brain-prompts.md`.
- Added `prd/inbox.md` for raw or ambiguous incoming requirements.
- Added root `AGENTS.md` so future coding-agent sessions keep PRD files updated when requirements, prompts, or workflow decisions change.
- Clarified that Inbox is a user-facing feature, not a project or data ownership value.
- Reframed SPA from a generic local memory manager toward a lead-initiated, pipeline/agent-processed product that materializes reviewed artifacts.
- Added page-level design requirements so capture and search controls appear only where they match the page scenario, not as a universal CRUD shell.
- Clarified that triage/pipeline must produce eligible thread proposals; `triaged` cannot be only a cosmetic status when the lead contains an idea or gap signal.
- Implemented the first SPA renderer IA pass: Today is a cockpit, Inbox owns New Lead capture and lead processing actions, Projects hides legacy Inbox project rows, and capture/search controls are page-scoped.
- Updated core/API data-model requirements so default capture creates a Lead, confirmed memories remain explicit MemoryEntry writes, and legacy `Inbox` project assignments are normalized to an unassigned project value.
- Fixed Brain provider config save semantics: saving an enabled provider from the UI now makes it the active provider, preserves existing API keys on blank or masked-key saves, and surfaces the saved/active state in the UI.
- Updated Brain page layout: model/provider settings are now a standalone section, and prompt scenarios are displayed as skill-like rows with function descriptions beside editable prompt text.
- Simplified Brain provider configuration to a single active config: the provider selection now activates on save, the enabled toggle is removed, and reopening Brain defaults to the saved or configured provider.
- Added first-class Chat requirements and implementation: navigation now includes Chat, Brain has a Chat Assistant prompt, `/chat` packages recent local knowledge for the active model, and the UI supports ask/search/summarize/discover modes with local source context.
- Corrected Chat UX requirement: Chat is a pure conversation interface, not a list/detail browser; internal `entry` terminology and persistent right-side context panels must not appear in the Chat page by default.
- Changed Brain API key display so saved keys appear as masked field values instead of placeholder text, while replacement keys are only saved after the user edits the field.
- Added Weekly workspace requirements: calendar/week selection, occurrence-time knowledge window, project-first generation, template import/management, persisted report states, human editing, Markdown/DOCX import/export, AI review suggestions, and Project access tokens for future external reads.
- Added `prd/weekly-reports.md` as the dedicated Weekly Reports module PRD so the module requirements are tracked separately from the consolidated product requirements.
- Clarified Weekly page layout: calendar must span the top of the page; below it, the left column holds weekly information and generation controls while the right column holds the selected report for the chosen week.
- Reframed Weekly generation around active Projects: all active Projects are selected by default, each Project shows its week-window knowledge and template selection, and generation creates project-scoped weekly reports.
- Added mobile IM lead-capture requirements: SPA should accept phone-origin IM messages as Leads, normalize them through the existing lead model, prefer Feishu/Lark for work-context capture, use Telegram as a low-friction personal fallback when available, and treat WeCom, Slack, DingTalk, and WhatsApp Business as ecosystem-specific follow-up connectors.
- Chose Telegram as the first mobile IM connector: first version should use Bot API long polling, configure under Brain > Integrations until a dedicated Integrations page exists, pair private chats with a one-time code, allow only paired chats by default, create source `im:telegram` Leads, deduplicate Telegram deliveries, and optionally acknowledge captures back in Telegram.
- Implemented Telegram V1: added SQLite-backed Telegram config, pairing codes, paired chat records, processed update deduplication, Bot API long-poll worker, integration endpoints, and Brain UI controls for token setup, pairing, manual sync, status, and paired chats.
- Consolidated sidebar Projects navigation: removed the separate lower Projects section and made the primary Projects nav item expand to show All plus active projects.
- Grouped the left navigation into Daily Knowledge and Agent Tools sections; Chat and Brain now live in the lower Agent Tools group.
