## Why

SPA already has a generic inbound message model and Telegram capture path, but
company office IMs such as SeaTalk, Feishu/Lark, Slack, WeCom, and DingTalk need
a stable HTTP API contract that callers can integrate with without learning
SPA's internal `InboundMessage` shape.

The user wants this reserved now so future office IM connectors can push work
signals into SPA the same way: normalize the external event, dedupe it, route it
as chat/capture/command/agent-action, and preserve provider provenance.

## What Changes

- Add a generic office-IM intake API under `/integrations/office-im/messages`.
- Accept provider-agnostic fields for sender, conversation, message, text,
  attachments, route mode, project/topic hints, and raw payload.
- Normalize the request into an existing `InboundMessage`.
- Optionally auto-route capture-mode messages into an Inbox Lead.
- Deduplicate repeat deliveries using a caller-provided dedupe key or a stable
  provider/conversation/message key.
- Document the API as the reserved path for SeaTalk-like office IM connectors.

## Capabilities

### New Capabilities

- `office-im-inbound-api`: External office IM integrations can push normalized
  messages into SPA through a provider-neutral local API.

### Modified Capabilities

- `agent-interfaces`: Agent API now has a concrete V0 office-IM intake endpoint
  in addition to generic inbound messages, MCP, CLI, and skill capture.

## Impact

- Updates core HTTP API.
- Reuses existing `inbound_messages` and Lead tables; no schema migration is
  required.
- Updates README API docs and PRD requirements/change log.
