# /metricsync Skill Blueprint

Date: 2026-05-24
Status: V0 skill creation blueprint and HTML source

## Goal

Guide an agent builder to create a `/metricsync` skill that can read Metric Sets, inspect metric definitions, sync metric context into reports, and update metric values through audited Metrics APIs when permission allows.

## Recommended Name

- User-facing invocation name: `/metricsync`
- Package or folder id: `metricsync`

## Use It When

- The user wants to read a Metric Set hierarchy.
- The user wants to inspect metric definitions, values,口径, ACL, or Domains.
- The user wants to sync metric context into a report or Topic analysis.
- The user wants to update metric values through a controlled, auditable action.
- The user wants to validate whether a Topic or report references the right metric.

## Implementation Surfaces

Use Metrics MCP tools first when the agent runtime supports MCP. Use Metrics Management HTTP APIs for custom automation or runtimes without MCP.

MCP tool surfaces:

- `metrics_query`
- `metric_set_read`
- `metric_value_update`

Read surfaces:

- `GET /metrics`
- `GET /metrics/:id`
- `GET /metric-sets`
- `GET /metric-sets/:id/tree`
- `GET /metrics/:id/updates`

Write surfaces:

- `POST /metrics`
- `PATCH /metrics/:id`
- `POST /metrics/:id/value`
- `DELETE /metrics/:id`
- `POST /metric-sets`
- `PATCH /metric-sets/:id`
- `PUT /metric-sets/:id/items`
- `DELETE /metric-sets/:id`

Access key surfaces:

- `GET /metric-access-keys`
- `POST /metric-access-keys`
- `POST /metric-access-keys/:id/revoke`

Audit surfaces:

- `GET /metric-audit-log`
- `GET /metrics/:id/updates`

## Authentication And Permission Model

- Authenticate with an email-bound access key.
- Resolve the key to an email principal.
- Check key scope for the requested action.
- Check Metric ACL or Metric Set admin permission after scope passes.
- For MCP, `metric_value_update` must stamp `MetricUpdate.source = mcp`; HTTP API writes should use `ui`, `api`, or `agent` according to caller source.
- Never treat key scope alone as authorization.
- Treat empty `read_acl` as public-readable, but still require write ACL for writes.
- Block writes when actor email, scope, write permission, source, or reason is missing.

## Skill Instructions

- Preserve natural-language口径, SQL口径, value type, display value, raw value when available, Domains, ACLs, and L1/L2/L3 Metric Set hierarchy.
- Prefer Metric Set tree reads for hierarchy work and Metric reads for definition/value details.
- Do not duplicate metric definitions into Topic or Merge Portal data. Reference metric ids or keys instead.
- Before writing, summarize affected metrics, requested new values, source, reason, and expected audit records.
- Ask for explicit human approval before changing definitions, hierarchy, values, access keys, or deleting anything.
- Return affected metric ids, hierarchy path, permission check, before/after value summary, audit expectation, and validation result.
- User-facing responses should not expose before/after values unless the user is authorized to read that metric.

## Update Boundary

Update this doc when Metrics APIs, MCP tools, access-key scopes, MetricUpdate fields, value contracts, Metric Set hierarchy behavior, or permission rules change.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/skill-metricsync.html`
- `public/docs/en/skill-metricsync.html`
- `public/docs/id/skill-metricsync.html`
- `public/docs/skill-metricsync.html` as the English compatibility path.

The HTML should help an agent builder create the skill without reverse-engineering the product.

Required visual structure:

- Hero with skill name and package/folder id.
- Creation instruction code block.
- Cards: Use when, Implement with, Approval / safety gate.
- Prompt skeleton that tells the agent how to behave.
- Output contract chips.

Generation rules:

- Generate Chinese, English, and Bahasa Indonesia variants together.
- Keep Metric Set hierarchy, access-key scope, write permission, source, reason, and audit visible.
- Make blocked-write conditions clear.
- Do not frame metrics as Topic-owned data.

## Localized Visual HTML Content

```json visual-doc
{
  "content": {
    "zh": {
      "title": "/metricsync Skill 蓝图",
      "eyebrow": "Agent Skill Blueprint",
      "lead": "用于创建一个能读指标集、查指标口径、同步 report 指标上下文，并在授权后更新指标值的 skill。它必须遵守 Metric Set hierarchy、Metric ACL、access-key scope 和 MetricUpdate audit。",
      "command": "Create an agent skill with user-facing name /metricsync. Use folder/id metricsync.",
      "packageId": "metricsync",
      "useWhen": [
        "用户要读取 Metric Set hierarchy。",
        "用户要查看 metric definition、value、口径、ACL 或 Domains。",
        "用户要把指标上下文同步进 report 或 Topic 分析。",
        "用户要通过可审计动作更新 metric value。",
        "用户要校验 Topic/report 是否引用了正确 metric。"
      ],
      "tools": [
        "GET /metrics",
        "GET /metrics/:id",
        "GET /metric-sets/:id/tree",
        "metrics_query",
        "metric_set_read",
        "metric_value_update",
        "POST /metrics/:id/value",
        "PUT /metric-sets/:id/items",
        "GET /metric-audit-log",
        "POST /metric-access-keys"
      ],
      "rules": [
        "使用 email-bound access key 解析为 email principal。",
        "MCP 优先使用 metrics_query、metric_set_read、metric_value_update；HTTP API 用于自定义 automation。",
        "先检查 key scope，再检查 Metric ACL 或 Metric Set admin 权限。",
        "scope 不能绕过 ACL；空 read_acl 只代表公开可读，不代表可写。",
        "写入前必须说明 affected metrics、source、reason、预期 audit record，并获得明确 human approval。",
        "缺 actor email、scope、write permission、source、reason 或 approval 时阻止写入。"
      ],
      "output": [
        "metric ids",
        "hierarchy path",
        "permission check",
        "affected fields",
        "audit expectation",
        "validation result",
        "approval status"
      ]
    },
    "en": {
      "title": "/metricsync Skill Blueprint",
      "eyebrow": "Agent Skill Blueprint",
      "lead": "For creating a skill that reads Metric Sets, inspects metric definitions, syncs metric context into reports, and updates metric values after authorization. It must respect Metric Set hierarchy, Metric ACL, access-key scope, and MetricUpdate audit.",
      "command": "Create an agent skill with user-facing name /metricsync. Use folder/id metricsync.",
      "packageId": "metricsync",
      "useWhen": [
        "The user wants to read a Metric Set hierarchy.",
        "The user wants to inspect metric definition, value,口径, ACL, or Domains.",
        "The user wants to sync metric context into a report or Topic analysis.",
        "The user wants to update metric values through an auditable action.",
        "The user wants to validate whether a Topic/report references the right metric."
      ],
      "tools": [
        "GET /metrics",
        "GET /metrics/:id",
        "GET /metric-sets/:id/tree",
        "metrics_query",
        "metric_set_read",
        "metric_value_update",
        "POST /metrics/:id/value",
        "PUT /metric-sets/:id/items",
        "GET /metric-audit-log",
        "POST /metric-access-keys"
      ],
      "rules": [
        "Resolve an email-bound access key into an email principal.",
        "Prefer MCP tools metrics_query, metric_set_read, and metric_value_update; use HTTP APIs for custom automation.",
        "Check key scope first, then Metric ACL or Metric Set admin permission.",
        "Scope must not bypass ACL; an empty read_acl means public-readable only, not writable.",
        "Before writing, state affected metrics, source, reason, expected audit record, and get explicit human approval.",
        "Block writes when actor email, scope, write permission, source, reason, or approval is missing."
      ],
      "output": [
        "metric ids",
        "hierarchy path",
        "permission check",
        "affected fields",
        "audit expectation",
        "validation result",
        "approval status"
      ]
    },
    "id": {
      "title": "Blueprint Skill /metricsync",
      "eyebrow": "Agent Skill Blueprint",
      "lead": "Untuk membuat skill yang membaca Metric Set, memeriksa definisi metrik, menyinkronkan konteks metrik ke report, dan mengubah nilai metrik setelah otorisasi. Skill harus mengikuti hierarchy Metric Set, Metric ACL, scope access-key, dan audit MetricUpdate.",
      "command": "Create an agent skill with user-facing name /metricsync. Use folder/id metricsync.",
      "packageId": "metricsync",
      "useWhen": [
        "User ingin membaca hierarchy Metric Set.",
        "User ingin memeriksa metric definition, value,口径, ACL, atau Domains.",
        "User ingin sync konteks metrik ke report atau analisis Topic.",
        "User ingin update metric value melalui aksi yang dapat diaudit.",
        "User ingin validasi apakah Topic/report mereferensikan metric yang benar."
      ],
      "tools": [
        "GET /metrics",
        "GET /metrics/:id",
        "GET /metric-sets/:id/tree",
        "metrics_query",
        "metric_set_read",
        "metric_value_update",
        "POST /metrics/:id/value",
        "PUT /metric-sets/:id/items",
        "GET /metric-audit-log",
        "POST /metric-access-keys"
      ],
      "rules": [
        "Resolve access key berbasis email menjadi email principal.",
        "Utamakan tool MCP metrics_query, metric_set_read, dan metric_value_update; gunakan HTTP API untuk automation custom.",
        "Periksa scope key dahulu, lalu Metric ACL atau permission admin Metric Set.",
        "Scope tidak boleh melewati ACL; read_acl kosong hanya berarti public-readable, bukan writable.",
        "Sebelum write, jelaskan affected metrics, source, reason, audit record yang diharapkan, dan minta approval manusia eksplisit.",
        "Blokir write bila actor email, scope, write permission, source, reason, atau approval hilang."
      ],
      "output": [
        "metric ids",
        "hierarchy path",
        "permission check",
        "affected fields",
        "audit expectation",
        "validation result",
        "approval status"
      ]
    }
  }
}
```
