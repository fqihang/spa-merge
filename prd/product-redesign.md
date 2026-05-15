# SPA Product Redesign

Last updated: 2026-05-15

## Context

This document reframes SPA after comparing it with Obsidian's product position.

Obsidian is a local-first Markdown editor and knowledge base. Its durable strengths are user-owned files, links, backlinks, graph thinking, plugins, Canvas, Bases, Web Clipper, Sync, and Publish. It is a flexible environment for human thinking.

SPA should not become another Obsidian. SPA should be a local-first, agentic work-intelligence system that starts from work signals, runs visible AI/agent pipelines, and materializes reviewed artifacts such as knowledge, threads, weekly reports, PRD updates, evidence, decisions, and follow-ups.

## Strategic Decision

SPA's target identity:

> A local-first personal work agent that turns scattered work signals into traceable, project-scoped artifacts.

SPA should borrow Obsidian's trust model, not its whole interaction model.

Borrow:

- Local-first ownership.
- Durable, readable outputs.
- Strong linking and provenance.
- Project/wiki-like navigation for accumulated knowledge.
- Extensibility through plugins, integrations, and APIs.

Do not copy:

- File-first note creation as the primary workflow.
- User-maintained linking as the main organization mechanism.
- A plugin marketplace as the first growth path.
- A graph view that looks impressive but does not advance work decisions.
- Generic note-taking surfaces on every page.

## Product Promise

SPA helps the user move from "I noticed something" to "I have a reviewed work artifact."

The canonical journey:

```txt
Lead
  -> Pipeline Run
      -> Agent Steps
          -> Proposal / Question / Classification
              -> Human Review
                  -> Confirmed Knowledge / Thread / Report / PRD / Evidence / Decision
```

The product should make this journey visible. A user should never wonder whether a status such as `triaged` actually produced useful downstream data.

## Positioning Against Obsidian

| Dimension | Obsidian | SPA |
| --- | --- | --- |
| Primary object | Note / Markdown file | Lead / work signal |
| Durable output | Markdown notes and links | Reviewed artifacts and project memory |
| Organization | User-created folders, tags, links, properties | Project workspace, AI classification, provenance, pipeline states |
| Main action | Write, link, browse, search | Capture, process, review, materialize, report |
| Intelligence | Mostly user/plug-in configured | First-class AI/agent workflow |
| Trust model | Local Markdown files | Local SQLite plus exportable/mirrored artifacts |
| Best use | Personal knowledge and writing | Work memory, reporting, decisions, follow-up, agent collaboration |

SPA wins when it does the work Obsidian asks the user to do manually: classify signals, preserve uncertainty, propose next artifacts, build weekly reports, and expose agent work.

## Product Pillars

### 1. Project Workspace

Project is the main business context. A Project should feel like the user's working room for a topic, product, customer, research area, or initiative.

Each Project should eventually contain:

- `Overview`: status, recent activity, unresolved gaps, active reports, and next actions.
- `Leads`: raw signals classified or likely related to this Project.
- `Knowledge`: confirmed durable memory.
- `Threads`: ideas, gaps, decisions, investigations, and follow-ups.
- `Reports`: weekly reports and other generated documents.
- `Agent Runs`: pipeline executions, agent steps, failures, retries, and human checkpoints.
- `Access`: project-scoped tokens, external read permissions, and export/sync settings.

Weekly and reporting should be project-scoped by default. A global Weekly page may exist, but it should behave as an orchestration layer over selected Project workspaces rather than a flat report database.

### 2. Lead-Initiated Agent Pipeline

Lead remains the primary entry point. Inbox is the feature for handling leads, not the data model.

Pipeline must be visible:

- What ran.
- What was inferred.
- What was proposed.
- What needs human review.
- What artifact was created.
- What source data backs the artifact.

Status labels should never be cosmetic. If a lead is `triaged`, the UI must show the classification, proposal, question, or reason no artifact was produced.

### 3. Provenance And Trace Graph

SPA needs an Obsidian-like sense of connection, but with work provenance rather than only note links.

Every artifact should be able to show:

```txt
Source Leads
  -> Pipeline Runs
      -> Agent Proposals
          -> Human Confirmation
              -> Artifact
```

Traceability requirements:

- A weekly report should show the knowledge and leads it used.
- A thread should show which lead created or updated it.
- A confirmed knowledge item should show raw source text and review path.
- A PRD update should link back to the user requirement, prompt, or chat that produced it.
- A Project should expose a relationship map of leads, knowledge, threads, reports, and unresolved gaps.

The first graph does not need to be a force-directed visual graph. A structured "Trace" panel is more important than a decorative graph.

### 4. Durable Artifact Layer

SPA can keep SQLite as the operational store, but the user trust story should be closer to "file over app."

Requirements:

- Durable artifacts should be exportable as Markdown.
- Weekly reports should export to Markdown and DOCX.
- PRD changes should live in repository Markdown files.
- Future Project export should produce a readable folder of Markdown files.
- A future Markdown mirror may sync project knowledge, threads, and reports to a local folder or Obsidian vault.

Suggested mirror shape:

```txt
SPA/
  projects/
    SPay APP uiux research/
      overview.md
      knowledge/
      threads/
      reports/
      agent-runs/
      sources/
```

This does not replace SQLite. It creates trust, portability, and optional Obsidian interoperability.

### 5. Agent Workspace

Agent is the umbrella for places where the user talks to, configures, extends, and observes SPA's intelligence.

Agent should contain:

- `Chat`: direct conversation over local knowledge.
- `Brain`: model provider and prompt behavior.
- `Integrations`: Telegram, future IMs, webhooks, and external channels.
- `Agent API`: tokens, routes, MCP/API status, skill message delivery.
- `Runs`: pipeline run history, agent step detail, retries, failures, and human checkpoints.

Brain should not own external integrations. Brain owns reasoning behavior. Integrations own channels, credentials, routing, pairing, and health.

## Information Architecture

Recommended top-level structure:

```txt
Today
Inbox
Projects
Weekly
Artifacts
Agent
Archive
```

Project-expanded structure:

```txt
Projects
  All
  Active Project A
    Overview
    Leads
    Knowledge
    Threads
    Reports
    Agent Runs
    Access
  Active Project B
```

Agent-expanded structure:

```txt
Agent
  Chat
  Brain
  Integrations
  Agent API
  Runs
```

Page ownership:

- `Today`: cockpit and attention queue.
- `Inbox`: raw lead capture and lead processing.
- `Projects`: project workspace and durable project memory.
- `Weekly`: week orchestration across selected Projects.
- `Artifacts`: cross-project retrieval of confirmed outputs.
- `Agent`: assistant configuration, channels, APIs, and run observability.
- `Archive`: recovery and audit.

## UX Principles

- Do not place generic capture text boxes on every page.
- Do not place generic search on every page.
- A page's primary control should match the page's primary job.
- Project workspace should be the default context for reviewing project knowledge, reports, and agent output.
- Inbox should make raw signals actionable, not look like a note list.
- Weekly should start with week selection, then Project context, then template/report generation.
- Chat should feel like conversation, not an object browser.
- Agent Runs should make automation explainable and reversible.
- Visual density should match operational work: compact, scannable, not decorative.
- Empty states should explain the next productive action, not describe the whole product.

## Critical Product Risks

### Risk: Becoming A CRUD Knowledge Database

Symptom:

- Users see tables, statuses, and forms, but not agent value.

Countermeasure:

- Make pipeline runs, proposals, trace links, and artifact creation visible.

### Risk: Copying Obsidian Too Literally

Symptom:

- SPA becomes a Markdown editor with weak AI features.

Countermeasure:

- Keep Lead and Artifact as the core nouns. Markdown is an export/mirror format, not the core workflow.

### Risk: Over-Structuring Too Early

Symptom:

- Users must classify too much before capture.

Countermeasure:

- Capture stays lightweight. AI proposes structure after capture; human confirms only important decisions.

### Risk: Hidden AI Mutation

Symptom:

- AI silently changes memory or status.

Countermeasure:

- Human review checkpoints and provenance are required for durable artifact creation.

## Product Roadmap

### Phase 1: Product Spine

Goal:

- Make the core workflow obvious: Lead -> Pipeline -> Artifact.

Scope:

- Project workspace shell with tabs.
- Lead processing detail that shows pipeline result, not only status.
- Artifact proposal cards for ideas, gaps, knowledge, and reports.
- Trace panel on every created artifact.
- Remove remaining generic capture/search controls from pages where they do not belong.

Acceptance:

- A user can open a lead and see exactly what processing produced.
- A user can open an artifact and see its source lead or knowledge.
- A Project page feels like the primary workspace, not just a settings form.

### Phase 2: Project Memory And Weekly

Goal:

- Make Projects the center of accumulated knowledge and reporting.

Scope:

- Project tabs: Overview, Leads, Knowledge, Threads, Reports, Agent Runs, Access.
- Weekly generation lives inside Project Reports and is also available from global Weekly orchestration.
- Project report templates.
- Project-level knowledge quality summary.
- Report traceability to source knowledge.

Acceptance:

- A weekly report is generated for a Project, uses that Project's confirmed knowledge, and shows source trace.
- Active Projects are selected by default only as orchestration; the actual work happens in each Project context.

### Phase 3: Agent Workspace

Goal:

- Make SPA's agent behavior configurable, observable, and extensible.

Scope:

- Agent top-level navigation.
- Chat, Brain, Integrations, Agent API, and Runs as Agent sub-surfaces.
- Move Telegram setup out of Brain into Integrations.
- Connector routing modes: chat, capture, command_only.
- Runs view for pipeline history.

Acceptance:

- The user can see what each connector does and whether it creates chat, leads, or agent actions.
- The user can inspect failed or waiting pipeline runs.

### Phase 4: Durable Files And Obsidian Bridge

Goal:

- Strengthen trust and interoperability.

Scope:

- Project export to Markdown folder.
- Optional Markdown mirror for knowledge, threads, and reports.
- Optional Obsidian vault target.
- Backlinks/provenance written as Markdown links or frontmatter.
- Import from Markdown folders where feasible.

Acceptance:

- The user can read key SPA artifacts without SPA running.
- Obsidian can browse exported project knowledge and reports as a companion environment.

### Phase 5: Advanced Knowledge Graph

Goal:

- Make connections visible after provenance is reliable.

Scope:

- Project relationship map.
- Artifact dependency graph.
- Unresolved gap map.
- Weekly report coverage map.

Acceptance:

- Graph views answer real work questions: what is unresolved, what changed, what evidence supports this report, and which Projects share related signals.

## Near-Term Implementation Plan

1. Redesign `Projects` into a workspace rather than a project settings page.
2. Add Project tabs and move project access/report/knowledge into that structure.
3. Add a visible Pipeline Result area to Inbox lead detail.
4. Ensure `triaged` leads show generated proposals or a clear "no artifact produced" explanation.
5. Add trace metadata display for threads and weekly reports.
6. Move Weekly toward Project Reports while keeping the global Weekly page as cross-project orchestration.
7. Create Agent navigation shell and plan migration of Brain/Chat/Integrations under it.
8. Define Markdown export/mirror schema before implementing Obsidian bridge.

## Open Decisions

- Should Project workspace tabs be top-level nested routing or in-page tabs for the first implementation?
- Should global Weekly remain a top-level page after Project Reports mature?
- Which artifacts should be mirrored to Markdown first: weekly reports, confirmed knowledge, or threads?
- Should Markdown mirror be one-way export first, or two-way sync later?
- What minimum PipelineRun model is required before the UI shows real agent run history?
