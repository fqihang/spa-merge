# MCP And Open API Catalog

Date: 2026-05-24
Status: V0 integration catalog

## Goal

Give agent and automation builders the concrete MCP tools and HTTP APIs they can integrate with.

## Target Readers

- Codex, Claude Code, Cursor-style skill builders.
- Internal automation owners.
- Platform integrators connecting SPA, Merge Portal, and Metrics Management.

## SPA MCP Service

Run:

```bash
npm run mcp
```

Available tools:

- `capture_lead`
- `capture_memory`
- `query_leads`
- `process_lead`
- `query_threads`
- `query_memory`
- `create_weekly_draft`
- `update_memory_status`
- `metrics_query`
- `metric_set_read`
- `metric_value_update`

## SPA Local HTTP APIs

- `POST /leads`
- `POST /leads/image`
- `POST /threads/:id/compile`
- `GET /weekly/reports`
- `POST /integrations/merge-portal/pair/preview`
- `POST /integrations/merge-portal/pair/accept`

## Metrics Management HTTP APIs

Read APIs:

- `GET /metrics`
- `GET /metrics/:id`
- `GET /metric-sets/:id/tree`
- `GET /metrics/:id/updates`
- `GET /metric-audit-log`

Definition and value write APIs:

- `POST /metrics`
- `PATCH /metrics/:id`
- `POST /metrics/:id/value`
- `DELETE /metrics/:id`

Metric Set APIs:

- `GET /metric-sets`
- `POST /metric-sets`
- `PATCH /metric-sets/:id`
- `PUT /metric-sets/:id/items`
- `DELETE /metric-sets/:id`

Access key APIs:

- `GET /metric-access-keys`
- `POST /metric-access-keys`
- `POST /metric-access-keys/:id/revoke`

Metrics API rules:

- Key scope is required but never enough by itself.
- API requests resolve to an email principal, then still pass Metric ACL or Metric Set admin checks.
- MCP Metrics tools use the same access-key scope and Metric ACL checks as HTTP APIs.
- Value writes and destructive actions must create audit records.
- User-facing audit views must not display before/after metric values by default.

## Merge Portal APIs

- `POST /api/pair/preview`
- `POST /api/merge-requests`
- `GET /api/feedbacks`

## Integration Rules

- Use MCP when the agent runtime supports MCP.
- Use HTTP APIs when building custom automation outside an MCP client.
- Keep write actions human-approved unless a future policy explicitly authorizes automation.
- Preserve source ids, route keys, actor email, affected ids, and validation results in outputs.

## Update Boundary

Update this doc whenever an MCP tool, SPA HTTP endpoint, Merge Portal API, Metrics API, or auth rule changes.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/integration-api-catalog.html`
- `public/docs/en/integration-api-catalog.html`
- `public/docs/id/integration-api-catalog.html`
- `public/docs/integration-api-catalog.html` as the English compatibility path.

The HTML should be a scannable integration catalog for agent and automation builders.

Required visual structure:

- Hero with the API catalog purpose and `npm run mcp` command.
- API groups as cards: SPA MCP tools, SPA HTTP APIs, Merge Portal APIs.
- Each API/tool should be shown as a compact chip.
- Callout for integration rules: prefer MCP where available, use HTTP for custom automation, keep writes approved and auditable.
- Dedicated Metrics API group with read, write, Metric Set, access-key, and audit endpoints.

Generation rules:

- Prioritize exact tool/endpoint names over prose.
- Generate Chinese, English, and Bahasa Indonesia variants in the same update. The active Docs UI selects the matching variant from the site language option.
- Keep the catalog easy to update as endpoints change.
- Do not invent endpoints that are not listed in this Markdown.
- Keep Metrics API permission language aligned with `prd/metrics-permission-rules.md`.
