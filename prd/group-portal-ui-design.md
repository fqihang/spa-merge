# Cloud Group Portal V0 UI Design Direction

Created: 2026-05-16
Status: draft design direction

## UI Thesis

Cloud Group Portal V0 should feel like a PIC weekly synthesis cockpit, not a generic portal, wiki, chat room, dashboard, isolated review inbox, or Topic Group administration tool.

2026-05-17 weekly system positioning:

Weekly reporting is not a historical leftover to remove. It is the primary adoption wedge for PIC users because it matches an existing management ritual: checking member progress, surfacing risks, and producing a group-level weekly synthesis. The design should keep weekly synthesis as the default entry, while making clear that SPA reduces the member-side burden by preparing report-ready material throughout the week.

The positioning copy should stay crisp:

- Member promise: SPA makes weekly reports no longer depend on memory.
- PIC promise: Portal makes weekly reports more than collected documents.
- Group promise: weekly reporting becomes the main collaboration merge ritual.

The V0 experience should make two P0 jobs visible: the PIC lands in a `Weekly Synthesis Cockpit`, and each member's SPA shows `Member Push Readiness` before the weekly push.

Implementation note:

- The Merge Portal top-level working surface should use `PIC Weekly Synthesis Cockpit` copy, not just generic synthesis desk copy.
- The cockpit should expose compact member/PIC/group promises plus a readiness card, while preserving the dense three-column review layout.

2026-05-17 user-story-led redesign:

The primary workspace should now be framed as a `PIC Synthesis Desk`. The design should stop treating Weekly Synthesis, Signals, Feedback, and Actions as four equally weighted destinations. Signals are source inputs, Feedback is a tracking lens, and Actions are output follow-through.

2026-05-16 expert layout review correction:

The primary screen should be `PIC Weekly Synthesis Cockpit`. The selected Topic Group is a compact work scope, and `Weekly Synthesis` is the default work surface. The previous queue-first `Merge Workbench` framing remains useful as a source review pattern, but it should not be the top-level information architecture.

2026-05-16 user correction:

The full Topic Group tree is not a high-frequency homepage function. It should live under Admin/Settings for routing-key and hierarchy management. The main work surface should show Topic Group only as a selector, breadcrumb, or scoped chip.

The PIC still reviews two input lanes:

1. Member weekly report pushes.
2. Default-shared badcase / idea signals.

The UI should optimize for fast review, structured feedback, and clear merge outcomes, but the visible center of gravity should be the synthesis output the PIC is producing.

2026-05-16 signal-feedback correction:

Feedback should be created and consumed in signal context first. A Feedback tab can remain as a tracking lens for unresolved feedback, but feedback creation should happen as comments on pushed ideas, badcases, weekly reports, or weekly template sections. Pulled feedback should appear under the contributor's original local SPA signal.

## Product Feel

Use the mental model of:

- Pull request review for group work signals.
- Issue triage console for weekly/report/signal review.
- Editorial review desk for deciding what becomes group-visible.

Avoid these mental models in V0:

- Social feed.
- Chat replacement.
- Generic document/wiki workspace.
- Big analytics dashboard as the primary product.
- File storage or artifact library first.

## Primary Layout

Recommended layout:

```txt
Top Scope Bar
  Topic Group selector or breadcrumb / Week / Active template / Sync state / Push summary / Roll-up level
  top-right settings icon opens Admin/Settings

Primary Workspace
  PIC Synthesis Desk

Left Source Rail
  Weekly pushes
  Default-shared signals
  Missing / late contributors
  Child Topic Group syntheses

Center Synthesis Canvas
  Push roster
  Template section coverage board
  Source snippets and provenance
  TopicGroupWeeklySynthesis output preview

Right Context Rail
  Decision chips
  Section/member feedback composer
  Outcome preview
  Visibility and routing controls

Secondary Lenses
  Feedback tracking
  Outcomes / Actions

Admin / Topic Group Settings
  Classic L1/L2/L3 tree
  Selected Topic Group settings panel
  Add L1 / insert child / save / delete leaf
```

### Top Scope Bar

Purpose:

- Anchor the PIC in the current group, project/scope, and reporting week.

Required elements:

- Group selector.
- Topic Group key selector/search, such as `growth.checkout`.
- Project or scope filter.
- Week selector.
- Weekly push summary: pushed, not pushed, late, needs feedback.
- Sync/source state for simulated or real incoming data.

Design note:

- This bar should be compact. It is a control strip, not a hero area.

### Topic Group

Purpose:

- Provide stable routing keys and hierarchy for member pushes and upward merge.

Required sections:

- Main work surface: compact Topic Group selector, breadcrumb, or scoped chip.
- Admin/Settings: classic collapsible Topic Group tree with L1, L2, and L3.
- Admin/Settings: search/filter for group key or owner.
- Admin/Settings: selected Topic Group identity fields for Topic ID key, name, level, parent, merge-up target, PIC owner, and description.
- Admin/Settings: member push key table with member name, member key, role, and computed push route.
- Admin/Settings: add L1, insert child under L1/L2, save settings, and delete leaf Topic Group.
- Admin/Settings: copy affordance for each computed push route, because the route is handed to the human member outside the portal.

Key rules:

- Employees use Topic Group keys to locate the correct group before pushing weekly reports, badcases, or ideas.
- Keys should be stable and human-readable, for example `growth.checkout.refunds`.
- Push routes should be stable and human-transferable, for example `growth.checkout.refunds/aria`.
- A push route is not an auth token; it is the routing contract that the member saves in their local SPA Project/Topic settings.
- V0 supports maximum tree depth L3. It should not show arbitrary-depth nesting.
- Accepted material can merge upward: L3 to L2, then L2 to L1.

Design note:

- Topic Group should not dominate the homepage. V0 should keep the selected key visible in the work surface, but the full classic tree and configuration belong in Admin/Settings. Avoid bulk member assignment, permission management, flat card lists, or an explanatory merge diagram in the main prototype.
- Admin/Settings should not show real-time operational metrics such as pushed, missing, late, feedback, child count, or routed-item count. The job of this page is routing identity.

### Weekly Synthesis Workspace

Purpose:

- Help the PIC produce a template-aligned `TopicGroupWeeklySynthesis` for the selected Topic Group and week.

Required sections:

- Push roster showing pushed, not pushed, late, needs feedback, and accepted states.
- Weekly template section coverage board.
- Section states: ready, weak evidence, missing, conflicting, and accepted.
- Source snippets and provenance for the selected section.
- Synthesis output preview showing what will merge upward.
- Section-specific feedback composer in the right context rail.
- Parent roll-up mode where the source units are child Topic Group syntheses instead of member pushes.
- Signal-native comments on selected report sections, with comments intended for the source member emitted as feedback events.

Design note:

- This is the default V0 work surface. The PIC's main job is not to process one item at a time; it is to see coverage, close gaps, synthesize accepted material, and decide what feedback or action is needed.
- The workspace should feel like a weekly operating ritual the PIC already wants, not a generic document authoring page. The product promise is that member SPAs make weekly reporting cheaper and more evidence-backed, while the portal makes group-level synthesis faster.

### Source Lanes

Purpose:

- Let the PIC inspect the raw source material behind the selected Topic Group and week.

Required lane switcher:

- `Weekly Reports`
- `Badcases & Ideas`

Weekly Reports lane:

- Member roster/status list.
- Status chips: `not_pushed`, `pushed`, `late`, `needs_feedback`, `accepted`.
- Sorting: needs feedback, late/not pushed, newly pushed, accepted.
- Each row should show member, project/scope, week, push time, and evidence quality.

Badcases & Ideas lane:

- Compact queue of submitted signals.
- Each row should show type, title/summary, contributor, project/scope, confidence, source/evidence status, and review state.
- Group by status: new, needs feedback, accepted, rejected/archived.

Design note:

- Queue rows should be scannable and compact. Do not use large decorative cards. These lanes are source drawers within the selected Topic Group, not the primary navigation model.

### Center Review Panel

Purpose:

- Help the PIC inspect a selected source item, template section, or signal when the synthesis board needs deeper review.

Required sections:

- One-line summary.
- Contributor and project/scope.
- Item type: weekly report, badcase, idea, gap, action candidate, contract candidate.
- Why it matters.
- Evidence quality and source summary.
- Provenance preview.
- Redaction preview: what group members will see vs what stays hidden.
- Related items or duplicate hints when available.
- Review history and prior feedback.

Recommended tabs or segmented control:

- `Summary`
- `Evidence`
- `Redaction`
- `History`

Design note:

- The center panel should answer: "Can I trust this source, and how should it affect the selected synthesis section?"
- Comments and feedback belong here or in the right context rail because they need source context. Do not make the PIC leave the signal detail just to create feedback.

### Right Context Rail

Purpose:

- Make PIC output fast and structured for the selected context.

Decision chips:

- `Accept`
- `Request evidence`
- `Request clarification`
- `Suggest rewrite`
- `Suggest redaction`
- `Convert to action`
- `Assign contract`
- `Reject`
- `Archive`

Embedded feedback composer:

- Appears when the chosen decision requires contributor feedback.
- Provides templates and editable text.
- Includes requested next step, due date when relevant, visibility, and routing.

Routing options:

- Private to contributor.
- Group-visible note.
- PIC-local note.
- Sync back to contributor's local SPA when allowed.

Outcome preview:

- Shows what will be created before confirmation: `GroupArtifact`, report digest item, `MergeFeedback`, `ActionProposal`, `GroupContract`, or rejected/archive decision.

Design note:

- The context rail should be sticky. The PIC should never need to scroll away from action controls, whether the selected context is a member, report, section, badcase, idea, or child Topic Group synthesis.

## Key UI Patterns

### Weekly Push Status Strip

Use a compact member-status strip or roster table, not a generic report list.

The PIC's first question is:

```txt
Who has pushed this week, who has not, and who needs feedback?
```

### Two Source Lanes

The workspace should make the two source lanes explicit:

- Weekly report pushes.
- Badcases & ideas.

This avoids the product feeling like a generic artifact inbox, while keeping weekly synthesis as the default work surface.

### Evidence And Provenance Chips

Show source trust as inspectable chips:

- source type
- source id
- contributor
- project/scope
- confidence
- evidence quality
- redaction state

### Redaction Preview

Use a preview/diff style interaction:

- Group-visible version.
- Hidden/private fields.
- Redaction notes.

This should be easy to inspect before accepting anything.

### Decision Chips Before Free Text

The PIC should choose a structured decision first, then optionally add explanation.

This keeps feedback measurable and avoids recreating chat.

### Feedback Templates

Templates should cover:

- Need more evidence.
- Need clearer context.
- Rewrite for group audience.
- Redact private details.
- Rejected because duplicate.
- Rejected because out of scope.
- Converted to action.
- Assigned as contract.

## MVP Surface Priority

P0:

- `PIC Weekly Synthesis Cockpit`
- `Weekly Synthesis`
- Compact Topic Group scope selector
- Topic Group tree management under Admin/Settings
- Thin `Feedback Queue` for unresolved contributor responses
- Thin `Action Board` for accepted action/contract outcomes

P1:

- Group Home summary
- Reports comparison page
- Artifacts library

P2:

- Members analytics
- Advanced settings
- Bulk review
- Group digest export

## What The First Prototype Should Show

Minimum clickable prototype states:

1. Main PIC workspace with:
   - compact Topic Group selector or breadcrumb
   - selected week
   - active template
   - push summary
2. Weekly Synthesis default workspace with 5 members:
   - 2 pushed
   - 1 needs feedback
   - 1 late
   - 1 not pushed
   - template section coverage board
   - `TopicGroupWeeklySynthesis` output preview
3. Admin/Settings Topic Group management with:
   - classic collapsible L1 / L2 / L3 rows
   - unique employee-facing keys
   - PIC owner
   - member push key rows
   - merge-up target
   - max depth L3
   - no live pushed/missing/feedback statistics
4. Signals tab with mixed badcases and ideas:
   - new badcase
   - idea with weak evidence
   - accepted idea
   - rejected duplicate
5. Context detail panel for one weekly template section, one report, one badcase, and one idea.
6. Redaction preview for at least one badcase.
7. Context rail with at least:
   - accept
   - request evidence
   - request clarification
   - suggest redaction
   - convert to action
   - reject
7. Feedback composer with template, visibility, routing, and outcome preview.

## Visual Style

Use:

- Calm operational styling.
- Dense but readable table/list rows.
- Split-pane layout.
- Small status chips with semantic color.
- Evidence chips and subtle borders.
- Minimal cards only for repeated queue/detail units.
- 8px or smaller border radius unless the existing design system requires otherwise.

Avoid:

- Marketing hero.
- Big decorative cards.
- Social feed.
- Chat-first layout.
- Dashboard-only KPI wall.
- Full-page report editor as the first experience.
- One-color palette dominated by a single hue.

## Design Test Questions

- Can the PIC identify missing weekly reports within 10 seconds?
- Can the PIC review one badcase without opening raw private material?
- Can the PIC send useful feedback in under 90 seconds?
- Can the PIC see what will become group-visible before accepting?
- Can the PIC convert an accepted signal into an action or contract without leaving the review flow?
