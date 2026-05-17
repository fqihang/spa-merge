# Expert Layout Review

Created: 2026-05-16
Status: recommendation

## Verdict

The current Merge Portal layout is structurally misaligned with the product job.

It works like a generic review inbox, but the product is not primarily an inbox. Merge Portal V0 should be a PIC weekly synthesis cockpit where the PIC produces weekly synthesis, structured feedback, and upward merge-ready outputs.

2026-05-16 user correction accepted: Topic Group is not a high-frequency function. The full Topic Group tree should not be visible on the default homepage. Topic Group should act as a compact scope selector in the work surface, while tree management lives under Admin/Settings.

## Why The Current Layout Feels Wrong

1. Topic Group scope and Topic Group management are mixed together.

   Topic Group is the routing context for every merge decision, but the full tree is low-frequency configuration. The work surface needs a compact selected Topic Group key/breadcrumb, not a constant management tree.

2. Weekly reports are presented too much like individual queue items.

   The weekly job is not to open one report, review it, and move on. The PIC needs to compare member pushes by template section, see who is missing, identify weak sections, and produce a `TopicGroupWeeklySynthesis`.

3. The output surface is not primary enough.

   The most important artifact is the group weekly synthesis. The current layout emphasizes input detail and decision chips, but the destination output feels secondary.

4. Settings occupy too much conceptual weight.

   Topic Group settings are necessary, but they are low-frequency operations. They should live behind a `Settings` tab or inspector for the selected Topic Group.

5. The decision rail is item-centric.

   The rail should respond to the selected context: member report, template section, badcase, idea, child Topic Group synthesis, or missing contributor.

## Recommended Information Architecture

Use this mental model:

```txt
Home / Weekly Synthesis
  -> compact Topic Group selector + week
      -> source coverage
      -> section-level merge board
      -> synthesis output preview
      -> contextual decisions and feedback

Admin / Settings
  -> Topic Group management tree
      -> key, parent, merge-up, PIC owner, members
```

The product should not feel like:

```txt
Mode switcher
  -> review queue
  -> item detail
  -> no visible synthesis destination
```

## Recommended Default Layout

```txt
Merge Portal Shell

Primary Navigation
  Weekly Synthesis / Signals / Feedback / Actions

Top Scope Bar
  compact Topic Group selector or breadcrumb
  week
  active template
  push summary
  roll-up level
  top-right settings icon opens Admin/Settings

Main PIC Workspace
  Tabs:
    Weekly Synthesis
    Signals
    Feedback
    Actions

Weekly Synthesis Tab
  Push roster
  Template section coverage board
  Section source snippets and provenance
  TopicGroupWeeklySynthesis output preview

Right Context Rail
  selected-context decisions
  section/member feedback composer
  accept / request evidence / request clarification / convert to action
  output impact preview

Admin / Topic Group Settings
  Classic L1 / L2 / L3 tree
  Selected Topic Group settings panel
  Add L1 / insert child / save / delete leaf
```

## V0 Screen Priority

P0 should make `Weekly Synthesis` the default screen. Topic Group should be visible as a scope control, but not as a full tree.

The weekly screen should answer these PIC questions in order:

1. Which Topic Group and week am I merging?
2. Who has pushed, who is missing, and who needs feedback?
3. Which weekly template sections are ready, weak, missing, conflicting, or accepted?
4. What will become the `TopicGroupWeeklySynthesis`?
5. What feedback or action should I send next?

The `Signals` tab should hold badcases and ideas. These are still important, but they should not compete with weekly synthesis as the default V0 screen.

The full Topic Group tree belongs in Admin/Settings because PICs create or adjust routing keys much less often than they merge weekly work.

## Layout Decisions

- Topic Group key is persistent as a compact scope selector or breadcrumb, not as a full homepage tree.
- Topic Group tree management belongs under Admin/Settings.
- Weekly synthesis is the default main workspace.
- The two input lanes become source lanes inside the selected Topic Group, not the primary IA.
- The decision rail remains sticky, but becomes context-sensitive instead of only item-detail based.
- Parent-level merge uses the same weekly synthesis layout, but its sources are child Topic Group syntheses instead of member pushes.

## Product Name For The Layout

Use `PIC Weekly Synthesis Cockpit` as the internal layout concept.

This preserves the PIC-first thesis while making the merge output, not the input queue, the center of gravity.
