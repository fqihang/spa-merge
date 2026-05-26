# Metric SSH-Key Data Channel Design

Date: 2026-05-26
Branch: `spa-metric-ux-0526`
Status: Approved direction, pending user review of written spec

## Summary

The main work is not a broad Metric UX or Q&A surface. The hard part is a reusable SSH-key authenticated data channel for permissioned Metric communication.

Merge Portal owns `metrics_list?accesskey=...` as the first read operation on that channel. `accesskey` is only a configured public-key reference; it is not a bearer token. The caller must prove possession of the matching private SSH key by signing a canonical request/challenge, similar to Git SSH public-key authentication. The current UI scope is a read-only My Metrics viewer that displays the API response. It does not create local follow state, update values, edit Metric Meta, manage access keys, or answer analytical questions.

SPA must not hard-code the launch Portal host. Settings owns a configurable Merge Portal domain/origin, defaulting to the local development host. Pair preview, pair accept, and My Metrics derive their Portal endpoints from that setting so the production Merge Portal domain can be adopted by changing configuration.

Future metric writes should use the same channel rather than a parallel integration path.

## Goals

- Build a metric data communication foundation that can authenticate configured devices or agents through SSH-like access keys.
- Resolve each request to an email principal.
- Enforce both key scope and Metric Meta permission.
- Make `metrics_list` the first read operation.
- Make Merge Portal responsible for verifying the registered public key, resolving email, filtering Metric Meta permission, and returning the filtered response.
- Preserve Metric Set L1/L2/L3 composition in the API response so My Metrics can display a hierarchy, not only a flat list.
- Keep the My Metrics UI read-only in this branch.
- Leave a clear path for future metric writes with reason/source and MetricUpdate audit records.

## Non-Goals

- No Metric Q&A or chat-style answering.
- No report wording generation, anomaly explanation, forecasting, or root-cause analysis.
- No follow/unfollow, local favorite list, or local personal metric preference state.
- No value update, Metric Meta edit, access-key creation, or other write operation in the My Metrics viewer.
- No raw SSH private key in URLs, request bodies, local storage, or server storage.
- No production warehouse SQL execution.

## Actors And Trust Model

Merge Portal has OAuth login state for the human session. The metric data channel uses a configured SSH-like access key to identify the device, agent, or local tool acting under that user.

The channel has four gates:

1. Key reference: Merge Portal resolves `accesskey` to a registered public key record.
2. Key possession: Merge Portal verifies the request/challenge signature with that public key.
3. Key scope: the key must have the required scope, such as `metric:read` or future `metric:write`.
4. Metric Meta permission: the resolved email must be allowed by the Metric's owner/read ACL/write ACL policy.

Key scope is never sufficient by itself. Metric Meta remains the business permission source.

## API Shape

First operation:

```http
GET /metrics_list?accesskey=<configured-key-reference>
```

`accesskey` is a configured key reference, fingerprint, or credential id. It is not raw private key material and must not be accepted by itself as a shared secret.

Required SSH-style proof headers:

```http
X-MP-SSH-Timestamp: 2026-05-26T10:00:00.000Z
X-MP-SSH-Nonce: 24-byte-or-longer-random-value
X-MP-SSH-Namespace: merge-portal-metrics
X-MP-SSH-Signature: <OpenSSH signature over canonical request>
```

Recommended response:

```json
{
  "principal": {
    "email": "user@example.com",
    "key_fingerprint": "SHA256:...",
    "scopes": ["metric:read"]
  },
  "metrics": [
    {
      "id": "metric-monee",
      "key": "monee-mp-buyer-adoption",
      "name": "Monee MP Buyer Adoption",
      "product_line_key": "ShopeePay",
      "value_type": "percent",
      "current_value": "42%",
      "current_value_raw": "0.42",
      "current_value_as_of": "2026-05-24",
      "domains": ["payment-processing"],
      "owner_emails": ["owner@example.com"],
      "readable_by_principal": true,
      "writable_by_principal": false,
      "last_update": {
        "changed_at": "2026-05-25T00:00:00.000Z",
        "reason": "Monthly close",
        "source": "ui"
      },
      "metric_sets": [
        {
          "id": "set-growth",
          "name": "ShopeePay Growth & PnL",
          "path": ["Overall Growth", "Monee MP Buyer Adoption"],
          "level": "L2"
        }
      ],
      "children": []
    }
  ],
  "metric_set_trees": [
    {
      "id": "set-growth",
      "name": "ShopeePay Growth & PnL",
      "nodes": [
        {
          "level": "L1",
          "metric_id": "metric-overall-growth",
          "name": "Overall Growth",
          "children": [
            {
              "level": "L2",
              "metric_id": "metric-monee",
              "name": "Monee MP Buyer Adoption",
              "children": []
            }
          ]
        }
      ]
    }
  ],
  "warnings": []
}
```

The response should already be filtered. SPA should not receive unauthorized metric rows and then filter them client-side.

## Signing Model

The production-ready design must use signed requests:

- Client sends a configured key reference through `accesskey`.
- Client signs a canonical request with the private key stored on the local device or agent runtime.
- Server looks up the public key/fingerprint for `accesskey`.
- Server verifies signature, timestamp, nonce, and body hash.
- Server resolves the key to email principal and scopes.

Canonical request fields should include:

- HTTP method
- Path
- Sorted query parameters, excluding signature fields
- SHA-256 hash of request body, or empty-body hash
- Timestamp
- Nonce
- Signature namespace, for example `merge-portal-metrics`

Replay protection should reject reused nonce values within a short window. Timestamp skew should be bounded. Failed signature attempts should produce audit/diagnostic events without exposing sensitive key details.

For implementation, prefer the same technical family as Git SSH authentication: the private key signs data, and the server verifies that signature against the registered public key. OpenSSH's `ssh-keygen -Y sign` / `ssh-keygen -Y verify` flow is an acceptable reference for a V0 server-side verifier or test harness. A temporary bearer-like key reference must not ship as the product behavior for `metrics_list`.

## Authorization Rules

Read operation:

- Require a valid key identity.
- Require a valid SSH-style request signature proving possession of the private key.
- Require `metric:read`.
- Include a metric only when the resolved email can read it through Metric Meta permission.
- Empty results are valid when the key is real but has no matching readable metrics.
- Assemble readable metrics into their Metric Set L1/L2/L3 paths after filtering. Unauthorized or archived nodes must not be sent for client-side hiding.

Future write operation:

- Require a valid key identity.
- Require `metric:write`.
- Require Metric Meta write permission.
- Require source and reason context.
- Apply the write through the canonical Metrics service.
- Create a MetricUpdate audit record with actor email, key fingerprint, source, reason, before/after payload, and timestamp.

## My Metrics UI

The branch UI should be a read-only viewer over `metrics_list`.

Primary states:

- Loading: calling `metrics_list`.
- Connected: show resolved principal, key fingerprint summary, and returned metric count.
- Empty: key is valid but no readable metrics were returned.
- Error: invalid/missing key, invalid signature, revoked key, missing scope, or network failure.

Metric row/card should show:

- Metric name and key
- Current display value
- Value type and as-of time
- Domain summary
- Owner/write ACL summary
- Last update reason when available
- Metric Set path when available
- Link or action to open canonical Metric detail in the existing admin/view surface

The viewer must not show save, edit, follow, unfollow, access-key creation, revoke, or value update controls.

## Error Handling

- `401 invalid_key`: missing, unknown, revoked, expired, or invalid signature.
- `403 missing_scope`: key exists but lacks `metric:read`.
- `200 metrics: []`: key is valid but Metric Meta permissions produce no visible metrics.
- `400 invalid_request`: malformed query, timestamp, nonce, or signature headers.
- `503 metrics_backend_unavailable`: Metrics service cannot be reached.

Errors shown in UI should explain the next useful action without leaking key material or private permission details.

## Testing

API tests should cover:

- Valid key with `metric:read` returns only allowed metrics.
- Valid key without `metric:read` returns missing-scope error.
- Valid key with scope but no Metric Meta permission returns no unauthorized metrics.
- Read ACL, write ACL, and public-readable metric cases.
- Revoked or expired key is rejected.
- Bad signature is rejected.
- Reused nonce is rejected.
- Response does not include archived metrics by default.

UI tests should cover:

- My Metrics calls the new API and renders returned rows.
- Empty state appears for valid key with no metrics.
- Error state appears for invalid key or missing scope.
- No write controls are present in the My Metrics viewer.
- Existing Metric Sets, Access Keys, and Audit Log admin surfaces remain separate.
- Response preserves L1/L2/L3 Metric Set composition after permission filtering.

## Open Implementation Notes

- Prefer putting channel verification behind a small service interface so the V0 verifier can evolve from development key-reference checks to real signed request verification without changing API handlers.
- Keep request/response contracts JSON-compatible for future Wails + Go backend direction.
- Do not duplicate Metrics permission logic in Merge Portal UI. Server-side filtering owns the permission boundary.
