# Merge Portal V0 User Stories

Created: 2026-05-16
Status: draft

## 2026-05-17 Product Reflection: Roles And Use Cases

V0 should be judged by who voluntarily opens the product and what job they are trying to finish.

### Roles

| Role | Frequency | Why they open Merge Portal | Product implication |
| --- | --- | --- | --- |
| Group PIC | Daily / weekly | Produce weekly synthesis, review member pushes, comment on signals, decide merge outputs | Primary user. Homepage should serve PIC synthesis and review. |
| Group Member | Mostly through SPA, occasionally portal | Push weekly report/idea/badcase, read group-visible context, receive feedback locally | Member portal surface should stay thin; SPA is their main workspace. |
| Peer Reviewer | Occasional | Comment on another member's idea/badcase/report section with domain knowledge | Needs signal-level commenting, not full admin or synthesis controls. |
| Group Admin / PIC-as-admin | Low frequency | Configure Topic Group tree, member keys, push routes, ownership | Admin belongs in settings, not homepage. |
| Upper-level PIC | Weekly / roll-up cadence | Merge child Topic Group syntheses from L3 to L2 to L1 | Needs parent roll-up view over accepted syntheses, not raw member detail by default. |

### Primary V0 Use Cases

1. PIC opens the selected Topic Group for the week and checks member weekly report push coverage.
2. PIC reviews template-section coverage and identifies missing, weak, conflicting, or accepted sections.
3. PIC comments on a weak report section or signal; that comment becomes feedback for the contributor's SPA pull.
4. PIC accepts a section or signal into `TopicGroupWeeklySynthesis`, `GroupArtifact`, `ActionProposal`, or `GroupContract`.
5. PIC or peer reviewer reviews a default-shared idea/badcase and comments directly on the signal.
6. Member pushes an idea, badcase, or weekly report from local SPA using a configured push route.
7. Member pulls feedback into local SPA, sees it under the original signal, then compiles into a new idea/thread or closes/archive.
8. Admin configures Topic Group keys, member keys, push routes, and merge-up targets.
9. Upper-level PIC reviews child Topic Group syntheses and rolls accepted material upward.

### Product Reflection

- The portal is primarily a PIC work product, not a member collaboration home.
- Member value is mostly delivered through local SPA: push up selected signals, pull down feedback, compile locally.
- Peer reviewer value is signal-native commenting.
- Admin value is routing identity setup.
- The riskiest V0 assumption is whether PICs can produce better weekly synthesis and feedback faster than IM/docs. Everything else should support that test.

## US-MP-001: Weekly Push Status

As a Group PIC, I want to see which members have pushed, missed, or pushed late, so that I can follow up before group synthesis is blocked.

Acceptance criteria:

- Given a reporting week is active, when the PIC opens the workbench, then each member has a visible push status.
- Given a member has not pushed, when the PIC reviews weekly status, then the missing member is distinguishable from pushed and late members.
- Given a report needs feedback, when the PIC selects it, then the report opens in the review panel.

## US-MP-002: Badcase And Idea Review

As a Group PIC, I want default-shared badcases and ideas to enter a dedicated review lane, so that I can manage group-level signals without treating them as generic notes.

Acceptance criteria:

- Given a member submits a badcase or idea, when it enters the workbench, then it appears in the Badcases & Ideas lane.
- Given a signal is selected, when the PIC reviews it, then source, contributor, evidence, confidence, and redaction state are visible.
- Given a signal is accepted, when the PIC confirms, then an explicit output is created.

## US-MP-002A: Template-Aware Weekly Merge

As a Group PIC, I want weekly report pushes to be broken into template sections and sub-topic/direction updates, so that I can synthesize a Topic Group weekly update instead of manually stitching together full reports.

Acceptance criteria:

- Given member weekly pushes exist, when the PIC opens the weekly lane, then the Workbench can show progress/metrics, this-week progress, next-week plan, reusable conclusions, key insights, findings/problem-solving, PIC thinking, and references as separate merge sections.
- Given a required template section is missing, when the PIC reviews the report, then that section is marked as missing or weak.
- Given multiple members report on the same sub-topic/direction, when the PIC reviews the section, then source members and report ids remain visible.
- Given a section is accepted, when it merges into Topic Group weekly synthesis, then source provenance and confidence travel with it.

## US-MP-002B: Section-Specific Weekly Feedback

As a Group PIC, I want feedback to target a specific weekly template section, so that contributors know whether to add metrics, next-week targets, analysis, solution, references, or PIC thinking.

Acceptance criteria:

- Given a report lacks a next-week target, when the PIC requests feedback, then the feedback composer references the next-week plan section.
- Given a finding lacks analysis or solution, when the PIC requests feedback, then the feedback asks for the missing analysis or solution.
- Given a reference lacks link or key point, when the PIC requests feedback, then the feedback asks for the missing reference detail.
- Given feedback is sent, then the feedback item stores topic key, week, template section, source report, requested next step, and visibility.

## US-MP-003: Structured Feedback

As a Group PIC, I want to send structured feedback during review, so that contributors know exactly what to clarify, evidence, redact, or rewrite.

Acceptance criteria:

- Given an item needs more work, when the PIC chooses a feedback decision, then a feedback composer appears.
- Given feedback is sent, when the contributor receives it, then it includes requested next step and routing intent.
- Given feedback is private, when it is sent, then it does not become a group-visible artifact note.

## US-MP-003A: Signal-Native Comments As Feedback

As a PIC or peer member, I want to comment directly on a pushed idea, badcase, weekly report, or weekly template section, so that feedback stays attached to the source signal instead of becoming a disconnected message.

Acceptance criteria:

- Given a pushed signal is visible in Merge Portal, when I add a comment, then the comment is stored against that signal or report section.
- Given the comment should return to the source member, when it is saved, then the portal emits a feedback event with author identity, author role, target local signal id, and requested next step when present.
- Given the comment is only a local PIC note, when it is saved, then it does not sync back to the contributor.
- Given a member's SPA pulls feedback, when the target local signal id resolves, then the feedback appears under the original local idea, badcase, report section, or thread.

## US-MP-003B: Bounded Feedback Compile

As a Group Member, I want SPA to compile pulled feedback into a new idea/thread or close/archive decision, so that feedback does not become an infinite comment loop.

Acceptance criteria:

- Given my local signal has pulled feedback, when I run compile, then SPA sends the original signal, feedback comments, author metadata, and source provenance to the local LLM pipeline.
- Given the feedback improves the signal, when compile completes, then SPA creates a new/revised idea or thread draft with provenance and AI-supplemented reasoning clearly marked.
- Given the feedback resolves, duplicates, or invalidates the signal, when compile completes, then SPA recommends close/archive with a concise reason.
- Given a new idea/thread draft is created, when I have not explicitly approved push, then SPA does not automatically send it back to Merge Portal.

## US-MP-004: Outcome Preview

As a Group PIC, I want to see what my decision will create, so that I do not accidentally publish or route the wrong object.

Acceptance criteria:

- Given a decision is selected, when the PIC views the decision rail, then the expected output is shown.
- Given the decision is accept, then the output preview names a group artifact or report digest item.
- Given the decision is assign contract, then the output preview names a group contract.

## US-MP-005: Topic Group

As a Group Admin or PIC, I want to open Admin/Settings to navigate Topic Groups with a classic collapsible L1/L2/L3 tree, edit the selected group's routing key, and configure member push keys, so that members can push reports and signals to the correct group without turning the default PIC workspace into a broad admin console.

Acceptance criteria:

- Given Topic Groups exist, when I open Topic Group settings from Admin/Settings, then I can navigate a collapsible L1/L2/L3 tree on the left and edit the selected group's Topic ID key, name, PIC, description, and merge-up target on the right.
- Given a Topic Group has members, when I edit member push keys, then each member has a stable member key and role.
- Given a member pushes a weekly report, badcase, or idea, when the push route contains the Topic ID key and member key, then the portal can resolve both the Topic Group and contributor.
- Given a Topic Group has children, when I click its disclosure arrow, then its child Topic Groups expand or collapse without changing the selected Topic Group.
- Given a Group Admin or PIC is creating structure, when they add an L1 or insert a child under L1/L2, then the new Topic Group appears in the tree and becomes selected.
- Given a Topic Group has children, when I try to delete it, then deletion is blocked until child Topic Groups are removed.
- Given an employee knows a Topic Group key, when they use it to push a weekly report, badcase, or idea, then the item routes into that Topic Group's weekly synthesis workspace.
- Given I open the default PIC workspace, then Topic Group appears as a compact selector or breadcrumb instead of the full management tree.
- Given I open Topic Group settings, then I do not see real-time pushed, missing, late, feedback, child-count, or routed-item statistics.
- Given a Topic Group is L3, when material is accepted, then it can merge upward to the L2 parent.
- Given a Topic Group is L2, when material is accepted, then it can merge upward to the L1 parent.
- Given I am using the first prototype, then I should not see bulk member assignment or permission management in this surface.
