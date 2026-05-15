# SPA Development Plan

Last updated: 2026-05-15

## Purpose

This plan turns the Obsidian-informed product redesign into an executable engineering sequence.

The goal is not to build an Obsidian clone. The goal is to make SPA's core product spine visible and reliable:

```txt
Lead -> Pipeline Run -> Agent Steps -> Human Review -> Artifact
```

Development should prioritize user-visible workflow clarity before advanced graph visuals, plugin ecosystems, or two-way file sync.

## Development Principles

- Build project context first. Project Workspace is the main organizing surface.
- Make agent work visible. Status labels must map to visible pipeline results.
- Preserve provenance before visualization. A structured Trace panel comes before graph views.
- Keep capture lightweight. AI proposes structure; the user reviews important durable changes.
- Keep durable artifacts portable. Markdown/DOCX export and future folder mirror should be designed early.
- Avoid page-level generic controls. Capture and search belong only where they match the task.
- Ship in thin vertical slices. Each milestone should improve an end-to-end workflow, not only a backend model.

## Current Baseline

Already present or partially present:

- Lead capture and Inbox.
- Lead processing into initial idea/gap threads.
- Projects as classification records with access tokens.
- Weekly report generation, template import, editing, export, and review.
- Chat and Brain configuration.
- Telegram integration work in progress.
- PRD directory and product-redesign documentation.

Known gaps:

- Projects are not yet true workspaces.
- Pipeline run and agent step concepts are not visible as first-class UI/data.
- `triaged` can still feel cosmetic if the produced proposal is not visible.
- Artifact provenance is incomplete or not consistently displayed.
- Weekly is project-aware, but Project Reports are not yet the primary home.
- Agent navigation and Integrations are not cleanly separated from Brain.
- Durable Markdown mirror / Obsidian bridge is not designed.

## Milestone 0: Stabilize Product Spine And IA

Goal:

- Make the app's navigation and core concepts match the product redesign before expanding features.

Scope:

- Confirm top-level navigation target: `Today`, `Inbox`, `Projects`, `Weekly`, `Artifacts`, `Agent`, `Archive`.
- Implement Project Workspace shell with tabs:
  - `Overview`
  - `Leads`
  - `Knowledge`
  - `Threads`
  - `Reports`
  - `Agent Runs`
  - `Access`
- Keep existing Project create/edit/delete available inside Project `Overview` or settings area.
- Move Project access token management into Project `Access`.
- Move project-scoped weekly reports into Project `Reports` view.
- Keep global Weekly as cross-project orchestration.

Data/API impact:

- Minimal schema changes preferred.
- Existing Project, Lead, Thread, MemoryEntry, WeeklyReport, WeeklyTemplate, and ProjectAccessToken APIs should be reused.
- Add project-scoped query helpers only if current filters are insufficient.

Acceptance criteria:

- A user can open a Project and see project-scoped leads, knowledge, threads, reports, and access without jumping across global pages.
- Project is no longer presented mainly as a settings form.
- Weekly report management is visible inside Project context.
- No Inbox-as-project concept appears in navigation, data, or project stats.

Engineering notes:

- Use in-page tabs first rather than nested routing if that reduces migration risk.
- Keep tab content compact and operational; avoid decorative cards.
- Do not implement graph views in this milestone.

## Milestone 1: Pipeline Result Visibility

Goal:

- Make lead processing explainable and useful.

Scope:

- Add a visible Pipeline Result area to lead detail.
- Show what processing inferred:
  - suggested project
  - lead type
  - extracted tags
  - proposed thread or knowledge artifact
  - confidence or reason if no artifact was produced
- If a lead becomes `triaged`, display the actual triage output.
- If a lead becomes `threaded`, link to the generated thread.
- Add "Run Pipeline" and "Review Proposal" affordances where appropriate.

Data/API impact:

- Short-term: use Lead metadata and existing Thread links where possible.
- Medium-term: introduce first-class `PipelineRun` and `AgentStep` tables if metadata becomes too opaque.

Acceptance criteria:

- `triaged` is never just a badge. The user can see the classification or reason.
- Thread proposals from a lead are visible and clickable.
- Running the pipeline twice does not duplicate existing active proposal threads.
- The UI distinguishes raw lead, proposal, confirmed knowledge, and archived/dismissed lead.

Engineering notes:

- Do not require full multi-agent infrastructure before improving visibility.
- Start with a "latest processing result" panel if full run history is not ready.

## Milestone 2: Provenance And Trace Panel

Goal:

- Make every durable artifact accountable to its source material.

Scope:

- Add a reusable Trace panel component.
- Show source chain for:
  - Thread -> source Lead
  - WeeklyReport -> source MemoryEntry / Lead references where available
  - MemoryEntry -> source Lead or manual creation context
  - PRD update -> source chat/user requirement where tracked
- Add provenance fields or relationship records where needed.
- Surface missing provenance clearly rather than hiding it.

Data/API impact:

- Define a lightweight `ProvenanceLink` model or equivalent relationship table:
  - source object kind/id
  - target object kind/id
  - relationship type
  - created_at
  - metadata
- Backfill links from existing lead/thread/report relationships where possible.

Acceptance criteria:

- Opening a thread shows the lead that created it.
- Opening a weekly report shows which project, week, template, and source knowledge contributed.
- Opening confirmed knowledge shows raw source or "manual creation" provenance.
- Trace display is consistent across artifact types.

Engineering notes:

- A structured list is enough for v1. Do not build a force-directed graph yet.
- Provenance should be queryable through API so future MCP/Agent tools can use it.

## Milestone 3: Project Reports And Weekly Consolidation

Goal:

- Make reporting project-native while preserving global weekly orchestration.

Scope:

- In Project `Reports`, show:
  - selected week
  - project template
  - source knowledge window
  - report list
  - report editor/review/export
- Global Weekly should orchestrate selected active Projects, but each generated report should land in the relevant Project Reports tab.
- Project templates should support default selection per Project.
- Report generation should show unconfirmed leads/gaps as warnings, not as completed progress.

Data/API impact:

- Persist project-template preference if not already reliable.
- Ensure WeeklyReport `project_names` snapshot remains stable.
- Add source knowledge ids to report metadata or provenance links.

Acceptance criteria:

- A Project report can be generated, edited, reviewed, exported, imported, and marked `draft` or `ready` from inside Project context.
- The global Weekly page is understandable as cross-project generation, not the only report home.
- The report Trace panel shows source knowledge and unresolved gaps.

Engineering notes:

- Do not overbuild template management before the basic Project Reports workflow feels good.
- Avoid wide side-by-side forms that flatten Project, scope, and report into unrelated panels.

## Milestone 4: Agent Workspace And Integrations

Goal:

- Separate agent configuration, channels, APIs, and run observability into a coherent Agent workspace.

Scope:

- Add top-level `Agent` navigation or grouped workspace.
- Move or nest:
  - `Chat`
  - `Brain`
  - `Integrations`
  - `Agent API`
  - `Runs`
- Move Telegram configuration from Brain into Agent `Integrations`.
- Define connector routing modes:
  - `chat`
  - `capture`
  - `command_only`
  - future `agent_action`
- Add initial Runs page or run history placeholder that can later display PipelineRun/AgentStep data.

Data/API impact:

- Normalize connector configuration around IntegrationConnector concepts.
- Keep existing Telegram config migration-compatible.
- Do not expose secret tokens in renderer responses.

Acceptance criteria:

- Brain focuses on model/provider and prompts.
- Integrations owns Telegram credentials, pairing, health, routing, and logs.
- The user can understand whether Telegram messages create chat responses, leads, or both.
- Agent Runs has a clear path to show pipeline history.

Engineering notes:

- This milestone can start as IA and UI migration before deep connector refactor.
- Avoid breaking existing Telegram setup while moving the UI.

## Milestone 5: Durable File Export And Obsidian Bridge

Goal:

- Strengthen user trust and interoperability.

Scope:

- Define Project export folder schema.
- Export Project knowledge, threads, and reports as Markdown.
- Include frontmatter for project, status, source ids, created/updated dates, and tags.
- Include links/backlinks between exported Markdown files where useful.
- Support optional target folder selection for export.
- Later: optional one-way Markdown mirror into an Obsidian vault.

Data/API impact:

- Add export services for project-level artifact bundles.
- Keep export one-way first.
- Two-way sync is explicitly out of scope until provenance and conflict handling are reliable.

Acceptance criteria:

- The user can export a Project folder and read key artifacts without SPA running.
- Exported weekly reports retain project/week/status/source metadata.
- Obsidian can browse exported folders as a companion reading environment.

Engineering notes:

- Start with manual export; do not implement live sync first.
- Keep generated filenames stable and human-readable.

## Milestone 6: Relationship Map

Goal:

- Add visual connection views only after provenance is reliable.

Scope:

- Project relationship map.
- Artifact dependency map.
- Open gap map.
- Weekly report coverage map.

Acceptance criteria:

- Graph views answer work questions:
  - What evidence supports this report?
  - Which leads created unresolved gaps?
  - Which artifacts came from this pipeline run?
  - Which Projects share related signals?

Engineering notes:

- Build from ProvenanceLink data.
- Avoid graph as decoration. Every graph must support filtering and navigation.

## Recommended Build Order

1. Project Workspace shell.
2. Project-scoped Reports integration.
3. Lead detail Pipeline Result panel.
4. Trace panel and lightweight provenance links.
5. Weekly source trace and Project report generation refinement.
6. Agent navigation shell.
7. Move Integrations out of Brain.
8. PipelineRun/AgentStep persistence if metadata approach becomes insufficient.
9. Project Markdown export.
10. Obsidian bridge / relationship map.

## Testing Strategy

For each milestone:

- Typecheck and production build must pass before commit.
- Add targeted unit tests around new data/query behavior when schema or API changes.
- Use manual UI checks for:
  - empty Project
  - Project with one lead
  - Project with processed idea/gap thread
  - Project with generated weekly report
  - no Brain provider configured
  - Telegram disabled / partially configured
- Preserve dirty user changes by staging only files relevant to the milestone.

Regression scenarios:

- Existing leads remain visible in Inbox.
- Existing Projects load after Project Workspace migration.
- Existing weekly reports are still editable/exportable.
- Existing Brain provider config remains intact.
- Existing Telegram config is not exposed or deleted during UI migration.

## Release Strategy

Recommended release slices:

### Slice A: Project Workspace Beta

- Project tabs.
- Access moved into Project Access.
- Project report list visible.
- No schema changes unless necessary.

### Slice B: Lead Pipeline Visibility

- Lead processing result panel.
- Thread proposal links.
- Better no-output explanation.

### Slice C: Traceable Reports

- Trace panel.
- Report source knowledge display.
- Provenance records or metadata.

### Slice D: Agent Workspace

- Agent navigation.
- Brain/Chat/Integrations organization.
- Telegram setup migrated.

### Slice E: Export Trust Layer

- Project Markdown export.
- Obsidian-compatible folder shape.

## Open Engineering Decisions

- Should Project tabs be component state or route state?
- Should ProvenanceLink be a generic table immediately, or should v1 use metadata plus adapter functions?
- Should PipelineRun/AgentStep be implemented before or after the first Pipeline Result UI?
- Should global Weekly remain top-level permanently, or become an Agent/Project orchestration shortcut later?
- Which artifact should be the first Markdown mirror target: reports, confirmed knowledge, or threads?
