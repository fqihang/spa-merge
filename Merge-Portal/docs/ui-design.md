# UI Design Direction

Created: 2026-05-16
Status: draft

## Layout

2026-05-17 user-story-led redesign:

The primary layout should be a `PIC Synthesis Desk`. The product should not read as four equal feature tabs. `Signals` becomes a source lane/filter inside the desk, `Actions` becomes an outcome lens, and the former `Activity` / `Feedback` tracking lens is removed from current V0 pending a new feedback design.

2026-05-16 expert review correction:

The primary layout should be a `PIC Weekly Synthesis Cockpit`, not a mode-based inbox. Topic Group should be present as a compact scope selector, while the full tree management surface belongs under Admin/Settings.

```txt
Top Scope Bar
  Topic Group selector or breadcrumb / Week / Active template / Push summary / Roll-up level
  top-right settings icon opens Admin/Settings

Primary Workspace
  PIC Synthesis Desk

Left Source Rail
  Weekly pushes / Signals / Missing-late / Child syntheses

Center Synthesis Canvas
  TopicGroupWeeklySynthesis output preview / Template section coverage board / Source snippets

Right Context Rail
  Contextual decisions / Signal comment feedback / Output impact preview / SPA push-pull contract

Secondary Lenses
  Outcomes

Admin / Topic Group Settings
  Classic L1 / L2 / L3 tree / selected group settings
```

## Topic Group Surface

Topic Group is a routing model and work scope, not a frequent homepage function.

Required UI:

- In the main workspace, show selected Topic Group as a compact selector, breadcrumb, or scoped chip.
- In Admin/Settings, provide left classic collapsible tree navigation for L1/L2/L3.
- In Admin/Settings, support search/filter for group key or owner in the tree.
- In Admin/Settings, show selected-topic identity fields: Topic ID key, name, level, parent, merge-up target, PIC owner, and description.
- In Admin/Settings, show member push key settings: member name, member key, role, and computed push route such as `merge-t-growth-checkout-mina`.
- In Admin/Settings, support actions: add L1, insert child, save, delete.

Do not show the full Topic Group tree on the homepage by default. Topic Group supports layered merge, but the UI should present the work surface as a scoped weekly synthesis workspace and keep tree editing inside Admin/Settings.

Admin/Settings should not show real-time push statistics such as pushed, missing, late, feedback, or routed-item counts. Those belong to Weekly Synthesis, not routing configuration.

## Signal-Native Feedback

Feedback should be created in signal context first. A PIC or peer member comments on a pushed idea, badcase, weekly report, or weekly template section; comments that should return to the contributor become feedback events for SPA pull.

Design requirements:

- Show comments inside the selected signal/report-section detail or right context rail.
- Do not expose a top-level `Activity` / `Feedback` lens in the current V0 UI. Feedback will return through a separate future design; for now it should stay attached to the selected report/signal context.
- When feedback is pulled into SPA, it should render under the original local signal/thread with author identity.
- After feedback appears locally, SPA should drive the next step through LLM compile into a new/revised idea or a close/archive recommendation.

## Weekly Synthesis Workspace

The default workspace after choosing a Topic Group should be `Weekly Synthesis`.

Required UI:

- Synthesis output preview should sit before source review so the PIC understands the deliverable.
- Push roster showing who pushed, who is late, who has not pushed, and who needs feedback.
- Weekly template section coverage board with ready, weak, missing, conflicting, and accepted states.
- Section-level source snippets and provenance.
- Synthesis output preview for `TopicGroupWeeklySynthesis`.
- Section-specific feedback composer in the right context rail.
- Signal comments that can emit feedback events for contributor SPA pull.
- Parent roll-up mode where sources are child Topic Group syntheses instead of member pushes.

## Source Rail

The source rail replaces the idea that `Signals` should be a peer top-level page in V0.

Required source groups:

- Weekly pushes.
- Default-shared signals: idea and badcase.
- Missing and late contributors.
- Child Topic Group syntheses for upper-level roll-up.

Selecting a source item changes the selected context inside the synthesis desk. It should not feel like leaving the PIC's synthesis job.

## Design Principles

- Review-first, not browsing-first.
- Output-first, not queue-first.
- Decision chips before free text.
- Weekly push status visible at all times.
- Two input lanes stay explicit as source lanes, but they should not dominate the information architecture.
- Topic Group key stays visible as compact scope because it controls member routing and upward merge context.
- Evidence and redaction are inspectable before acceptance.
- Feedback is structured, routable, and attached to source context until the new feedback design is defined.
- Merge output is visible while the PIC reviews inputs.

## Avoid

- Social feed.
- Chat-first layout.
- Large marketing hero.
- Generic dashboard wall.
- Wiki-style document navigation as the first screen.
- Treating Topic Group management as the default homepage experience.
- Showing the full Topic Group tree on the default homepage.
- Making item queue review more important than weekly synthesis output.
- Treating Signals as a primary destination equal to synthesis.
- Treating Feedback or Activity as a current top-level destination.
