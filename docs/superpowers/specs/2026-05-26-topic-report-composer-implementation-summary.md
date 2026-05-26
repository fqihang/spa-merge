# Topic Report Composer Implementation Summary

Date: 2026-05-26

## What Landed

Topic Reports now have a composer flow designed around output work:

- Latest 50 signal lane: scoped to the current Topic workspace, sorted by `updated_at` descending, 10 per page.
- Manual AI highlight: user-triggered only; adds temporary highlight notes/rank metadata and does not auto-select, mutate source records, or push externally.
- Report focus notes: freeform user input is always included in the draft request.
- `Also push this as signal`: captured as intent metadata only; it does not push anything in V0.
- Weekly report metadata persistence: selected thread ids, focus notes, focus-note signal intent, and composer trace are stored with weekly reports.
- Submit-time checks: compact blocking/warning checks appear only after the user acts, replacing the previous permanent readiness rail.

## Code Shape

- Shared pure helpers: `src/shared/topic-report-composer.ts`
- Core AI highlight formatting/fallback: `src/core/topic-report-composer.ts`
- Weekly draft extension: `src/core/reports.ts`, `src/core/db.ts`, `src/core/server.ts`
- Renderer composer: `src/renderer/features/topics/topic-report-composer.tsx`
- Submit checks: `src/renderer/features/topics/topic-report-submit-checks.ts`

The renderer component trusts `ProjectWorkspace` to pass already-scoped Topic threads. Server-side highlight still filters from all threads by Topic name before invoking the AI/fallback path.

## Verified

- Focused tests: `src/shared/topic-report-composer.test.ts`, `src/core/topic-report-composer.test.ts`, `src/core/reports.test.ts`, `src/renderer/features/topics/topic-report-submit-checks.test.ts`, `src/renderer/features/topics/topic-report-composer.test.tsx`
- Full test suite: `npm test`
- TypeScript: `npm run typecheck`
- Shell boundary: `npm run shell:guard`
- Browser smoke: current SPA web path showed `Latest 50 Signals`, compact blocking check, and no permanent `Member Push Readiness` rail.

## Known Follow-ups

- Add full editable draft replacement inside the composer so old weekly editor UI can be retired instead of living below the composer.
- Connect explicit Merge Portal push route checks when the actual push action is implemented.
- Improve highlight prompt context with previous report and Topic knowledge beyond the current previous-report path.
- Add a small source-open affordance per signal card only when source detail navigation is ready.
