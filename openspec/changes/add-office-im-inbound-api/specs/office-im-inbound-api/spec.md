## ADDED Requirements

### Requirement: Office IM integrations can deliver normalized messages

SPA SHALL provide a provider-neutral HTTP API for company office IM integrations
such as SeaTalk, Feishu/Lark, Slack, WeCom, and DingTalk.

#### Scenario: Office IM relay posts a message

- **WHEN** a relay posts to `POST /integrations/office-im/messages`
- **THEN** SPA validates provider, sender, conversation, message, route, and attachment fields
- **THEN** SPA creates or reuses an `InboundMessage`
- **THEN** SPA preserves provider, sender, conversation, message id, message URL, workspace id, attachments, and raw payload metadata

### Requirement: Office IM messages can become Leads through existing routing

SPA SHALL route office IM messages through the existing inbound routing model
instead of creating a separate IM-specific capture workflow.

#### Scenario: Capture-mode office IM message arrives

- **WHEN** the request has `route_mode` set to `capture` and `auto_route` is omitted or true
- **THEN** SPA routes the inbound message
- **THEN** SPA creates an Inbox Lead
- **THEN** the Lead source is `im:<provider>`
- **THEN** the Lead metadata includes the originating inbound message id and office IM provenance

#### Scenario: Office IM message is stored for later routing

- **WHEN** the request has `auto_route` set to false
- **THEN** SPA stores the inbound message with status `received`
- **THEN** SPA does not create a Lead until a later route call

### Requirement: Office IM intake is idempotent

SPA SHALL avoid duplicate inbound rows and duplicate Leads for repeated office
IM event deliveries.

#### Scenario: Same provider message is delivered twice

- **WHEN** the same provider, conversation id, and message id are posted more than once
- **THEN** SPA returns the existing inbound message
- **THEN** SPA does not create a duplicate Lead

#### Scenario: Caller provides a custom dedupe key

- **WHEN** the request includes `dedupe_key`
- **THEN** SPA uses that key for idempotency instead of deriving one

### Requirement: API is documented for future office IM connectors

SPA SHALL document the office IM intake endpoint for future SeaTalk-like
connectors.

#### Scenario: Developer reviews API docs

- **WHEN** the developer opens the README API section
- **THEN** the office IM endpoint is listed with a minimal example payload
- **THEN** the docs state that provider-specific auth/signature handling is future connector work
