# Metrics Permission Rules

## Goal

Keep Metrics UI, API, MCP tools, and future agent skills aligned on one permission model. When this policy changes, update this document, the API enforcement code, and the UI validation in the same change.

## Core Model

- `read_acl`: email principals that can read a Metric but cannot write it.
- `write_acl`: email principals that can read and write a Metric.
- Empty `read_acl` means the Metric is public-readable inside the product line.
- `write_acl` must contain at least one email for every active Metric.
- `read_acl` does not grant write permission.
- `write_acl` always implies read permission.
- Access-key scope is necessary but not sufficient. A key must have the required scope and its bound email must pass the Metric ACL check.

## Programming Rule

- UI checks, HTTP APIs, MCP tools, and agent skills must call or mirror the same policy implemented in `src/core/metrics-permission-policy.ts`.
- Do not authorize writes from access-key scope alone. Required write decision is: valid key or session principal + required scope + email in `write_acl`.
- Do not authorize reads from access-key scope alone. Required read decision is: valid key or session principal + required scope + public-readable metric or email in `read_acl` / `write_acl`.
- Merge Portal UI requests resolve the logged-in Google/mock email into a session principal before calling Metrics APIs. Anonymous API requests may read only public-readable metrics and must not list private metrics, private Metric Set contents, or private audit entries.
- MCP tools must reuse the same checks. Current Metrics tools are `metrics_query`, `metric_set_read`, and `metric_value_update`; `metric_value_update` must require `metric:write`, email in `write_acl`, and write a `MetricUpdate` with `source = mcp`.
- Any future role/group/admin shortcut must be added to this document first, then implemented in the shared policy module and covered by tests.

## Definition Validation

Metric definition save must reject:

- Missing metric key or name.
- Missing `write_acl`.
- Missing Domain.
- Domain that does not exist in the Product line Domain registry.
- L2 with no L1.
- L3 with no L1 or L2.

Domain references are stored as a JSON string array in SQLite. Domain rename/cleanup is a future data migration/tooling task.

## Value Updates

- Current value is not edited in the Metric Set definition table.
- Current value is shown and updated in Metric View.
- Manual/API/agent value updates require write permission.
- Every successful value update creates a `MetricUpdate` audit record.

## Audit Log

- Audit log records action metadata: actor, source, update type, metric id/name, timestamp, key fingerprint when used, and reason.
- The database stores before/after payloads for traceability.
- User-facing Audit Log pages must not display before/after values by default to avoid leaking sensitive metric values.
- Audit Log APIs should filter returned entries to metrics readable by the current key/session/anonymous principal.

## Required Tests

- Missing `write_acl`, missing Domain, invalid Domain, and skipped L1/L2/L3 levels.
- Public-readable metric read with empty `read_acl`.
- Key has scope but email lacks ACL.
- Email has ACL but key lacks scope.
- Authorized value update creates one audit record per metric update.
- Metric delete/archive and Metric Set delete/archive create audit records with actor, source, update type, and key fingerprint when applicable.
