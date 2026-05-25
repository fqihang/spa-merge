# Capture Center Product Design

Date: 2026-05-25

## Purpose

Capture is SPA's work-signal supply layer. It should let local tools, agents, IM systems, clipboard actions, mobile channels, and collaboration systems send or expose useful work signals before context is lost.

The design goal is to expand capture capability without turning every connector into a bespoke product path. The product should expose one `Capture Center` for configuration, triggering, run history, failures, and protocol visibility, while each source keeps its own routing semantics.

## Confirmed Principles

- `Agent -> SeaTalk -> Clipboard -> Merge Portal -> Telegram` is roadmap/build order only. It is not runtime priority and must not decide conflict handling.
- Runtime behavior follows input mode and task policy, not source roadmap order.
- Push-style input and pull/scan-style input are different product modes.
- Authorized user-origin inputs should not be silently ignored because content is weak, media-only, or not classifiable yet.
- Connectors preserve source truth, provenance, dedupe keys, attachments, health, and diagnostics. AI Compile and human review decide value and artifact structure.
- Auto AI Compile is off by default and may be enabled per source later.

## Information Architecture

Add or evolve the existing Integrations/Runs surfaces toward a `Capture Center` with these sections:

- `Sources`: configured capture sources and their current state.
- `Triggers`: manual actions, schedules, event-based triggers, and push endpoints.
- `Runs`: task history for scans, syncs, digest generation, and capture tests.
- `Protocols`: local API, MCP, CLI, Wails bridge, and connector contract visibility.
- `Failures`: failed runs, skipped cycles, warnings, and performance alerts.

This can live under `Agent` initially, but the product language should make clear that Capture is a core product supply layer, not only an integration settings page.

## Input Modes

### Push API / Local Tool Delivery

Push inputs are delivered to SPA by an external local tool, agent, extension, or user action.

Examples:

- Codex or Claude skill captures a point.
- MCP or local HTTP API sends a lead.
- Clipboard capture is confirmed by the user.
- Browser extension saves selected text, a page, or an image.
- Future office IM relay or Merge Portal callback pushes a normalized event.

Product behavior:

- Do not label this as sync or polling.
- Validate, dedupe, persist inbound, and route according to the capture request.
- Show immediate success/failure where possible, including created object link.
- Preserve sender/source/tool identity, source refs, attachments, target hint, and raw payload metadata.

### Pull / Scan Inbound Sources

Pull/scan inputs are fetched by SPA from a configured source.

Examples:

- SeaTalk Later scan.
- SeaTalk focused group tracking.
- Telegram `getUpdates`.
- Merge Portal feedback pull.
- Future local file or Obsidian scans.

Product behavior:

- Manual and scheduled triggers enqueue the same job type.
- Every scan must compile config into a bounded `ReadPlan` before reading.
- The job must record cursor/window/limit, duration, created/skipped counts, warnings, and errors.
- Failed scheduled cycles should end as failed/skipped records without retry storms. The next scheduled cycle can try again.
- Manual runs should be visible, cancellable when possible, and should not start a competing same-connector reader job.

## Source Design

### Agent Capture

Roadmap position: first build target.

Scope:

- Codex, Claude, MCP, local HTTP API, CLI, and future skill packages.
- Explicit capture is enabled.
- Agent-suggested capture must ask first.
- Whole-session automatic capture is out of scope by default.

Default routing:

- Inbox-first Lead.
- Optional `requested_target_type` is stored as intent/hint.
- AI Compile later decides final structure and warnings.

Configuration:

- Copy Codex skill prompt.
- Copy Claude skill prompt.
- Copy MCP config.
- Create local API token.
- Test capture.
- Show status, last capture, last failure, and created object link.

### SeaTalk Capture

Roadmap position: second build target.

SeaTalk has two different user modes.

Later:

- User explicitly marked items as Later.
- Manual sync and optional light scheduled polling are acceptable.
- Each Later item should become an Inbox Lead when possible.
- If message body cannot be hydrated yet, create a ref-only Lead with warning and provenance instead of dropping it.

Focused group tracking:

- User configures one or more focused `group id` plus display name to remove repeated manual setup friction.
- Default trigger is manual sync.
- Scheduled group tracking is optional and off by default.
- Output should be `ContextDigestRun`, not a flood of raw group-message Leads.
- AI digest extracts follow-ups, decisions, conclusions, risks, and open questions.
- User chooses which digest items become Leads, artifacts, or Codex prompts.

Safety and performance:

- Do not launch `SeaTalk.app` for routine sync.
- Do not copy full multi-GB databases by default.
- Do not broad-scan then filter in SPA memory.
- Build a ReadPlan from focused group config, cursor/window/limit/columns.
- Use a SeaTalk reader single-flight lock.
- Default group window can be 24 hours with max 200 messages; hard cap should remain bounded.
- Slow, large, incomplete, and failed reads must be visible in Runs/Failures.

### Clipboard Capture

Roadmap position: third build target.

Scope:

- Text, links, screenshots/images, and local file references.
- User confirms capture.
- Optional dropdown lets the user choose a target intent.

Default routing:

- Always Inbox-first.
- Dropdown target is stored as `requested_target_type`; it does not bypass Inbox.
- Image/screenshot leads should show previews and should use vision/OCR during AI Compile when available.

### Merge Portal Capture

Roadmap position: fourth build target.

Merge Portal is collaboration sync, not raw capture.

Push:

- Push reviewed local signals, artifacts, or reports to Merge Portal only after explicit approval.
- Route key and Topic binding determine destination.

Pull:

- Pull feedback, comments, and merge results through a pull/scan job unless a future callback exists.
- Attach feedback back to the original artifact/thread/report where possible.
- Create an Inbox Lead only as fallback when the local target cannot be resolved.

### Telegram Capture

Roadmap position: fifth build target.

Scope:

- Mobile dropbox for text, photos, files, links, and low-information messages.
- Telegram `getUpdates` is a pull/scan source.
- Manual sync and optional scheduled sync share one task path.

Default routing:

- Authorized normal user inputs become Inbox Leads with source refs and attachments.
- No silent ignore based on content shape.
- Media captures should show previews when assets are available.

## Runtime Scheduling And Conflict Rules

Roadmap order must not affect runtime arbitration.

Runtime rules:

- User-triggered manual jobs should run immediately when safe.
- Scheduled jobs are opportunistic and bounded.
- If a same-connector job is already running, show the existing run and skip, defer, or offer cancellation rather than starting a competing reader.
- A manual high-value action may cause a scheduled cycle to skip/defer, but this is task policy, not source roadmap priority.
- Different connectors may run in parallel only within resource budgets.
- Dedupe keys, source cursors, source timestamps, and attach-back targets resolve duplicate or overlapping inputs.

## AI Compile And Routing Rules

- Inbox remains the review queue for raw or near-raw Leads.
- `requested_target_type` is a hint, not a final destination.
- Lead Distribution Compile should receive source metadata, input mode, source refs, attachments, requested target, and available topic context.
- AI Compile should transform into the target schema when it chooses follow-up, idea, badcase, goodcase, or insight/verification.
- Source connectors must not make final artifact-value decisions.
- Digest-first sources such as SeaTalk focused group tracking produce digest items first; only selected digest items become Leads or downstream prompts.

## Observability Requirements

Every capture run or event should make the following inspectable when applicable:

- Source and input mode.
- Trigger source: manual, schedule, event, API/MCP, connector event.
- Route decision and created object.
- Dedupe key or cursor.
- Attachments and asset status.
- Duration, item count, byte/read estimate, warnings, and errors.
- Whether AI Compile ran, skipped, failed, or is pending.

## MVP Slice Recommendation

Build in this sequence:

1. Capture Center shell and shared Source/Trigger/Runs vocabulary.
2. Push API path for Agent Capture, including skill/API/MCP visibility and test capture.
3. SeaTalk focused group config and manual digest sync path, reusing TaskManager and ReadPlan rules.
4. Clipboard target-hint polish and image preview consistency.
5. Merge Portal attach-back pull semantics.
6. Telegram media-safe Inbox path and optional schedule visibility.

This sequence proves the protocol with low-risk push first, then validates high-value pull/scan governance with SeaTalk.
