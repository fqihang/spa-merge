## Context

The V0 product model has three durable concepts:

- Members push weekly reports, badcases, and ideas from their local SPA.
- PICs merge material for a Topic Group and leave signal-native comments as feedback.
- Members pull feedback back into their SPA, then either compile the thread into a new artifact or close/archive it.

Topic Group setup, member key management, route keys, and sync contracts are important but low-frequency. They should not dominate the PIC's daily merge surface.

## Decisions

1. Use a single default working mode: PIC Synthesis Desk.

   The desk opens on synthesis readiness and blockers. It does not start with Topic Group settings or a broad dashboard.

2. Use `Needs Action` as the default source filter.

   PICs should see missing pushes, weak evidence, conflicts, and open feedback first. Weekly, signals, and child syntheses remain available as filters.

3. Put synthesis before source inspection.

   The center panel shows the current synthesis draft and weekly template coverage first. Selected source details move into a collapsed evidence disclosure.

4. Make one recommendation visible.

   The right rail presents a recommended decision based on the selected item and section. The full set of chips remains under `More actions` for control without crowding.

5. Treat API and sync detail as implementation context.

   Merge request and feedback APIs are still documented in the UI, but hidden under `Sync details` because the PIC does not need to read them during every merge.

## Risks / Trade-offs

- The prototype still uses static sample data, so recommended actions are heuristic rather than backed by persisted workflow state.
- Hiding outcomes reduces visible ambition, but it prevents V0 from implying a workflow it cannot yet execute.
- Collapsed evidence depends on clear disclosure labels; browser verification should confirm the first screen still communicates enough.
