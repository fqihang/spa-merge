## Why

The Merge Portal V0 UI has accumulated too many equally prominent surfaces: topic administration, source lanes, feedback tracking, outcome actions, sync contracts, and live counts compete with the PIC's primary job.

The latest product reflection concluded that V0 should be PIC-first: the PIC needs to know what blocks this week's merge, synthesize the group output, leave signal-native feedback when needed, and let lower-frequency setup or audit details sit behind settings or disclosure.

## What Changes

- Make the default home view a focused PIC Synthesis Desk.
- Default the source rail to `Needs Action` instead of treating weekly pushes, signals, child syntheses, and missing items as equal peers.
- Put the synthesis draft and readiness state ahead of selected source evidence.
- Collapse source detail, sync/API details, and secondary decision actions behind disclosures.
- Show one recommended next action in the right rail, while preserving the full decision set under `More actions`.
- Remove the top-level Outcomes lens from V0 navigation until stateful outcomes are implemented.
- Keep Feedback as a tracking log, not the place where feedback is authored.

## Capabilities

### Modified Capabilities

- `merge-portal`: PIC Synthesis Desk information architecture and V0 review flow.

## Impact

- Updates the Merge Portal React prototype UI and smoke checks.
- Updates the Merge Portal RALPH loop documentation.
- Records the implementation decision in the repository PRD change log.
