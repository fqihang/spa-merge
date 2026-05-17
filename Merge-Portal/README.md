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
npm run test
npm run build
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
See `docs/topic-groups.md` for Topic Group key and layered merge rules.
See `docs/weekly-template-merge-research.md` for the weekly template research that shapes Topic Group merge.

## Core Flow

```txt
Weekly Report Push Lane
  -> Weekly Template Coverage
    -> section feedback / TopicGroupWeeklySynthesis
Default-shared Badcase / Idea Lane
  -> PIC review
    -> feedback / accept / action / contract
```
