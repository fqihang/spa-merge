# Weekly Template Merge Research

Created: 2026-05-16
Status: draft research
Skills used: `define-problem-statement`, `define-opportunity-tree`, `deliver-user-stories`

Source template: `/Users/qihang.feng/Downloads/Weekly-Updates-Templates.md`

## Template Reading

The weekly template is not a simple status report. It asks the group to produce a reusable synthesis across several kinds of work signal:

| Template area | What it asks for | Merge implication |
| --- | --- | --- |
| Progress update | Metrics, sub-topic/direction progress, this week's achievements, next week's plan/target | Merge by Topic Group and direction, not by full member document |
| Reusable conclusion | Positive/negative conclusions after continued exploration of a topic | Promote repeated findings into reusable group knowledge |
| Key insights / thinking | Important thinking from badcase solving, direction changes, decisions, todo plans, tech/product design links | Detect cognitive updates and decision shifts, not only completed work |
| Findings / problem solving | Base case/challenge/finding, analysis, solution | Treat badcases and problem-solving cases as first-class merge units |
| PIC thinking report | Per-person current thinking, key findings/cognitive updates, todo for each sub-topic/direction | Preserve contributor thinking and ownership while merging upward |
| Industry references | Article/link plus key points | Keep external evidence as references, not unsupported claims |

Core insight:

- Topic Group merge should be template-slot merge, not raw report concatenation.
- The PIC's job is to turn many member pushes into a Topic Group weekly synthesis with coverage, gaps, reusable conclusions, and action candidates.
- L3/L2/L1 layered merge should preserve the same template shape so each level can synthesize upward without losing source provenance.

## Problem Statement

### Problem Summary

Group weekly reports contain structured signals across progress, plans, reusable conclusions, key insights, problem-solving cases, PIC thinking, and references. If Merge Portal only treats each weekly push as one generic review item, the PIC still has to manually read, compare, and rewrite member updates into a group-level synthesis.

The product problem is to help PICs merge section-level weekly report signals across Topic Groups, while preserving contributor ownership, source evidence, missing sections, and feedback needs.

### User Impact

Who is affected:

- Group PICs responsible for weekly synthesis and upward reporting.
- Group members who submit weekly updates and need clear feedback on what is missing.
- Higher-level PICs who consume child Topic Group summaries and need comparable structure.

How they are affected:

- PICs cannot tell which template sections are complete, weak, duplicated, or contradictory without manual reading.
- Members may submit progress but miss next-week target, reusable conclusion, analysis, or references.
- L2/L1 synthesis becomes slow because each lower-level report may use the template inconsistently.

Scale of impact:

- Every reporting cycle for every Topic Group with weekly pushes.
- The pain increases with each extra member, sub-topic, and hierarchy level.

### Business Context

Strategic alignment:

- Merge Portal should make group communication evidence-backed and action-oriented, not just collect documents.
- Topic Group hierarchy only works if each level can consume a consistent weekly synthesis shape from the level below.

Business impact:

- Faster PIC synthesis.
- Better report quality.
- Fewer missing follow-ups after badcases, insights, and decisions.
- Better reuse of proven conclusions and problem-solving patterns.

Why now:

- Topic Group routing has been defined. The next design decision is what each routed weekly push becomes after merge.
- The weekly template reveals the target output shape and should guide Workbench design before deeper implementation.

### Success Criteria

| Metric | Current Baseline | Target | Timeline |
| --- | --- | --- | --- |
| PIC synthesis time | Manual reconstruction from member reports | PIC can identify merge-ready sections and gaps within 10 minutes for a small Topic Group | V0 prototype test |
| Section coverage visibility | Not explicit | 100% of required template sections show ready / weak / missing state | V0 prototype test |
| Feedback specificity | Generic feedback or chat | 80% of feedback links to a specific template section and requested next step | V0 prototype test |
| Provenance trust | Source reading required | Every merged section shows source member/report/topic evidence | V0 prototype test |

### Constraints And Considerations

- V0 should still stay PIC-first and lightweight.
- Do not build a full report editor before the merge/feedback loop is validated.
- Do not expose raw personal notes; weekly pushes must remain reviewed, summarized, and provenance-backed.
- Topic Group hierarchy is limited to L1/L2/L3.
- Section-level merge must support missing/weak evidence, not pretend every section is complete.

### Open Questions

- Does a member weekly push target one Topic Group or multiple Topic Groups when their work crosses directions?
- Which template sections are mandatory for V0: progress, next-week plan, insights, problem-solving, PIC thinking, references?
- Should PIC thinking report be member-authored, PIC-authored, or both?
- How much AI synthesis should happen before PIC review versus after PIC selects accepted sections?
- Does `industry references` belong in weekly merge V0 or later evidence/reference handling?

## Opportunity Solution Tree

### Desired Outcome

Outcome statement:

- Help PICs produce a template-aligned Topic Group weekly synthesis from member pushes and child Topic Group summaries with less manual rewriting and better feedback quality.

Current state:

- Weekly pushes are treated as review items, but template-section coverage and section-level merge are not yet modeled in the prototype.

Target state:

- The Workbench can show template coverage by Topic Group/week, expose weak or missing sections, and let PICs merge accepted sections upward into L2/L1 synthesis.

Owner:

- Group PIC / Merge Portal product owner.

### Visual Tree

```txt
Outcome: Template-aligned Topic Group weekly synthesis
  O1: PIC needs to see section coverage and gaps
    S1: Template coverage matrix by Topic Group/week
    S2: Section readiness chips: ready, weak, missing, conflict
    S3: Missing-section feedback shortcuts
  O2: PIC needs to merge by sub-topic/direction
    S1: Direction-level grouping inside weekly report lane
    S2: Merge selected sections into Topic Group synthesis
    S3: Preserve contributor/source list per merged section
  O3: PIC needs insights and badcases to become reusable conclusions or actions
    S1: Promote finding/problem-solving rows into reusable conclusions
    S2: Convert weak findings into evidence feedback
    S3: Convert accepted findings into ActionProposal or GroupContract
  O4: Higher-level PIC needs child summaries in the same shape
    S1: L3 synthesis emits the same template slots for L2
    S2: L2 synthesis emits the same template slots for L1
    S3: Roll-up preview shows source Topic Groups and open gaps
```

### Opportunity Branches

#### O1: PIC needs to see section coverage and gaps

Evidence:

- The source template has required areas beyond progress: next-week plan, reusable conclusion, key insights, findings/problem-solving, PIC thinking, and references.
- Missing sections create follow-up work for the PIC.

Potential solutions:

- Template coverage matrix by member/topic/section.
- Section readiness chips: ready, weak evidence, missing, conflicting, needs PIC decision.
- Feedback shortcuts tied to a missing or weak section.

Riskiest assumption:

- PICs will trust section coverage enough to review faster than reading whole reports.

Test:

- Give PICs 5 weekly pushes and measure whether they can identify missing/weak sections in under 10 minutes.

#### O2: PIC needs to merge by sub-topic/direction

Evidence:

- The template repeats "sub-topic/directions updates" and asks for this-week progress and next-week targets per direction.
- Topic Group keys already organize work by hierarchy.

Potential solutions:

- Direction grouping inside the weekly lane.
- Section-level accept/reject/request-feedback actions.
- Topic Group weekly synthesis output with per-section provenance.

Riskiest assumption:

- Direction-level grouping is more useful than member-level grouping for weekly merge.

Test:

- Compare a member-first queue and direction-first queue on synthesis time and PIC confidence.

#### O3: PIC needs findings to become reusable conclusions or actions

Evidence:

- The template explicitly asks for reusable positive/negative conclusions and finding/problem/solution tables.
- Existing Merge Portal direction already includes `ActionProposal` and `GroupContract`.

Potential solutions:

- Promote finding/problem-solving rows into reusable conclusions.
- Convert finding rows into action proposals when they imply next steps.
- Request evidence or analysis when a finding lacks support.

Riskiest assumption:

- PICs can distinguish "reusable conclusion" from one-off weekly progress quickly enough in the Workbench.

Test:

- Ask PICs to classify 10 report snippets as progress, reusable conclusion, finding, action candidate, or feedback needed.

#### O4: Higher-level PIC needs child summaries in the same shape

Evidence:

- Topic Group merge is layered L3 -> L2 -> L1.
- If each level emits a different shape, upward merge becomes manual again.

Potential solutions:

- L3/L2/L1 syntheses all use the same template section contract.
- Roll-up preview shows source Topic Groups, source members, section confidence, and open gaps.
- Conflict/duplicate detection between child Topic Groups.

Riskiest assumption:

- The same template sections work across L3, L2, and L1 without becoming too verbose.

Test:

- Simulate two L3 summaries and ask an L2 PIC to merge them into one L2 template output.

### Prioritization

Current focus:

- O1 and O2 first: template coverage and sub-topic/direction merge.

Rationale:

- Without coverage and direction-level merge, the Workbench remains a document review queue, not a weekly synthesis tool.

Opportunity ranking:

| Rank | Opportunity | Impact | Confidence | Effort | Score |
| --- | --- | --- | --- | --- | --- |
| 1 | Section coverage and gaps | High | High | Medium | Highest |
| 2 | Sub-topic/direction merge | High | High | Medium | Highest |
| 3 | Findings to conclusions/actions | High | Medium | Medium | High |
| 4 | Same-shape upward roll-up | High | Medium | Large | Later V0/P1 |

## User Stories

### US-WTM-001: Template Section Coverage

As a Group PIC, I want to see which weekly template sections are ready, weak, missing, or conflicting, so that I can focus review on the parts that block group synthesis.

Acceptance criteria:

- Given member weekly pushes exist for a Topic Group and week, when I open the weekly lane, then I can see coverage for progress, next-week plan, reusable conclusion, key insights, findings/problem-solving, PIC thinking, and references.
- Given a required section is missing, when I inspect the report, then the missing section is clearly marked and can generate feedback.
- Given a section has weak evidence, when I inspect it, then the source and evidence quality are visible.
- Given multiple members mention the same direction, when their sections are shown, then the PIC can compare them without opening full raw reports.

### US-WTM-002: Direction-Level Weekly Merge

As a Group PIC, I want weekly report content grouped by sub-topic/direction, so that I can merge a coherent Topic Group synthesis instead of stitching together member documents.

Acceptance criteria:

- Given member pushes contain sub-topic/direction updates, when the Workbench processes them, then updates are grouped by Topic Group and direction.
- Given a direction has this-week progress and next-week target, when I accept it, then it can be included in the Topic Group weekly synthesis.
- Given a direction has duplicate or conflicting updates, when I review it, then the conflict or duplicate is visible before merge.
- Given I merge a direction section, then source members and report ids remain attached as provenance.

### US-WTM-003: Section-Specific Feedback

As a Group PIC, I want feedback to target a specific weekly template section, so that contributors know exactly what to fix or provide.

Acceptance criteria:

- Given a section is missing next-week target, when I request feedback, then the feedback composer references the next-week target section.
- Given a finding lacks analysis or solution, when I request feedback, then the composer asks for the missing analysis or solution.
- Given a reference lacks link or key point, when I request feedback, then the composer asks for a link and key-point summary.
- Given feedback is sent, then the feedback item preserves topic key, week, template section, source report, requested next step, and visibility.

### US-WTM-004: Reusable Conclusion Promotion

As a Group PIC, I want to promote repeated findings or validated problem-solving rows into reusable conclusions, so that useful learning survives beyond one week's report.

Acceptance criteria:

- Given a finding/problem-solving row is accepted, when I choose promote conclusion, then a reusable conclusion candidate is created with source evidence.
- Given the conclusion is positive or negative, when it is saved, then the direction and Topic Group are preserved.
- Given the conclusion needs more evidence, when I request evidence, then it remains out of group synthesis until resolved.
- Given a conclusion is accepted, then it can appear in the Topic Group weekly synthesis and future artifact library.

### US-WTM-005: Layered Weekly Synthesis Roll-Up

As a higher-level PIC, I want child Topic Group weekly syntheses to roll up in the same template shape, so that L2 and L1 merge does not become manual rewriting again.

Acceptance criteria:

- Given L3 Topic Groups have accepted weekly syntheses, when an L2 PIC opens the weekly lane, then each child synthesis appears by template section with source Topic Group provenance.
- Given L2 synthesis is accepted, when L1 PIC reviews it, then the L2 output keeps the same template-section structure.
- Given a child Topic Group has missing sections, when the parent PIC reviews roll-up, then the missing sections remain visible as gaps.
- Given a parent PIC accepts a rolled-up section, then the output references child Topic Group keys and contributing source reports.

## Product Design Implications

- The weekly lane should evolve from a pure item queue into a template-aware review table or matrix.
- The center review panel should include a template-section view, not only summary/evidence/redaction/history tabs.
- Decision chips should support section-level outcomes: accept section, request section evidence, request next-week target, promote reusable conclusion, convert finding to action.
- Topic Group settings should eventually include the active weekly template or inherited template from parent group.
- `TopicGroupWeeklySynthesis` should be considered as a V0/P1 output object for upward merge.

