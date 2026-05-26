# Topic Report Composer Design

Date: 2026-05-26

## Context

SPA's Topic workspace should not become a generic knowledge vault or another Inbox. Its product responsibility is to help the user produce Topic-level outputs from captured work: member reports, pushable signals, and durable knowledge conclusions.

The current direction builds on the Capture and Inbox Compile workflow:

- Capture sources create Leads and artifacts such as Follow-up, Badcase, Goodcase, Idea, and Insight.
- Topic pages aggregate those artifacts by Topic.
- Merge Portal provides member report templates and push/feedback routes.
- Human review remains required before external push or report submission.

## Product Goal

Topic Report Composer helps the user:

1. Recall recent important Topic signals.
2. Select which signals should enter the current report.
3. Add freeform report focus notes that SPA may not have captured.
4. Generate a report draft using AI and the synced Merge Portal member report template.
5. Edit the draft directly with AI rewrite support.
6. Submit or push only after explicit human approval.

## Default Layout

The default Topic report workspace uses two main zones.

### Left: Latest 50 Signals

The left lane is a memory and signal lane, not an AI-ranked feed by default.

- Show the latest 50 Topic signals sorted by time descending.
- Paginate at 10 signals per page.
- Signal candidates include Follow-up, Badcase, Goodcase, Idea, Insight/Finding, SeaTalk digest outputs, Telegram/Agent capture-derived artifacts, and approved user focus-note signals.
- Each signal card shows type, date/time, short title, compact summary, and checkbox.
- Checking a signal means the user wants it included in the current report draft.
- Checked signals also become candidates for later signal push to Merge Portal.
- Clicking a signal card may open source/provenance detail when needed, but there is no global `Open source` button.
- There is no global `Select high value` button because explicit checkboxes already express user selection.

### Top/Main: Report Focus Notes

Report focus notes are a freeform writing area for the user's own emphasis.

- The copy should frame this as "Write the points you want this report to express", not as "missing thoughts" or a system gap.
- The content always feeds the report draft; there is no `Include in report` checkbox.
- A compact optional checkbox allows `Also push this as signal`.
- If checked, the note is treated as a user-authored signal candidate for Merge Portal push, subject to submit-time checks and approval.
- The focus-note area is intentionally loose. It can contain cases, ideas, opinions, findings, progress framing, or things the user remembered after seeing the left lane.

### Main: AI + Human Co-editor

The primary writing surface is a large editable report draft area.

- The user clicks `Generate draft` to ask AI to draft from selected signals, report focus notes, and the synced Topic member report template.
- AI should follow the template as much as possible, but should not invent source material to fill missing sections.
- The user edits directly in the draft area.
- AI helper actions may include `Rewrite sharper`, `Make concise`, and similar small writing transformations.
- The editor should prioritize writing and review. It should not show a permanent readiness rail or large diagnostic panel.

## AI Highlight

`AI highlight` is an optional manual action on the left signal lane.

Behavior:

- It runs only when the user clicks the button.
- It considers the latest 50 visible candidate signals, existing Topic knowledge, and the previous report for the Topic.
- It may temporarily reorder, badge, or annotate the latest 50 signals in the current report session.
- It adds short comment notes under signal cards, capped at 25 English words or equivalent concise Chinese length.
- It never auto-selects signals.
- It never modifies the underlying signal records.
- It never triggers push or report submission.
- Its output is a temporary session view and may be recorded in the report draft trace for audit/debug.

This keeps the default page fast and transparent while still giving AI a useful role in report preparation.

## Submit-Time Checks

Readiness, missing evidence, route, and privacy checks should happen at submit/push time, not as a permanent right rail.

Checks should include:

- No selected signal and no focus notes.
- Missing or stale Merge Portal report template.
- Missing or invalid push route when pushing externally.
- Focus notes marked for signal push but lacking human confirmation.
- Private or raw source content that may need redaction before push.
- Draft sections that have no selected source support.

The check UI should be compact:

- Non-blocking warnings allow the user to continue.
- Blocking issues explain the single required fix.
- The user should not have to inspect implementation details, prompt traces, route payloads, or model diagnostics in the normal workflow.

## Data Flow

1. Topic opens.
2. SPA queries the latest 50 Topic signals by time descending.
3. The user checks report-source signals.
4. The user writes report focus notes.
5. Optional: the user runs AI highlight.
6. The user clicks `Generate draft`.
7. SPA builds a report-draft input from selected signal snapshots, focus notes, previous report context, and the synced Merge Portal member report template.
8. AI returns editable report content and trace metadata.
9. The user edits the draft directly.
10. The user saves locally, submits, or pushes.
11. Submit/push runs compact checks before any external action.
12. External push requires explicit approval and uses the Merge Portal collaboration contract.

## Boundaries

In scope:

- Topic-level report preparation.
- Signal selection from recent Topic artifacts.
- Freeform user report focus notes.
- Manual AI highlight.
- AI-assisted drafting and rewrite.
- Submit-time checks.
- Explicit push of approved report material or signal candidates.

Out of scope for this design:

- Automatic AI ranking on every Topic page load.
- A permanent Review Rail.
- A generic Topic knowledge-base homepage.
- Background push without user approval.
- AI-created Topic names.
- Editing Merge Portal templates inside this surface.
- Full Merge Portal PIC synthesis desk design.

## Implementation Notes

This design should be implemented after the current Capture and Inbox Compile foundation, and should reuse existing artifact/module contracts wherever possible.

Suggested future implementation slices:

1. Add latest-50 Topic signal lane with pagination and checkbox source set.
2. Add report focus notes and local draft source-set state.
3. Add AI highlight as a manual report-session run.
4. Add report generation from selected signals, focus notes, and synced template.
5. Add compact submit/push checks.
6. Connect approved signal/report push to the Merge Portal API contract.

## Acceptance Criteria

- Opening a Topic report composer shows the latest 50 Topic signals sorted by time, 10 per page.
- The page does not run AI highlight automatically.
- The user can select signals for the current draft using checkboxes.
- Report focus notes always feed the generated report.
- `Also push this as signal` is optional and visually secondary.
- AI highlight is manually triggered and annotates/reorders the session view without modifying source signals.
- AI highlight notes are short and bounded.
- Generate draft uses selected signals, report focus notes, previous report context when available, and the synced Merge Portal member report template.
- The draft is directly editable by the user.
- Submit/push checks are shown only when the user attempts to submit or push.
- External push requires explicit human approval.

