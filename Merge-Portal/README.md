# Merge Portal

PIC-first Cloud Group Portal V0 prototype.

Merge Portal is a two-lane review workbench for a group PIC:

1. Member weekly report pushes.
2. Default-shared badcase and idea signals.

The product is intentionally not a generic group portal, wiki, chat room, or file store. The first prototype focuses on fast PIC review, structured feedback, and clear outcomes.

## Run

```bash
npm run dev -- --host 127.0.0.1 --port 5174
```

## Verify

```bash
npm run typecheck
npm run harness:diagnostics
npm run test
npm run build
```

`npm run test` writes a structured smoke report to:

```txt
../.tmp/merge-portal-smoke-report.json
```

`npm run harness:diagnostics` writes the logging/audit contract report to:

```txt
../.tmp/merge-portal-diagnostic-harness-report.json
```

## Structure

```txt
Merge-Portal/
  docs/          Product documents and decisions
  src/           React prototype source
  index.html     Vite entry
  package.json   Local prototype scripts
```

See `docs/ralph-loop.md` for the active goal-driven development loop.
See `docs/diagnostic-harness.md` for the logging and audit harness rules.
See `docs/topic-desk-implementation-notes.md` for the current Topic Desk implementation map and regression checklist.
See `docs/topic-groups.md` for Topic Group key and layered merge rules.
See `docs/weekly-template-merge-research.md` for the weekly template research that shapes Topic Group merge.

## Diagnostics

Merge Portal records lightweight structured diagnostic and audit events through `src/portal-events.ts`.

Current V0 storage is intentionally local to the prototype:

- in-memory event list for the running page
- `localStorage` persistence under `merge-portal.audit.events`
- smoke harness report under `../.tmp/merge-portal-smoke-report.json`
- diagnostic harness report under `../.tmp/merge-portal-diagnostic-harness-report.json`

Events must include stable action names, category, result, timestamp, and enough context to debug SPA push/pull and admin workflows. Route/API failures should use machine-readable error codes such as `invalid_route_key`, `unassigned_route_key`, or `inactive_contributor`.

## Core Flow

```txt
Weekly Report Push Lane
  -> Weekly Template Coverage
    -> section feedback / TopicGroupWeeklySynthesis
Default-shared Badcase / Idea Lane
  -> PIC review
    -> feedback / accept / action / contract
```
