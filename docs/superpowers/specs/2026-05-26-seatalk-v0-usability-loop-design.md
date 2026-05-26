# SeaTalk V0 Usability Loop Design

Date: 2026-05-26

## Purpose

SeaTalk capture already has a bounded product direction: only user-intentional SeaTalk items should enter SPA, and they should become ordinary Inbox Leads. The next step is not Group Tracking, command execution, or broad SeaTalk monitoring. The next step is a small end-to-end demo path that lets the user experience the whole loop and exposes the practical UX gaps.

The selected approach is a demo-first vertical slice using a mock configured self-chat source. It should make the path visible without depending on real SeaTalk local data access, official relay availability, or risky SeaTalk.app automation.

## Chosen Approach

Build a `Mock self-chat` experience path for SeaTalk V0:

1. The user opens SeaTalk integration settings.
2. The user enables or uses a demo self-chat source.
3. The user triggers a sync.
4. SPA creates one or two realistic SeaTalk Inbox Leads.
5. Inbox list shows the source as `SeaTalk`.
6. Lead detail shows original text, sender, conversation, timing, attachment/warning state, and trace.
7. The user can run the existing AI Compile flow on the Lead.

The mock source exists to prove UX and contracts. It should reuse the same core ingestion path as configured self-chat, not a separate fake Lead writer.

## Product Scope

In scope:

- SeaTalk integration setting entry for the V0 demo path.
- Manual sync action for mock self-chat.
- Connector health and sync result feedback.
- SeaTalk Lead visibility in Inbox list.
- SeaTalk provenance display in Lead detail.
- Existing Inbox Compile behavior on the resulting Lead.
- Playwright coverage for the path.

Out of scope:

- Real SeaTalk group scanning.
- Normal mentions, replies, unread messages, and notification capture.
- SeaTalk self-chat command execution.
- Automatic summary, task, weekly report, or Topic material creation at capture time.
- Official bot/relay implementation.
- Any code path that launches or mutates SeaTalk.app.

## UX Model

The user-facing model is simple: "SeaTalk can send selected work fragments into Inbox." The UI should not ask the user to think in internal capture channels such as Later, self-chat, relay, or source_kind unless they open diagnostics.

The SeaTalk settings page should answer four questions:

- Is SeaTalk capture configured?
- What intentional source can I test now?
- What happened in the last sync?
- Where can I see the captured result?

The Inbox should answer three questions:

- Did a SeaTalk item arrive?
- What was the original message and source context?
- Can I process it like any other Lead?

## Surfaces

### SeaTalk Integration Settings

The settings page should include a compact V0 demo block:

- Title: `SeaTalk Inbox Capture`.
- Status: setup, ready, syncing, warning, or error.
- Demo self-chat source: readable label and enabled state.
- Action: `Sync demo self-chat`.
- Last result: created count, skipped duplicate count, warning count, duration, and last run time.
- Link or action to open the latest created Inbox Lead when available.

The page can still show advanced connector details separately, but the default path should not lead with database paths, raw ids, or source_kind values.

### Inbox List

SeaTalk Leads should use the normal dense Inbox row model:

- Source column or chip: `SeaTalk`.
- Title/preview: generated from the message content.
- Time: captured time, with original sent time available in detail.
- No top-level `Later` or `self chat` product labels.

### Lead Detail

Lead detail should show a small provenance section for SeaTalk:

- Source: `SeaTalk`.
- Sender.
- Conversation label.
- Original sent time.
- Captured time.
- Attachments or attachment warnings.
- Trace fields such as source kind and message id only in advanced/diagnostic styling.

The detail page should not treat self-chat phrases as commands. For example, "帮我总结这个链接" remains message content until the user explicitly compiles or processes the Lead.

## Data Flow

```text
SeaTalk Settings
  -> Sync demo self-chat
  -> SeaTalkConnector.ingestSelfChatMessage
  -> CaptureIngestionService.ingestEvent
  -> InboundMessage with route_mode=capture
  -> Inbox Lead with source im:seatalk
  -> Inbox list/detail
  -> Existing AI Compile
```

The demo source should generate stable source ids and dedupe keys so repeated syncs do not flood Inbox. A second click should show skipped duplicates unless the demo fixture explicitly advances to a new message.

## Component Boundaries

- `SeaTalkConnector` owns self-chat normalization and force-routes self-chat as capture.
- `CaptureIngestionService` owns InboundMessage to Lead routing and dedupe behavior.
- SeaTalk integration API endpoints own user-triggered sync and status responses.
- Renderer integration settings own configuration/status/action display.
- Inbox list/detail own Lead browsing and provenance display.
- AI Compile remains connector-agnostic and should not gain SeaTalk-specific branches for this slice.

## Error Handling

The demo path should expose clear states:

- `setup`: demo source not enabled or not configured.
- `syncing`: action is in progress, scoped only to the SeaTalk sync button.
- `success`: new Lead count and link to latest Lead.
- `no_new_items`: sync completed but dedupe found no new messages.
- `warning`: Lead created with attachment or provenance warning.
- `error`: sync failed, with a short recovery hint.

Errors should say what happened, not imply SPA read messages it did not read. A failed sync must not create partial fake success UI.

## Testing

Unit and API coverage should verify:

- Mock self-chat sync uses the same self-chat ingestion path.
- Self-chat route mode is capture even if an input tries to override it.
- Repeated sync dedupes.
- Generic SeaTalk capture/inbound bypasses remain rejected.
- SeaTalk Lead metadata preserves sender, conversation, source_kind, timestamps, and attachment/warning data.

Playwright coverage should verify:

- Open SeaTalk integration settings.
- Run demo self-chat sync.
- See success feedback.
- Navigate to or find the created SeaTalk Lead in Inbox.
- Open Lead detail and see source/provenance content.
- Trigger existing AI Compile and verify the flow begins through normal Inbox behavior.

## Acceptance Criteria

- A user can run a local SeaTalk demo without real SeaTalk credentials or local database access.
- The demo creates at least one ordinary Inbox Lead through the same capture path as self-chat.
- Running the demo again does not create duplicate Leads for the same fixture message.
- Inbox list shows source `SeaTalk`.
- Lead detail shows original message content and SeaTalk provenance without exposing internal source_kind as a primary label.
- Existing AI Compile works on the SeaTalk Lead without SeaTalk-specific downstream logic.
- Sync status makes success, no-new-items, warning, and error states understandable.
- The implementation does not broaden capture to normal SeaTalk mentions, replies, unread messages, group traffic, or command execution.

## Implementation Backlog

1. Add or expose a demo self-chat sync action in the SeaTalk integration surface.
2. Route demo fixture messages through `SeaTalkConnector.ingestSelfChatMessage`.
3. Persist and return sync result fields needed by the UI.
4. Add SeaTalk provenance rendering in Lead detail if missing.
5. Add Playwright coverage for the full demo path.
6. Keep group tracking, official relay, and command execution as separate future designs.

## Spec Self-Review

- No incomplete markers remain.
- The scope is a single vertical slice and does not include Group Tracking or real SeaTalk reader expansion.
- Product surfaces, component boundaries, data flow, error handling, and tests all match the chosen C1 approach.
- The design preserves the prior intentional-capture rule and does not reopen broad SeaTalk monitoring.
