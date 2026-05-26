# SeaTalk Intentional Inbox Capture Design

Date: 2026-05-26

## Purpose

SeaTalk should become a low-noise source for SPA Inbox, not a replacement workbench for SeaTalk itself. The product goal is to let the user intentionally transfer a small number of useful SeaTalk items into SPA so they can be reviewed, compiled, and reused with the same Inbox Lead workflow as other capture sources.

The design must reduce information overload and avoid broad SeaTalk filtering or high-volume local-message scans. SPA should capture only content that carries explicit user intent.

## Confirmed Decisions

- SeaTalk items that enter SPA first become ordinary Inbox Leads.
- The Lead preserves original text, attachments or attachment references, source provenance, sender, conversation, timestamp, sync metadata, and warning state.
- AI interpretation happens after Lead creation through the existing Inbox/AI Compile mechanisms.
- Current V0 does not directly execute self-chat instructions such as "summarize this link" or "add to weekly report material".
- Inbox UI should expose the source as `SeaTalk`.
- `Later`, `self chat`, and future relay/bot channels are internal connector provenance, not front-stage product concepts.
- Daily mentions, replies, unread messages, normal group traffic, and ordinary SeaTalk notifications are out of SPA Inbox scope.

## Capture Scope

V0 accepts only user-intentional SeaTalk inputs:

1. `SeaTalk Later`: items the user explicitly marked for Later in SeaTalk.
2. `Configured self chat`: messages from the user's own SeaTalk account/conversation configured in SPA.
3. `Future official relay/bot`: allowed only if it follows the same explicit-user-transfer rule.

Everything else is excluded from Inbox capture:

- Normal `@me` mentions.
- Replies to the user.
- Unread messages.
- Broad group history.
- Generic group catch-up.
- High-volume search or filtering across SeaTalk history.

Focused group digest remains a separate product path from this design. It may produce Context Digest Runs, but it should not flood Inbox with raw group-message Leads.

## Product Surfaces

SeaTalk configuration belongs in SPA's integration or future Capture Center surface. It should not become a high-frequency SeaTalk workspace.

The setup surface should contain:

- Connector health: readable/unavailable, last sync time, last error, stale status, and ref-only warnings.
- Later capture: enabled state and manual sync action.
- Self chat capture: configured self account or conversation, enabled state, and manual sync action.
- Sync diagnostics: new Lead count, skipped duplicate count, ref-only count, attachment-warning count, duration, and cursor/window summary.

Inbox should remain simple:

- Lead list shows source `SeaTalk`.
- Lead detail may show provenance such as internal capture path, readable conversation name, sender, timestamp, sync time, attachment state, and warnings.
- Inbox does not need separate `Later` or `self chat` filters in V0 unless the generic Lead source/filter model later supports them naturally.

## Data Flow

```text
SeaTalk Later or configured self chat
  -> bounded connector ReadPlan
  -> read messages/items with cursor, window, and hard limits
  -> normalize to inbound capture event
  -> dedupe by stable source key
  -> hydrate text and attachments when safely available
  -> create ordinary Inbox Lead
  -> use existing Inbox review and AI Compile flow
```

Read plans must be explicit and bounded. A sync job should know which capture mode it is reading, which cursor/window is active, and how many items it may inspect or create.

## Data Contract

Every SeaTalk-created Lead should preserve:

- `source`: `SeaTalk`.
- `source_kind`: internal value such as `seatalk_later`, `seatalk_self_chat`, or future `seatalk_relay`.
- `source_ref`: stable message/item reference for dedupe and trace.
- `conversation`: readable conversation or self-chat label when available.
- `sender`: readable sender when available.
- `sent_at`: original SeaTalk message time when available.
- `captured_at`: SPA sync/capture time.
- `body`: original message text or best available extracted text.
- `attachments`: local asset records when hydration succeeds; otherwise references plus warning metadata.
- `warnings`: ref-only body, missing attachment, partial hydration, sync limit hit, or connector health issue.
- `raw_metadata`: compact connector metadata for diagnostics, hidden from normal UI unless advanced diagnostics are opened.

If text or attachment hydration fails, the connector should still create the best possible Lead when the source item is user-intentional. It should never invent message content.

## Behavior Rules

- Use the same Lead lifecycle as other Inbox Leads.
- Do not run SeaTalk-specific classification when a Lead is created.
- Do not direct-route SeaTalk self-chat instructions to actions in V0.
- Do not auto-create tasks, weekly report material, summaries, Topics, or artifacts from SeaTalk content at capture time.
- Reuse the existing Inbox Compile and review behavior for downstream interpretation.
- Dedupe repeated syncs so the same SeaTalk item does not create duplicate Leads.
- Keep `Later/self chat/relay` visible only as provenance or diagnostics, not as primary product navigation.

## Safety Boundaries

The connector must follow the SeaTalk safety policy:

- Do not launch or automate `SeaTalk.app`.
- Do not mark messages read.
- Do not send, pin, unpin, delete, or otherwise mutate SeaTalk state.
- Do not copy large chat databases for routine work.
- Do not broad-scan SeaTalk history.
- Do not expose raw internal SeaTalk identifiers in normal UI.
- Do not capture content unless the user configured that capture source or explicitly marked the item.

## Failure States

The UI and task history should make these states understandable:

- Connector unavailable.
- Sync failed.
- Sync hit time, message, or item limits.
- No new Leads after dedupe.
- Message body is ref-only.
- Attachment hydration failed.
- Self chat is not configured.
- The configured self-chat reference is invalid or unreadable.
- Sync is stale or repeatedly failing.

Failure copy should explain what happened and what the user can do next. It should not imply that SPA captured messages it did not actually read.

## Acceptance Criteria

- SeaTalk Later sync creates ordinary Inbox Leads when new user-marked Later items are available.
- Configured self-chat sync creates ordinary Inbox Leads only from the configured self conversation.
- Normal mentions, replies, unread messages, and broad group traffic do not create Inbox Leads.
- Re-running the same sync does not create duplicates.
- Inbox list shows source `SeaTalk` without exposing `Later` or `self chat` as top-level product concepts.
- Lead detail preserves original text, source provenance, timestamp, sender/conversation where available, and attachment state.
- Attachment failures create warning metadata instead of silently dropping the Lead.
- Self-chat text that looks like an instruction remains a normal Lead in V0 and does not directly trigger actions.
- SeaTalk Leads can be processed by the existing Inbox review and AI Compile flow without SeaTalk-specific downstream logic.

## Implementation Notes

- Existing SeaTalk Later and subscription structures should be reused where possible, but the V0 product scope for this design is intentional Inbox capture, not group subscription expansion.
- If current code exposes group/bot modes, the UI should distinguish them from this Inbox capture flow and avoid presenting them as default paths for personal Inbox intake.
- The future Capture Center should treat this connector as a pull/scan source with manual sync by default.
- Scheduled polling, if introduced later, must use the same bounded reader and task type as manual sync.

## Out Of Scope

- SeaTalk daily work assistant.
- SeaTalk notification replacement.
- Broad group digest design.
- Self-chat command execution.
- Automatic summary/task/report generation at capture time.
- Official SeaTalk bot/relay implementation details.
- Any private-client automation or SeaTalk state mutation.

## Spec Self-Review

- No placeholders or TBDs remain.
- The design keeps one scope: intentional SeaTalk items into ordinary Inbox Leads.
- Product behavior, connector provenance, UI visibility, data flow, safety, and tests are consistent.
- The design explicitly excludes command execution and broad SeaTalk monitoring to avoid scope drift.
