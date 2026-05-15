# Weekly Reports Module PRD

Last updated: 2026-05-13

## Module Purpose

Weekly Reports is the SPA workspace for turning confirmed project knowledge into editable, reviewable, exportable weekly reports.

It is not a generic search page and not a free-text capture page. It is a project-reporting workflow:

1. Select a week and the knowledge occurrence-time window.
2. Select one or more Projects.
3. Select or import a report template.
4. Let SPA/AI generate a draft from confirmed knowledge.
5. Let the user edit, review, export, import, and mark the report state.

## Product Positioning

Weekly Reports should express SPA's core promise:

- Leads start the knowledge pipeline.
- Confirmed knowledge is accumulated by project.
- Weekly report generation becomes a visible agentic artifact, not a hidden text dump.
- Human users remain in control of final wording and readiness state.

The report is a durable artifact that future tools can read, compare, or merge after authorization.

## User Jobs

- Choose which week to work on without manually typing date ranges.
- Search/report based on when knowledge happened, not only when it was captured.
- Generate a weekly report for selected Projects from accumulated knowledge.
- Reuse company/team-specific weekly report templates.
- Import a DOCX or Markdown template and let SPA parse it into an internal format.
- Edit AI-generated report content before saving.
- Review the generated report with AI suggestions without automatic mutation.
- Mark a report as `draft` or `ready`.
- Export a report as Markdown or DOCX.
- Import a completed Markdown or DOCX report back into SPA.
- Allow future external tools to read project knowledge and weekly reports through project access tokens.

## Core Concepts

### Weekly Report

A persisted report artifact.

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
- `source_entry_ids` preserves traceability to confirmed knowledge.

### Weekly Template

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
- Future AI parsing can replace or improve the local parser, but the persisted format remains stable.

### Project Access Token

A project-scoped token for future external access.

Required fields:

- `id`
- `project_id`
- `project_name`
- `name`
- `token_prefix`
- `scopes`
- `expires_at`
- `last_used_at`
- `revoked_at`

Supported initial scopes:

- `knowledge:read`
- `weekly:read`

Behavior:

- Full token value is shown only at creation.
- Token hash is persisted; raw token is not stored.
- Revoked tokens must not authorize future access.

## Primary Workflow

### Generate Weekly Report

1. User opens Weekly.
2. User chooses a week from the calendar UI.
3. SPA displays the week range and day shortcuts.
4. User chooses a knowledge occurrence-time window.
5. SPA displays active Projects for the selected week, selected by default.
6. Each active Project shows its confirmed knowledge in the selected occurrence-time window.
7. Each Project owns its Weekly Template selection and template import/management affordance.
8. User can deselect Projects that should not produce a report.
9. User optionally enters topic filters.
10. User runs Generate.
11. SPA fetches confirmed knowledge by `occurred_at` in the selected window.
12. SPA filters knowledge by each selected Project and topics.
13. SPA creates one persisted Weekly Report per selected Project with `draft` status.
14. SPA opens the first generated or selected report in the editor.

Acceptance criteria:

- All active Projects are selected by default.
- Generation is blocked until at least one Project is selected and every selected Project has a Weekly Template.
- Generation creates project-scoped reports rather than one mixed report across all Projects.
- Generated reports are reloadable after page refresh.
- Generated reports preserve source entry ids.
- Generation should not claim unconfirmed leads or ideas as completed progress.

### Edit And Save Report

1. User selects a report from the weekly report list.
2. User edits title, markdown content, human notes, and status.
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
- Review should flag missing next plan, risks, unresolved placeholders, weak metrics, or missing project attribution.
- Review text should clearly state that the human decides whether to edit.

### Template Import

1. User imports `.md`, `.markdown`, or `.docx`.
2. SPA stores the raw source content or extracted text.
3. SPA parses it into `spa_format`.
4. SPA marks parse status and parse notes.
5. The imported template becomes selectable for generation.

Acceptance criteria:

- Markdown import parses headings into sections.
- DOCX import extracts text before parsing.
- Failed or incomplete parsing should be visible through `parse_status` and `parse_notes`.

### Report Import

1. User imports a finished `.md`, `.markdown`, or `.docx` report.
2. SPA creates a Weekly Report for the selected week.
3. SPA associates selected Projects, topics, and template if provided.
4. The imported report starts as `draft` unless the user changes status.

Acceptance criteria:

- Imported report is persisted and visible in the selected week's report list.
- Imported DOCX content is text-extracted.
- Import should not destroy existing generated reports.

### Export

1. User selects a report.
2. User exports as Markdown or DOCX.

Acceptance criteria:

- Markdown export returns the current editable content.
- DOCX export produces a valid `.docx` file payload.
- Export filename should be derived from report title.

## Weekly Page UI Requirements

The Weekly page should include:

- Week/calendar selector at the top, spanning the full Weekly page width rather than living inside the right-side report panel.
- Previous week, next week, and current week controls.
- Day shortcuts for the selected week.
- Knowledge occurrence-time window fields.
- Active Project tabs selected by default for generation, with one Project as the currently open tab.
- Per-Project knowledge previews for the selected week/window.
- Per-Project template selector and template import action.
- Optional topic filter field.
- Generate action.
- Weekly report list for the selected week.
- Report editor with title, status, markdown body, human notes, and AI review.
- Save, AI Review, Import Report, Export Markdown, and Export DOCX actions.
- 2026-05-15 Project Workspace update: the Project Reports tab should provide the same minimum report lifecycle inside a single Project context: week selector, knowledge window, template selection/import, generate project report, import finished report, list week reports, edit/save, AI review, selected-report Markdown/DOCX export, and project/week Markdown bundle export.

UI principles:

- Do not show a generic capture textbox on Weekly.
- Do not show a global search box unless it directly searches weekly source knowledge or reports.
- The page should make the reporting workflow obvious: Week -> Project Tab -> Project Knowledge/Template -> Generate Project Report -> Edit/Review/Export.
- Below the top calendar, use a Project tab set as the main organizer. Inside the selected Project tab, show the project's knowledge, template management, project report list, and report operations; the right side shows the selected report for that Project and week.
- Project tabs should be compact navigation tabs, not stretched cards. A single Project must keep an intrinsic tab width; many Projects should scroll horizontally without changing the page structure.

## API Requirements

Weekly endpoints:

- `POST /reports/weekly`
- `GET /weekly/templates`
- `POST /weekly/templates`
- `POST /weekly/templates/import`
- `PATCH /weekly/templates/:id`
- `GET /weekly/reports`
- `GET /weekly/reports/:id`
- `PATCH /weekly/reports/:id`
- `GET /projects/:id/reports/weekly/export` for project-level Markdown bundle export.
- `POST /weekly/reports/import`
- `POST /weekly/reports/:id/review`
- `GET /weekly/reports/:id/export`

Project token endpoints:

- `GET /projects/:id/access-tokens`
- `POST /projects/:id/access-tokens`
- `POST /projects/:id/access-tokens/:tokenId/revoke`

## Data And Search Requirements

- Weekly generation should search confirmed `MemoryEntry` records, not raw `Lead` records.
- Search should use occurrence time (`occurred_at`) where possible.
- Project filters should use real Project names, not UI surface names such as Inbox.
- Report project names are saved as a snapshot to preserve historical reporting context.
- Source entry ids should remain available for later traceability and review.

## Security And Access Requirements

- Project access tokens are project-scoped.
- Initial token scopes are read-only.
- Token creation should show the raw token only once.
- Tokens can be revoked.
- Future external access should require a valid, unrevoked token with the required scope.

## Non-Goals For Current Version

- Multi-user approval workflow.
- Real-time collaboration.
- Automatic merge into external reporting systems.
- Full DOCX style preservation.
- Template visual editor.
- Token-authenticated public API exposure.

These are future extensions; the current version establishes the local data model and product workflow.

## Open Questions

- Should `ready` require all AI review warnings to be acknowledged?
- Should templates be global, project-specific, or both?
- Should report generation store the exact Brain prompt/model version used?
- Should imported finished reports be allowed to start directly as `ready`?
- Should future external tools read only `ready` reports by default?
