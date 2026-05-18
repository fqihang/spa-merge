## Design

### Endpoint

`POST /integrations/office-im/messages`

This endpoint is provider-neutral. It is intentionally not named after SeaTalk
because SPA should also accept Feishu/Lark, Slack, WeCom, DingTalk, and internal
office IM relay services through the same contract.

### Request Shape

The caller sends a normalized office IM event:

```json
{
  "provider": "seatalk",
  "workspace_id": "corp-1",
  "conversation": {
    "id": "group-123",
    "type": "group",
    "name": "Checkout weekly"
  },
  "sender": {
    "id": "u-456",
    "name": "Qihang",
    "email": "qihang@example.com"
  },
  "message": {
    "id": "m-789",
    "timestamp": "2026-05-17T08:00:00.000Z",
    "text": "/lead Checkout refund badcase from today's sync",
    "url": "https://example.invalid/message/m-789"
  },
  "attachments": [],
  "route_mode": "capture",
  "project": "Checkout",
  "topics": ["refund"],
  "raw_payload": {}
}
```

For convenience, the endpoint also accepts top-level `body`, `source_id`, and
`sender_name` fields for simple relays.

### Normalization

The endpoint creates an `InboundMessage`:

- `source_type`: `im:<provider>`
- `source_id`: provider message id, or caller-provided source id
- `sender`: sender display string
- `received_at`: message timestamp or request time
- `body`: message text or top-level body
- `attachments`: normalized attachment list
- `raw_payload`: provider, workspace, conversation, sender, message, raw payload,
  and office IM metadata
- `dedupe_key`: caller-provided value or
  `office-im:<provider>:<conversation-id>:<message-id>`

### Routing

If `auto_route` is true or omitted, the endpoint routes the inbound message
immediately. For V0:

- `capture` creates an Inbox Lead through existing inbound routing.
- `command_only` and `agent_action` mark the inbound message routed with the
  corresponding outcome.
- `chat` remains received/ignored through the current router until chat routing
  is implemented.

If `auto_route` is false, the endpoint only stores the `InboundMessage` for
manual or later routing.

### Idempotency

Repeat delivery should not create duplicate inbound rows or Leads. Existing
`dedupe_key` behavior already returns the first inbound row. The endpoint then
routes it idempotently; if a Lead already exists for that inbound message, the
existing Lead is returned.

### Security Boundary

V0 is a local-first API intended for local relays or trusted internal connectors.
Provider-specific signature validation, OAuth setup, token scopes, and public
webhook hosting are future connector work under Agent API/Integrations.
