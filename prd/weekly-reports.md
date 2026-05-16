# Project Reports PRD

Last updated: 2026-05-16

## Purpose

Project Reports is the Project-scoped SPA workflow for turning captured work fragments into editable, reviewable, exportable reports.

The first report artifact is a weekly report, but the product surface is not a standalone Weekly module. Week selection is a local report control inside a concrete Project.

## Product Positioning

Project Reports should prove SPA's core value:

- Leads capture messy work signals before context is lost.
- SPA compiles source material by Project and time window.
- The user reviews what matters and edits the final artifact.
- Reports preserve source trace so later personal review, group merge, and PIC synthesis can trust the output.

## User Jobs

- Choose a Project and reporting week without manually rebuilding context.
- Review what happened in the selected occurrence-time window.
- Include confirmed knowledge plus relevant leads, threads, evidence, and unresolved gaps.
- Keep unconfirmed or weak-source material visible without presenting it as completed work.
- Reuse Project-specific templates.
- Edit AI-generated report content before saving.
- Review the report with AI suggestions without automatic mutation.
- Mark a report as `draft` or `ready`.
- Export a report as Markdown or DOCX.
- Import a completed Markdown or DOCX report back into the Project.
- Export a Project/week Markdown bundle for durable reading and future group merge.

## Core Concepts

### Weekly Report Artifact

A persisted Project report artifact.

Required fields:

- `id`
- `created_at`
- `updated_at`
- `week_start`
- `week_end`
- `title`
- `status`: `draft` or `ready`
- `template_id`
- `project_names`
- `topic_names`
- `knowledge_from`
- `knowledge_to`
- `source_entry_ids`
- `draft_markdown`
- `content_markdown`
- `ai_review_markdown`
- `human_notes`

Behavior:

- `draft_markdown` is the generated starting point.
- `content_markdown` is the user-editable current report body.
- `ai_review_markdown` stores suggestions only; it must not overwrite human content.
- `source_entry_ids` preserves traceability to confirmed knowledge. Future provenance should also link reports to source Leads, Threads, Evidence, and Gaps.

### Report Template

A persisted template definition.

Required fields:

- `id`
- `name`
- `description`
- `source_type`: `manual`, `markdown`, or `docx`
- `source_filename`
- `raw_content`
- `spa_format`
- `parse_status`: `parsed`, `needs_ai_parse`, or `failed`
- `parse_notes`
- `status`: `active` or `archived`

SPA template format:

- `format_version`
- `title`
- `sections`
- Section fields: `id`, `title`, `kind`, `prompt`, `required`, optional `entry_types`

Behavior:

- Markdown templates are parsed from headings.
- DOCX templates are text-extracted first, then parsed into SPA template format.
- Future AI parsing can improve the local parser, but the persisted format remains stable.

### Project Access Token

A project-scoped token for future external access.

Supported initial scopes:

- `knowledge:read`
- `weekly:read`

Behavior:

- Full token value is shown only at creation.
- Token hash is persisted; raw token is not stored.
- Revoked tokens must not authorize future access.

## Primary Workflow

### Generate Project Report

1. User opens a concrete Project and switches to Reports.
2. User chooses the report week and occurrence-time source window.
3. SPA shows source candidates for the Project: confirmed knowledge, relevant Leads, Evidence, idea/gap Threads, and unresolved gaps.
4. SPA labels source quality, including unconfirmed or weak-source material.
5. User selects or imports a report template.
6. User runs Generate.
7. SPA creates one persisted weekly report artifact for the Project with `draft` status.
8. SPA opens the generated report in the editor.

Acceptance criteria:

- Generation happens inside a Project context.
- Generation creates a Project-scoped report rather than one mixed report across all Projects.
- Generated reports reload after page refresh.
- Generated reports preserve source ids or provenance links.
- Unconfirmed leads or ideas may inform the draft, but must not be stated as completed results.
- Source-quality warnings remain visible to the user before the report is marked `ready`.

### Edit And Save Report

1. User selects a report from the Project report list.
2. User edits title, Markdown content, human notes, and status.
3. User saves.

Acceptance criteria:

- Saves persist through `PATCH /weekly/reports/:id`.
- Status is limited to `draft` and `ready`.
- Human edits are preserved across reload.

### AI Review

1. User selects a report.
2. User clicks Review.
3. SPA generates review suggestions.
4. Suggestions are saved to `ai_review_markdown`.
5. User decides whether to edit the report.

Acceptance criteria:

- Review must not automatically change `content_markdown`.
- Review should flag missing next plan, risks, unresolved placeholders, weak metrics, missing project attribution, and unconfirmed source material.
- Review text should clearly state that the human decides whether to edit.

### Template Import

1. User imports `.md`, `.markdown`, or `.docx`.
2. SPA stores the raw source content or extracted text.
3. SPA parses it into `spa_format`.
4. SPA marks parse status and parse notes.
5. The imported template becomes selectable for Project report generation.

Acceptance criteria:

- Markdown import parses headings into sections.
- DOCX import extracts text before parsing.
- Failed or incomplete parsing is visible through `parse_status` and `parse_notes`.

### Report Import And Export

Report import:

1. User imports a finished `.md`, `.markdown`, or `.docx` report inside a Project.
2. SPA creates a report artifact for the selected week.
3. SPA associates the current Project, topics, and template if provided.
4. The imported report starts as `draft` unless the user changes status.

Report export:

1. User selects a report.
2. User exports as Markdown or DOCX.
3. User can also export a Project/week Markdown bundle.

Acceptance criteria:

- Imported reports are persisted and visible in the selected Project's report list.
- Imported DOCX content is text-extracted.
- Import does not destroy existing generated reports.
- Markdown export returns the current editable content.
- DOCX export produces a valid `.docx` payload.
- Export filenames are derived from report title and Project/week context.

## Project Reports UI Requirements

The Project Reports surface should include:

- Week selector and occurrence-time source window.
- Source candidate summary for the selected Project/window.
- Source-quality warnings for unconfirmed Leads, unresolved Gaps, and weak evidence.
- Template selector and template import action.
- Generate action.
- Report list for the selected Project/week.
- Report editor with title, status, Markdown body, human notes, and AI review.
- Save, AI Review, Import Report, Export Markdown, Export DOCX, and Project/week Markdown bundle actions.
- Trace panel showing Project, template, week, source window, source objects, and human status.

UI principles:

- Do not show a generic capture textbox in Project Reports.
- Do not show a global search box unless it searches report source candidates or reports.
- The workflow should read: Project -> Week/window -> Source candidates -> Template -> Generate -> Edit/Review/Export.
- Week and date controls are local time lenses, not top-level navigation modules.

## API Requirements

Report endpoints:

- `POST /reports/weekly`
- `GET /weekly/templates`
- `POST /weekly/templates`
- `POST /weekly/templates/import`
- `PATCH /weekly/templates/:id`
- `GET /weekly/reports`
- `GET /weekly/reports/:id`
- `PATCH /weekly/reports/:id`
- `POST /weekly/reports/import`
- `POST /weekly/reports/:id/review`
- `GET /weekly/reports/:id/export`
- `GET /projects/:id/reports/weekly/export`

Project token endpoints:

- `GET /projects/:id/access-tokens`
- `POST /projects/:id/access-tokens`
- `POST /projects/:id/access-tokens/:tokenId/revoke`

## Data And Source Requirements

- Project filters must use real Project names, not UI surface names such as Inbox.
- Report project names are saved as a snapshot to preserve historical reporting context.
- Source ids should remain available for later traceability and review.
- Current implementation can store confirmed knowledge ids in `source_entry_ids`.
- Next source model should add provenance for Lead, Thread, Evidence, and Gap sources.
- Report generation should distinguish confirmed facts from unconfirmed source candidates.

## Non-Goals For Current Version

- Standalone cross-project Weekly primary navigation.
- Multi-user approval workflow.
- Real-time collaboration.
- Automatic merge into external reporting systems.
- Full DOCX style preservation.
- Template visual editor.
- Token-authenticated public API exposure.

## Open Questions

- Should `ready` require all AI review warnings to be acknowledged?
- Should templates be global, project-specific, or both?
- Should report generation store the exact Brain prompt/model version used?
- Should imported finished reports be allowed to start directly as `ready`?
- Should future external tools read only `ready` reports by default?
