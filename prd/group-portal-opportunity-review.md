# Opportunity Tree Review: PIC-First Merge And Feedback Portal

Created: 2026-05-16
Status: draft review

## Desired Outcome

Outcome statement:

- Help the group PIC turn approved personal outputs into useful group artifacts, actionable feedback, and coordinated next steps with less review effort and clearer provenance.

Candidate success metrics:

- PIC can process a merge proposal in under 2 minutes for straightforward cases.
- At least 70% of non-accepted merge proposals receive structured feedback instead of disappearing or moving to ad hoc chat.
- At least 50% of accepted merge proposals become a group artifact, action proposal, or contract within the same review session.
- Contributors can understand the requested next step from feedback without needing a separate explanation.
- No raw personal artifact becomes group-visible without approval, redaction, or an explicit inspected rule.

Current plan reviewed:

- PIC-first V0 with `MergeProposal`, `MergeFeedback`, `GroupArtifact`, `GroupContract`, and `ActionProposal`.
- 2026-05-16 update: primary merge inputs are member weekly report pushes plus default-shared badcase/idea items that require PIC management.
- 2026-05-16 weekly template update: member weekly pushes must be merged by template section and sub-topic/direction, not only reviewed as whole documents.
- 2026-05-16 signal-feedback update: feedback should be generated as comments on the source signal and pulled back into the member's SPA, where it attaches under the original local signal and drives LLM compile or close/archive.
- Primary pages: Home, Merge Inbox, Feedback, Artifacts, Reports, Contracts, Actions, Members, Settings.
- First proposed slice: simulated approved merge proposals -> PIC decision -> artifacts or feedback -> Home -> action/contract.

## Visual Tree

```mermaid
flowchart TD
  Outcome["PIC turns approved personal outputs into group action with low review cost and high trust"]
  O0["O0: PIC needs visibility into weekly report push status"]
  O1["O1: PIC needs fast confidence to merge or reject shared signals"]
  O2["O2: PIC needs feedback to be easy and actionable"]
  O3["O3: Contributors need clear next steps without exposing raw notes"]
  O4["O4: Merged signals need to become coordinated action"]
  O5["O5: The group needs provenance and privacy trust"]
  O6["O6: PIC needs template-section coverage for weekly synthesis"]
  O7["O7: Feedback needs to stay signal-native and bounded"]

  Outcome --> O1
  Outcome --> O0
  Outcome --> O2
  Outcome --> O3
  Outcome --> O4
  Outcome --> O5
  Outcome --> O6
  Outcome --> O7

  O0 --> S01["Weekly report push tracker by member/week/project"]
  O0 --> S02["Missing/late push follow-up"]
  O0 --> S03["Report summary review lane in Merge Workbench"]

  O1 --> S11["Merge Workbench with source summary, redaction, confidence, provenance"]
  O1 --> S12["One-click merge outcomes with required rationale only for risky cases"]
  O1 --> S13["Triage states: merge, needs evidence, needs rewrite, not useful"]

  O2 --> S21["Structured feedback composer inside merge review"]
  O2 --> S22["Feedback templates for evidence, clarification, rewrite, redaction"]
  O2 --> S23["Feedback queue for unresolved requests"]

  O3 --> S31["Contributor response status and requested next step"]
  O3 --> S32["Sync-back feedback item to contributor local SPA"]
  O3 --> S33["Private vs group-visible feedback routing"]

  O4 --> S41["Convert accepted artifact to action proposal"]
  O4 --> S42["Assign contract from feedback/action"]
  O4 --> S43["Home attention summary for pending merge, feedback, action"]

  O5 --> S51["Provenance panel on every merge decision"]
  O5 --> S52["Redaction preview before group visibility"]
  O5 --> S53["Audit trail for merge, feedback, and visibility decisions"]

  O6 --> S61["Weekly template coverage matrix by topic/week"]
  O6 --> S62["Section states: ready, weak, missing, conflict, accepted"]
  O6 --> S63["Section-specific feedback for metric, plan, analysis, solution, reference"]
  O6 --> S64["TopicGroupWeeklySynthesis roll-up from L3 to L2 to L1"]

  O7 --> S71["Signal comments become feedback events"]
  O7 --> S72["SPA pulls feedback by route and cursor"]
  O7 --> S73["Feedback attaches under local source signal"]
  O7 --> S74["LLM compile creates new idea or closes/archive thread"]
```

## Review Findings

### Finding 1: The PIC-first direction is the right center of gravity

Assessment:

- Strong. It gives V0 a clear buyer/user job: the PIC owns merge quality and group action.
- The plan is stronger after adding `MergeFeedback`; feedback is not a secondary comment system but the core mechanism that keeps contributors improving and keeps group knowledge clean.

Implication:

- Prioritize PIC throughput and decision quality over broad member workspace depth.
- MVP should optimize the review detail screen more than the global page inventory.

### Finding 2: The plan still has too many first-class pages for the first experiment

Assessment:

- `Reports`, `Contracts`, `Members`, and `Settings` are legitimate product areas, but they are not all needed to validate the first opportunity.
- `Feedback` as a separate page is useful for tracking unresolved requests, but the first feedback creation moment should happen inside `Merge Inbox`, not after navigation.

Recommendation:

- Treat the first V0 experience as a `Merge Workbench` composed of queue, proposal detail, provenance, feedback composer, and merge outcomes.
- Keep `Feedback` as a P0 tracking view only if unresolved feedback status is central to the test; otherwise make it a secondary tab/filter inside the workbench for the first prototype.

### Finding 3: The highest-risk assumption is not "can we create artifacts"; it is "will PICs give structured feedback"

Assessment:

- Merge accept is easy to understand.
- The risky behavior is whether PICs will actually use structured feedback templates instead of defaulting to chat or ignoring weak proposals.

Recommendation:

- First experiment should measure feedback usage rate, time-to-feedback, and contributor comprehension.
- Do not over-invest in Reports until the merge/feedback loop proves useful.

### Finding 4: Feedback should not be designed as a standalone message product

Assessment:

- Strong correction. Feedback is more natural when it is a comment on the signal that needs improvement.
- A separate Feedback page is still useful as a tracking lens, but if it becomes the main creation surface, the product drifts toward chat/task inbox behavior.

Recommendation:

- Treat `SignalComment` as the primary interaction and `FeedbackEvent` as the sync/delivery contract.
- After feedback is pulled into SPA, require a compile or close/archive step before another portal push.

### Finding 5: The central spine should start with `MergeProposal`, not `GroupArtifact`

Assessment:

- `GroupArtifact` is an output.
- `ActionProposal` and `GroupContract` are downstream outputs.
- `MergeFeedback` is a decision branch.
- `MergeProposal` is the work item that creates the PIC job.

Recommendation:

- Use `MergeProposal` as the central queue object for V0 work management.
- Every other object should be created as an outcome of a merge proposal review: accepted artifact, feedback request, action proposal, or contract.

## Opportunity Branches

### O0: PIC needs visibility into weekly report push status

Description:

- Weekly reports are the first explicit merge input. The PIC needs to know who has pushed, who has not, who is late, and which report summaries need review or feedback.

Evidence:

- User clarified that "周报（组员push上来的）" is the first merge input.
- PIC needs to see which members have pushed and which have not.

Potential solutions:

- Weekly report push tracker by member, project/scope, and week.
- Status labels: `not_pushed`, `pushed`, `needs_feedback`, `accepted`, `late`.
- Report review lane inside Merge Workbench with summary, evidence quality, feedback, and group digest/action outcomes.

Riskiest assumption:

- Weekly push status is valuable enough to make Reports a first-class V0 input, not only a later reporting page.

Test:

- Simulate one reporting week with 5 members and mixed push states; ask PIC to identify missing reports, weak reports, and report-derived action candidates in under 5 minutes.

### O0A: PIC needs template-section coverage for weekly synthesis

Description:

- The weekly template requires progress/metrics, this-week progress, next-week plan, reusable conclusions, key insights/thinking, findings/problem-solving, PIC thinking, and references. The PIC needs to know which sections are ready, weak, missing, or conflicting before merging upward.

Evidence:

- The user's weekly template explicitly defines these sections and repeats sub-topic/direction updates.
- Topic Group merge requires L3/L2/L1 roll-up; without a consistent section contract, each parent PIC must rewrite child reports manually.

Potential solutions:

- Weekly template coverage matrix by Topic Group, member, and section.
- Section states: ready, weak evidence, missing, conflict, accepted.
- Section-specific feedback composer tied to missing metrics, next-week plan, analysis/solution, references, or PIC thinking.
- `TopicGroupWeeklySynthesis` output that preserves section-level provenance.

Riskiest assumption:

- PICs prefer reviewing section coverage and direction-level synthesis over opening full weekly report documents.

Test:

- Simulate 5 member weekly pushes using the template, ask PIC to produce a Topic Group weekly synthesis, and compare member-document review versus section-coverage review on time, confidence, and missing-section detection.

### O1: PIC needs fast confidence to merge or reject

Description:

- The PIC must judge whether a weekly report push, badcase, or idea is valuable, safe, and group-relevant without reading raw personal notes or reconstructing context.

Evidence:

- Current product direction makes PIC responsible for merge.
- User clarified that badcase and idea items are share-default but PIC-managed.
- Privacy boundary requires source summaries and redaction rather than raw notebook browsing.
- Merge proposals need provenance, confidence, project context, and redaction status.

Potential solutions:

- Merge Workbench with proposal summary, contributor/project, source type, confidence, provenance, redaction preview, and recommended decision.
- Decision chips: accept, reject, request evidence, request clarification, suggest rewrite, suggest redaction, convert to action.
- Risk flags for missing evidence, low confidence, private-source redaction, duplicate topic, or unclear project.

Riskiest assumption:

- PIC can make a good decision from summarized/provenance-backed material without opening raw personal context.

Test:

- Give the PIC 10 simulated proposals and measure decision time, confidence, and how often they ask to see more source context.

### O2: PIC needs feedback to be easy and actionable

Description:

- If feedback is slower than chat, the PIC will not use it. If feedback is vague, contributors will not improve merge quality.

Evidence:

- User explicitly identified "PIC 如何方便的 feedback" as a core expansion axis.
- The plan now models `MergeFeedback` as first-class.

Potential solutions:

- Feedback composer embedded inside Merge Inbox.
- Feedback templates: request evidence, request clarification, suggest rewrite, suggest redaction, explain rejection, convert to action, assign contract.
- Feedback preview that shows what contributor will receive.

Riskiest assumption:

- Structured templates can feel faster than free-form chat while still specific enough to be useful.

Test:

- Run a prototype session where PIC gives feedback on 10 weak proposals; compare free-form chat vs structured composer on time, quality, and contributor comprehension.

### O3: Contributors need clear next steps without exposing raw notes

Description:

- Contributors need to know what to fix or provide next, but the system must not force raw private material into group visibility.

Evidence:

- Product boundary says raw personal Leads, notes, and transcripts stay local by default.
- Members are intentionally thin in MVP: contribute approved material, receive feedback, respond/follow through.

Potential solutions:

- Feedback item with requested next step, due date, visibility, and source summary.
- Sync-back to contributor local SPA when allowed.
- Contributor response states: unread, acknowledged, answered, resolved.

Riskiest assumption:

- Contributors will respond through the portal or local SPA rather than falling back to side chat.

Test:

- Send structured feedback to 3 contributors in a simulated workflow and measure whether they can produce the requested clarification/evidence without follow-up explanation.

### O4: Merged signals need to become coordinated action

Description:

- Group value is not only storing merged knowledge; the PIC needs to turn signals into action proposals or commitments.

Evidence:

- Desired direction is PIC synthesis into action proposals with owner, rationale, evidence, and unresolved questions.
- Contracts are source-backed commitments assigned to members.

Potential solutions:

- Convert accepted artifact to action proposal with evidence links.
- Convert feedback/request into contract when it needs owner and due date.
- Home attention summary for pending action, blocked contracts, and unresolved feedback.

Riskiest assumption:

- PIC sees enough value in converting artifacts into actions during the same review session.

Test:

- In the first slice, require each accepted artifact to be classified as "reference only", "action candidate", or "contract candidate"; measure how often candidates are created.

### O5: The group needs provenance and privacy trust

Description:

- Members and PIC need confidence that group-visible material is sourced, credited, redacted, and approved.

Evidence:

- Product principles require provenance, contribution credit, redaction, and explicit approval.
- V0 excludes raw personal browsing and automatic upload.

Potential solutions:

- Provenance panel on every merge proposal, artifact, feedback item, action proposal, and contract.
- Redaction preview before accept.
- Audit trail for merge decision, feedback routing, and visibility.

Riskiest assumption:

- Lightweight provenance is enough for trust; users do not need full raw source access.

Test:

- Ask PIC and contributors to rate trust after viewing artifact provenance only vs raw-source access.

## Prioritization

Current focus:

- Priority opportunity: O0A PIC needs template-section coverage for weekly synthesis, paired with O2 feedback that is easy and actionable.
- Why: the weekly template shows that merge is section-level synthesis, not document intake. Feedback still matters, but it should now attach to specific template gaps.

Opportunity ranking:

| Rank | Opportunity | Impact | Confidence | Effort | Note |
| --- | --- | --- | --- | --- | --- |
| 1 | O0A Template-section coverage | High | High | Medium | Required to turn weekly pushes into synthesis |
| 2 | O2 Feedback is easy/actionable | High | Medium | Medium | Must attach to section-specific gaps |
| 3 | O1 PIC can merge/reject confidently | High | High | Medium | Required for every workflow |
| 4 | O5 Provenance/privacy trust | High | Medium | Medium | Gating condition for group visibility |
| 5 | O4 Signals become action | High | Medium | Medium | Proves group outcome after merge |
| 6 | O3 Contributor response loop | Medium | Low | Medium | Important, but can be simulated after PIC loop |

## Recommended Scope Adjustment

2026-05-16 decision:

- Accepted. The first prototype should use `Merge Workbench` as the main surface for PIC merge/feedback validation.

For the first prototype, collapse the experience into three surfaces:

1. `Merge Workbench`: weekly report push lane, badcase/idea lane, proposal detail, provenance, redaction preview, decision chips, feedback composer.
2. `Feedback Queue`: unresolved feedback and contributor response status.
3. `Action Board`: accepted artifacts that became action proposals or contracts.

Keep these as deferred or lightweight:

- `Reports`: source feed into Merge Workbench, not a full page at first.
- `Members`: role and routing metadata only.
- `Settings`: fixture-level privacy defaults and source-type toggles only.
- `Group Home`: can be a thin summary after the workbench exists.

## Experiments Backlog

| Experiment | Assumption | Test method | Success criteria | Status |
| --- | --- | --- | --- | --- |
| Weekly template coverage simulation | PIC can identify section gaps faster than reading full reports | 5 member pushes mapped to template sections | PIC identifies missing/weak/conflicting sections in under 10 minutes | Planned |
| Weekly push status simulation | PIC can quickly see who pushed and what needs review | 5-member reporting week with mixed push states | PIC identifies missing/late pushes and weak reports in under 5 minutes | Planned |
| PIC merge review simulation | PIC can decide from summary/provenance | 10 simulated items across weekly reports, badcases, and ideas | Median decision under 2 minutes; PIC confidence >= 4/5 | Planned |
| Structured feedback usability | Templates are faster and useful | Compare template composer vs free-form chat | Feedback under 90 seconds; contributor understands next step >= 80% | Planned |
| Redaction/provenance trust | Lightweight provenance is enough | Show redacted artifact with provenance | Trust rating >= 4/5 without raw source | Planned |
| Action conversion | Accepted artifacts can produce action | Ask PIC to classify accepted artifacts | >= 50% become action/contract candidates or explicit reference-only | Planned |

## Next Decision Questions

- Which feedback actions are mandatory in the first prototype: request evidence, request clarification, suggest rewrite, suggest redaction, reject with reason, accept with rationale?
- Should contributor feedback response be simulated first, or must local SPA sync-back exist in MVP?
- What minimum provenance fields are enough: source type, contributor, project, summary, confidence, redaction state, source ids?
