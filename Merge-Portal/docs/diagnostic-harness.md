# Merge Portal Diagnostic Harness

This harness prevents the Merge Portal logging and audit contract from quietly degrading during product iteration.

## Run

```bash
npm --prefix Merge-Portal run harness:diagnostics
```

The script writes:

```txt
.tmp/merge-portal-diagnostic-harness-report.json
```

## Guarded Rules

1. `src/portal-events.ts` remains the single event contract for prototype diagnostics.
2. Events keep stable context fields: action, category, result, timestamp, request id, route key, topic key, object identity, source system, idempotency key, and error code.
3. Route preview, route resolution, merge request creation, and feedback pull emit events.
4. Route/API failures use machine-readable error codes, not only free-text messages.
5. Auth session corruption, mock auth, sign-in persistence, and sign-out emit auth events.
6. Topic admin and Metrics admin actions emit audit events.
7. Clipboard route-key copy failures must not be swallowed or reported as success.
8. API tests must assert diagnostic events and stable `PortalApiError` codes.
9. User-facing copy for route-key copy failure must exist in English, Chinese, and Indonesian.
10. Silent failure patterns such as `catch(() => undefined)` and `catch { return null; }` are blocked in Merge Portal source files.

## Allowed Exception

`src/portal-events.ts` may catch localStorage failures because diagnostics must never break the product surface. Those catch blocks must stay explicitly commented and scoped to diagnostics storage only.

## When To Update

Update this harness whenever a new critical workflow is added, especially:

- new SPA -> Merge Portal API endpoints
- new feedback delivery states
- new Topic or Metrics admin mutations
- login or permission changes
- Admin Portal maintenance commands
