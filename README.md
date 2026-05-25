# SPA

S Personal Assistance, a local-first Mac office memory assistant for capture, project knowledge triage, badcase/goodcase collection, and weekly report drafting.

## Goal

Build a desktop companion that is always present on macOS:

- Dock app and menu bar entry for a visible work-memory presence.
- Quick capture for project updates, ideas, cases, risks, todos, and follow-ups.
- Image lead capture from macOS Services/Quick Actions, with files stored under `~/Library/Application Support/SPA/lead-assets/images/`.
- Project CRUD with descriptions that act as future classification context.
- Lead-first flow: raw signals enter the Inbox feature as Leads, receive knowledge tags and project/topic classification tags, then move through pipeline/agent processing into typed threads and durable memory artifacts.
- Product-facing artifact types currently include Follow-up, Badcase, Goodcase, Idea, and Insights; legacy gap records can remain as compatibility data.
- Brain settings for OpenAI-compatible providers including OpenAI, DeepSeek, GLM, and custom endpoints.
- Editable Brain prompts for chat, lead triage, artifact proposal, clarification questions, weekly drafts, and knowledge merge.
- Chat over the latest local knowledge using the active Brain provider for ask, search, summarize, and discover flows.
- Local SQLite storage under `~/Library/Application Support/SPA/memory.sqlite`.
- HTTP API, CLI, and MCP server so Codex or other agents can send information into the same local memory.
- Weekly draft generation from selected projects/topics.

## Run

```bash
npm install
npm run dev
```

For a convenient local app restart on this machine, use the experience script:

```bash
npm run dev:app
```

It clears existing SPA dev processes from this workspace, then starts the renderer on `http://127.0.0.1:5175/` and the local core API on `http://127.0.0.1:37622`.

The dev command launches a local `SPA.app` shell, so macOS Dock, menu bar, and window naming show the product name instead of the runtime name. It also starts a local core service on:

```txt
http://127.0.0.1:37621
```

## CLI

```bash
npm run capture -- --project "SPA" --type progress --topic "MCP,周报" "完成了本地记忆核心和桌面工作台原型"
npm run capture:image -- --caption "Competitor checkout screenshot" /path/to/image.png
npm run weekly -- --week 2026-05-11 --project "SPA"
```

`capture` creates a Lead for the Inbox processing flow. Confirmed durable memory can still be written through the memory APIs.
`capture:image` copies or downloads an image into the SPA lead asset directory and creates an image Lead in Inbox.

## macOS Image Services

Install the right-click Services/Quick Actions:

```bash
npm run install:macos-image-service
```

This installs:

- `Send Image URL to SPA` for browser image URLs or selected image links.
- `Send Image File to SPA` for local image files.

If the Services menu does not refresh immediately, reopen the browser or log out and back in.

For Chrome's native page/text/image capture menus, use the unpacked extension in:

```txt
extensions/chrome-web-capture
```

Load it from `chrome://extensions` with Developer Mode enabled. Then use the extension icon to save the current page, right-click selected text to save a clip, or right-click an image and choose `Send image to SPA`.

## MCP

Run the local MCP server:

```bash
npm run mcp
```

Tools exposed:

- `capture_lead`
- `query_leads`
- `process_lead`
- `query_threads`
- `capture_memory`
- `query_memory`
- `create_weekly_draft`
- `update_memory_status`

## API

```http
POST /capture
POST /entries
GET /entries
PATCH /entries/:id
GET /leads
POST /leads
POST /leads/image
PATCH /leads/:id
POST /leads/:id/process
POST /integrations/office-im/messages
GET /threads
POST /threads
PATCH /threads/:id
POST /chat
GET /brain/config
PATCH /brain/config
GET /brain/prompts
PATCH /brain/prompts
POST /brain/test
GET /projects
POST /projects
PATCH /projects/:id
DELETE /projects/:id
GET /topics
POST /reports/weekly
```

### Office IM Intake

Reserved endpoint for SeaTalk-like company IM relays, including future Feishu/Lark,
Slack, WeCom, DingTalk, or internal webhook bridges:

```http
POST /integrations/office-im/messages
```

Minimal payload:

```json
{
  "provider": "seatalk",
  "conversation": {
    "id": "group-123",
    "type": "group",
    "name": "Checkout weekly"
  },
  "sender": {
    "id": "u-456",
    "name": "Qihang"
  },
  "message": {
    "id": "m-789",
    "timestamp": "2026-05-17T08:00:00.000Z",
    "text": "/lead Checkout refund badcase from today's sync"
  },
  "route_mode": "capture",
  "project": "Checkout",
  "topics": ["refund"]
}
```

By default the endpoint stores an `InboundMessage` and immediately routes
`capture` messages into an Inbox Lead with source `im:<provider>`. Set
`auto_route` to `false` to store the inbound message for later routing.
Repeated deliveries dedupe by `dedupe_key` when provided, otherwise by provider,
conversation id, and message id. Provider-specific auth, signature validation,
and public webhook hosting are future connector work under Agent API /
Integrations.
