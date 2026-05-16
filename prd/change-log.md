# PRD Change Log

## 2026-05-16

- Added `prd/group-portal-lean-canvas.md` using the foundation-lean-canvas skill to stress-test the PIC-first two-lane portal thesis across problem, customer, UVP, solution, channels, revenue, costs, metrics, and unfair advantage.
- Confirmed the simplified Cloud Group Portal V0 shape: a two-lane PIC review product for weekly report pushes and default-shared badcase/idea signals, not a generic group knowledge base or broad collaboration portal.
- Refined Cloud Group Portal V0 merge inputs into two lanes: member weekly report pushes with visible pushed/not-pushed/late/review status, and default-shared PIC-managed signals such as badcases and ideas.
- Clarified what Cloud Group Portal V0 should merge and produce: merge inputs are approved personal outputs such as ideas, evidence/badcases, decisions, gaps, report highlights, action candidates, and contract candidates; merge outputs are `GroupArtifact`, `MergeFeedback`, `ActionProposal`, `GroupContract`, or rejected/archive decisions with reasons.
- Accepted `Merge Workbench` as the first Cloud Group Portal V0 prototype surface and mapped its components to PIC user cases: queue, proposal detail, provenance/redaction preview, decision chips, and embedded feedback composer.
- Added `prd/group-portal-opportunity-review.md` using the define-opportunity-tree skill to review the PIC-first merge/feedback plan; recommended validating a `Merge Workbench` before implementing the full page inventory, and identified structured PIC feedback as the riskiest/highest-value opportunity.
- Refined Cloud Group Portal V0 to be PIC-first: the MVP centers on the PIC's merge responsibility, structured `MergeFeedback`, convenient feedback routing, and conversion from approved merge proposals into group artifacts, action proposals, or contracts.
- Added `prd/group-portal-user-stories.md` as a draft user-story map for Cloud Group Portal V0, using Group PIC, Group Member, and Group Admin personas; included stories for Group Home, Merge Inbox, Feedback, Artifacts, Reports, Contracts, Actions, Members, and Settings plus a suggested first vertical slice.
- Added the requirement for a PM Discussion Partner skill/prompt mode: a foundation-style product discussion collaborator that helps clarify goals, assumptions, options, trade-offs, decisions, open questions, and the next artifact before handing off to formal PM artifact skills.
- Defined the Cloud Group Portal V0 page inventory: Group Home, Merge Inbox, Artifacts, Weekly/Reports, Contracts, Action Proposals, Members, and Settings; explicitly excluded chat, social feed, raw personal notebook browsing, raw lead browsing, and generic file storage from V0.
- Started Cloud Group Portal V0 preparation as a product/architecture track: define the V0 object model, roles/permissions, sync contract, PIC synthesis workflow, privacy gate, and simulated dataset while keeping production cloud sync gated by local merge/provenance/approval flows.
- Merged the latest product planning into the active PRD direction: SPA's next spine is fragment capture -> inbound routing -> Lead/Chat/Command -> agent processing -> reviewed artifact -> Project Report/Proactive Suggestion/Merge Proposal.
- Updated `prd/development-plan.md` with next development feature details for unified inbound routing, Agent Rules/persona, proactive suggestions, Project Reports source upgrade, ProvenanceLink, local MergeProposal, and later cloud group portal preparation.
- Replaced the older recommended build order and release slices with the current product sequence, treating Project Workspace, Project Reports relocation, Agent shell, Brain save behavior, masked secrets, and Whiteboard MVP as baseline rather than the next main plan.
- Started Slice A Routing Foundation implementation: added `InboundMessage` shared types, SQLite persistence, list/create/route APIs, Telegram inbound-route adapter, Agent Rules/Suggestions tab placeholders, and Agent > Integrations recent inbound route visibility.
- Added `prd/group-communication-ost.md` to frame Personal Assistance mode for small-group communication with an Opportunity Solution Tree.
- Added discovery requirements for personal-to-group merge, fragment-first capture, group contracts/reminders, group PIC action synthesis, and the local SPA plus cloud group portal architecture.
- Added initial ecosystem scan notes for Codex, Claude Code, Cursor, and GitHub Copilot as candidate capture and integration surfaces for fragmented work signals.
- Updated `prd/development-plan.md` with a 2026-05-16 planning rebase: current code baseline, superseded IA notes, and recommended next build sequence from personal fragment compiler to local merge proposals and later group portal.
- Cleaned historical exploration cost out of active PRD docs: Project Reports replaced the old standalone Weekly module/page framing, `product-redesign.md` now uses the current IA, `development-plan.md` no longer plans Global Weekly, and `prd/inbox.md` no longer keeps consolidated raw IA notes as pending work.
- Added assistant persona/rules and proactive suggestion requirements: SPA should behave like a high-knowledge personal assistant, expose configurable rules, recommend local/external tools or coworker follow-ups when source evidence supports it, and require approval before external action.
- Superseded standalone Today and global Weekly navigation modules. Today/Week remain valid only as local date shortcuts or report controls.
- Updated the primary left-navigation product story to `Inbox` -> `Artifacts` -> `Projects` -> `Agent`: Inbox receives Leads, Artifacts exposes reviewed outputs and lenses, Projects aggregates artifacts into business context and produces reports, and Agent provides advanced conversation/processing capabilities.
- Clarified that weekly reports are Project-produced artifacts under Project Reports, not a first-level global module.
- Updated the dedicated Weekly Reports PRD to describe Project-scoped report generation instead of opening a standalone Weekly workspace.
- Implemented the renderer cleanup for this IA: removed Today/Weekly view keys, navigation items, page branches, obsolete Today/Global Weekly components, and unused page styles while keeping Project Reports intact.
- Added Agent Chat transcript continuity: the desktop Chat UI now stores and restores the most recent 200 messages locally while still sending only the recent API-supported context window to Brain.
- Added default Evidence materialization for processed Leads: when pipeline triage finds no idea/gap proposal, captured webpages/images/text references become visible neutral Evidence artifacts instead of disappearing behind a `triaged` status.
- Added `prd/whiteboard.md` as the dedicated PRD for a standalone Obsidian-like Whiteboard page: a visual knowledge canvas for SPA cards, groups, relationships, and Brain-assisted thinking.
- Implemented the Whiteboard MVP as a first-level page with SQLite-backed boards, canvas JSON persistence, source cards from local knowledge, text/question cards, groups, manual card connections, pan/zoom, inspector editing, save/delete, and `.canvas` export.
- Corrected Whiteboard UX toward Obsidian Canvas: added whiteboard folder paths for a directory tree, top tab-style whiteboard switching/creation, and blank-canvas click-to-create editable note cards. These notes are future candidates for SPA pipeline compilation but are not auto-ingested in MVP.
- Tightened Whiteboard note creation: single-clicking canvas no longer creates notes; creation now requires explicit controls or double-clicking true blank canvas space, preventing accidental notes when selecting or working around existing cards.
- Replaced the form-like Whiteboard Save button with automatic note persistence: empty newly-created notes are discarded on edit exit, while non-empty notes save when the user clicks away or focuses another control; the UI now shows passive save state only.
- Fixed Whiteboard creation/drag feel: explicit new-note controls now place notes near the center of the visible canvas, and dragging an empty transient note no longer causes it to disappear.
- Added direct Whiteboard tab renaming: double-clicking the active tab title opens inline rename and keeps the tab, canvas title, directory tree label, and saved board title synchronized.
- Moved Agent second-level navigation from the Agent page top tab row into the left Agent section, and turned Suggestions into a categorized review surface with evidence, type-specific prompts, action buttons, target links, confidence, and approval labels.
- Fixed the desktop shell top safe area so sidebar branding and page titles no longer render under macOS traffic-light/titlebar controls, while keeping a draggable top strip for normal app-window behavior.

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
