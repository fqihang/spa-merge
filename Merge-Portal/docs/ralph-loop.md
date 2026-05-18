# Goal / RALPH Loop

Created: 2026-05-16
Status: active development loop

## Current Goal

Validate the first Merge Portal prototype:

```txt
Can the prototype stop behaving like four equal pages
and instead behave like a PIC Synthesis Desk with source lanes and secondary lenses?
```

## Loop Rules

- Start each loop with one narrow goal.
- Keep the prototype runnable.
- Add or update tests for the product invariant being protected.
- Run `typecheck`, `test`, and `build` before closing the loop.
- Record material product or workflow decisions in docs/PRD.

## Current Test Commands

```bash
npm run typecheck
npm run test
npm run build
```

Repository-level Merge Portal coverage commands:

```bash
npm run test:merge-portal
npm run test:merge-portal:coverage
```

## Loop 8: Runtime Unit Coverage

Goal:

- Make Merge Portal's Goal/RALPH closure measurable with deterministic unit and component coverage across the whole runtime prototype.

Changes:

- Added root-level `test:merge-portal` and `test:merge-portal:coverage` commands.
- Added Vitest/jsdom coverage configuration for `App.tsx`, `data.ts`, `i18n.ts`, and `main.tsx`.
- Added i18n tests for language options, aligned language packs, fallback behavior, interpolation, browser language detection, persistence, and no-window guards.
- Added fixture integrity tests for L1/L2/L3 Topic Groups, review item routing, signal comments, and feedback-event attachment.
- Added App component tests for the default PIC desk, topic-scope changes, source lanes, feedback log, sync details, signal comments, recommended decisions, custom feedback, Admin tree disclosure, root/child creation, deletion guards, member key validation, and save normalization.
- Added a main render-entry test.
- Documented a few defensive UI-impossible branches with explicit V8 ignore comments instead of forcing artificial product states.

Verification:

- `npm run test:merge-portal`: pass.
- `npm run test:merge-portal:coverage`: pass; statements 98.29%, branches 91.49%, functions 100%, lines 100%.

Next loop candidate:

- Add browser-level visual regression checks for the PIC desk and Admin tree once layout stabilizes.

## Loop 7: Needs Action Synthesis Desk

Goal:

- Execute the five-round PRD reflection by making the first screen answer one PIC question: what blocks this week's Topic Group synthesis, and what is my next action?

Changes:

- Defaulted the Source Rail to `Needs Action`.
- Removed the top-level `Outcomes` lens from V0 navigation.
- Promoted `Synthesis Draft` and readiness ahead of source evidence.
- Collapsed selected source evidence, sync details, and advanced decision chips.
- Added one recommended next action in the right context rail.
- Kept `Feedback Log` as a tracking lens rather than a feedback authoring surface.
- Updated the smoke test to protect the simplified information architecture.

Verification:

- `npm run typecheck`: pass.
- `npm run test`: pass.
- `npm run build`: pass.
- `npm run spec:validate -- simplify-merge-portal-synthesis-desk`: pass.
- Browser verification at `http://127.0.0.1:5174/`: default title is `PIC Synthesis Desk`; page shows `Needs Action`, `Synthesis Draft`, `Recommended next action`, `More actions`, `Sync details`, and `Selected source evidence`; top-level `Outcomes` button count is 0.

## Loop 6: User-Story-Led PIC Synthesis Desk

Goal:

- Implement the user-story-led redesign so the default product is a `PIC Synthesis Desk`, not a set of equal Weekly/Signals/Feedback/Actions tabs.

Changes:

- Replaced top-level daily navigation with a primary `PIC Synthesis Desk` entry plus secondary lenses.
- Demoted `Signals` into the desk's left Source Rail.
- Kept `Feedback` as a tracking lens and `Outcomes` as a follow-through lens.
- Added Source Rail groups: Weekly pushes, Signals, Missing / late, and Child syntheses.
- Reframed the center panel as a `Synthesis Canvas` with `TopicGroupWeeklySynthesis` output first.
- Preserved right Context Rail decisions, signal comment feedback, outcome preview, and SPA push/pull contract.
- Added child synthesis placeholder cards for roll-up mode.
- Updated smoke checks to protect the new IA.

Verification:

- `npm run typecheck`: pass.
- `npm run test`: pass.
- `npm run build`: pass.
- Browser verification at `http://127.0.0.1:5174/`: default title is `PIC Synthesis Desk`; page shows `Source Rail` and `Synthesis Canvas`; source groups include `Signals` and `Child syntheses`; Feedback lens shows `Pull feedback events`; returning to the primary desk restores `PIC Synthesis Desk`.

## Loop 5: Signal-Native Feedback

Goal:

- Accept the signal-native feedback recommendation and make the prototype show feedback as comments on a selected signal/report section, not as a standalone creation page.

Changes:

- Added `SignalComment` and `FeedbackEvent` fixture objects.
- Added push-route, portal merge request id, and target local signal id to review items.
- Reframed `Feedback` as a tracking lens for pull status and unresolved feedback events.
- Added source-signal navigation from a feedback event back into Weekly Synthesis or Signals.
- Added `Signal comments` inside the selected review detail.
- Changed the right context rail feedback composer into `Signal comment feedback`.
- Added an in-product SPA sync contract card showing `POST /merge-requests`, `GET /feedbacks`, target local signal, portal source, and cursor.
- Added compile/archive wording so feedback-bearing signals do not imply infinite comment loops.

Verification:

- `npm run typecheck`: pass.
- `npm run test`: pass.
- `npm run build`: pass.
- Browser verification at `http://127.0.0.1:5174/`: default title is `PIC Weekly Synthesis`; selected review shows `Signal comments`, `SPA push / pull contract`, `POST /merge-requests`, and `GET /feedbacks`; Feedback tracking lens shows `Pull feedback events` and source-signal open actions.

## Loop 4: PIC Weekly Synthesis Cockpit

Goal:

- Correct the default layout so Topic Group management is low-frequency Admin/Settings, while the homepage is a PIC weekly synthesis cockpit.

Changes:

- Replaced the old `Merge Workbench` / `Topic Group` mode switch with product navigation: Weekly Synthesis, Signals, Feedback, and Actions.
- Moved Admin/Settings to a top-right utility icon, following common website settings placement.
- Added compact Topic Group scope selector/breadcrumb to the top scope bar.
- Kept full classic L1/L2/L3 Topic Group tree management under Admin.
- Reframed Admin as routing identity configuration: Topic ID key plus member push keys.
- Removed real-time pushed/missing/late/feedback/routed-item stats from Admin.
- Changed the default homepage to `PIC Weekly Synthesis`.
- Added a visible `TopicGroupWeeklySynthesis` output preview above the weekly source detail.
- Renamed the right rail to context rail for section or signal decisions.
- Added thin Feedback and Actions surfaces so the prototype page map matches the new IA.
- Updated smoke checks to protect the new default layout.

Verification:

- `npm run typecheck`: pass.
- `npm run test`: pass.
- `npm run build`: pass.

## Loop 1: Prototype Invariants

Goal:

- Protect the two-lane PIC review concept while development begins.

Changes:

- Added `scripts/prototype-smoke.mjs`.
- Added `npm run test`.
- Smoke test checks that the prototype still contains:
  - weekly report lane
  - badcase/idea lane
  - weekly push statuses
  - core decision outputs
  - product brief two-lane thesis

Verification:

- `npm run typecheck`: pass.
- `npm run test`: pass.
- `npm run build`: pass.
- Local dev page responds at `http://127.0.0.1:5174/`.

Next loop candidate:

- Make lane counts and queue item transitions stateful so a PIC can actually confirm `request evidence`, `accept`, or `convert to action` in the prototype.

## Loop 2: Topic Group Routing

Goal:

- Add the Topic Group configuration workspace needed for employees to find the right Topic Group before pushing weekly reports, badcases, or ideas.

Changes:

- Added `TopicGroup` data and sample L1/L2/L3 tree.
- Added compact `Topic Group` mode beside `Merge Workbench`.
- Added Topic Group key/path visibility inside queue rows and review detail.
- Added classic collapsible left tree navigation plus right selected-topic settings.
- Added prototype interactions for add L1, insert child, save, delete with child guard, unique key validation, and L3 child prevention.
- Replaced the flat indented card list with disclosure-arrow expand/collapse behavior.
- Extended smoke checks to protect Topic Group tree, maximum L3 depth, and configuration actions.

Verification:

- `npm run typecheck`: pass.
- `npm run test`: pass.
- `npm run build`: pass.
- Local dev page responds at `http://127.0.0.1:5174/`.

## Loop 3: Weekly Template Coverage

Goal:

- Turn the weekly report lane from whole-report review into template-section merge review, using the real weekly update template as the target shape.

Changes:

- Added `WeeklyTemplateSection` data with section state, direction, evidence, source members, source reports, feedback prompt, and merge output.
- Added `Weekly Template Coverage` matrix inside the Workbench review panel.
- Added section states: ready, weak evidence, missing, conflict, and accepted.
- Added `TopicGroupWeeklySynthesis` preview as the output for accepted weekly sections.
- Added section-specific feedback context in the decision rail.
- Clicking a weak, missing, or conflicting section loads the matching feedback prompt.
- Extended smoke checks to protect template-section data and UI invariants.

Verification:

- `npm run typecheck`: pass.
- `npm run test`: pass.
- `npm run build`: pass.
- Local dev page responds at `http://127.0.0.1:5174/`.
