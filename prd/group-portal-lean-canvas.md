# Lean Canvas: PIC-First Cloud Group Portal V0

Created: 2026-05-16
Status: draft strategy check
Mode: content
Overall confidence: Medium-low

## Purpose

This canvas stress-tests the simplified Cloud Group Portal V0 thesis:

```txt
PIC-first two-lane Merge Workbench:
  1. Member weekly report pushes
  2. Default-shared badcase / idea signals
```

The goal is to check whether this is a coherent MVP thesis, not to finalize pricing or GTM.

## 1. Problem

Top problems:

1. PIC cannot easily see weekly report completion and quality.
   - Members may push reports late, not at all, or with weak evidence.
   - PIC needs a fast view of who pushed, who missed, and which reports need feedback.
2. Useful badcases and ideas stay scattered in personal memory or IM.
   - Signals that should become group learning or action are buried in chat, reports, or personal notes.
   - PIC lacks a clean merge lane to manage them.
3. Feedback and follow-up are too informal.
   - PIC feedback often becomes ad hoc chat.
   - Contributors may not know whether to add evidence, rewrite, redact, clarify, or take action.

Existing alternatives:

- Office IM threads and mentions.
- Manual weekly report docs or spreadsheets.
- Meetings where PIC asks members to explain updates.
- Shared docs or knowledge bases that require manual curation.
- No merge process; useful signals remain local or get lost.

Confidence: Medium

Rationale: Problems are grounded in the current product discussion and existing SPA direction, but not yet validated with real PIC usage data.

## 2. Customer Segments

Primary customer segment:

- PICs or team leads in small high-frequency work groups, especially product, engineering, research, operations, or founder-led teams.

Users:

- Group PIC: reviews member weekly pushes, manages badcases/ideas, gives feedback, and turns signals into action.
- Group Member: pushes weekly reports and shares badcases/ideas by default into the group lane.
- Group Admin: configures roles, privacy, and source boundaries. In early V0 this may be the same person as the PIC.

Early adopters:

- PICs managing 3-10 members who already feel weekly-report recall and signal-loss pain.
- Teams already using SPA or local-first personal capture, because they can supply structured personal outputs.
- PICs who already collect badcases/ideas manually and need a faster feedback loop.

Confidence: Medium

Rationale: The PIC persona is clear from product direction; early adopter reach and willingness to adopt still need validation.

## 3. Unique Value Proposition

One-sentence UVP:

- A PIC-first Merge Workbench that turns member weekly report pushes and default-shared badcase/idea signals into structured feedback, group artifacts, actions, and contracts without exposing raw personal notes.

High-level concept:

- Pull request review for group work signals.

Confidence: Medium

Rationale: The UVP is specific and maps to the simplified scope, but the "pull request" analogy needs testing with non-engineering PICs.

## 4. Solution

Top solution hypotheses mapped to the top problems:

1. Weekly Report Push Lane
   - Shows member/week/project push status: `not_pushed`, `pushed`, `needs_feedback`, `accepted`, `late`.
   - Lets PIC review summary quality and evidence gaps.
2. Default-Shared Signal Lane
   - Accepts badcase and idea submissions into PIC management by default.
   - Shows summary, contributor, project, source, confidence, redaction state, and why it matters.
3. Embedded PIC Feedback And Outcomes
   - Decision chips: accept, reject, request evidence, request clarification, suggest rewrite/redaction, convert to action, assign contract.
   - Feedback composer creates structured `MergeFeedback` at the moment of review.

Confidence: Medium

Rationale: Solution is tightly mapped to the two-lane scope, but usability and feedback adoption are still the riskiest assumptions.

## 5. Channels

Early channels:

- Existing SPA user workflow: local weekly reports and personal captures become the supply side.
- Direct founder/user development with PICs in small work groups.
- Internal demos around weekly report pain and badcase/idea reuse.
- Product-led content: "weekly report push status", "PIC merge workbench", "badcase to action".

Compounding channels:

- SPA templates and examples for weekly report push workflows.
- Team playbooks for PIC merge/feedback rituals.
- Integrations or instructions for agent tools to generate merge-ready weekly summaries and badcases.

Traction-demonstrating channels:

- Manual onboarding of 3-5 pilot groups.
- Weekly prototype review sessions with PICs.
- Conversion from local SPA individual users to group portal pilots.

Confidence: Low

Rationale: Channels are plausible, but no acquisition or pilot data exists yet.

## 6. Revenue Streams

Initial revenue thesis:

- B2B team subscription layered on top of SPA personal assistant usage.
- Possible pricing models:
  - Per active member: USD 8-15 per member per month.
  - Per group workspace: USD 49-99 per group per month for small teams.
  - Bundled SPA Pro + Group Portal plan for teams using local SPA as the personal capture source.

Inspectable math:

- Example 5-member group at USD 12/member/month = USD 60 MRR.
- Example 8-member group at USD 12/member/month = USD 96 MRR.
- If average group retention is 12 months, rough group LTV is USD 720-1,152 before support and infrastructure cost.

Confidence: Low

Rationale: Revenue model is speculative; no willingness-to-pay or packaging validation exists.

## 7. Cost Structure

Main costs:

- Product and engineering cost for cloud portal, sync contracts, privacy gates, and workbench UI.
- AI cost for summarization, evidence checks, feedback drafting, and action proposal generation.
- Cloud infrastructure for group workspaces, artifacts, feedback, and audit trails.
- Support and onboarding for pilot PICs.
- Security/privacy review cost due to personal-to-group data boundary.

Cost drivers:

- Number of group workspaces.
- Number of weekly report pushes and default-shared signals.
- AI usage per review session.
- Depth of provenance/audit storage.
- Integration complexity with local SPA and external tools.

CAC thesis:

- Early CAC should be low if converted from engaged SPA users.
- CAC rises materially if selling standalone group portal without SPA personal capture supply.

Confidence: Low

Rationale: Cost structure is directionally clear, but volume, AI usage, and support load are unvalidated.

## 8. Key Metrics

Leading indicators:

1. Weekly push completion rate
   - Percent of members with `pushed` or `accepted` status by the expected deadline.
2. PIC review time per item
   - Median time to review a weekly report push, badcase, or idea.
3. Structured feedback usage rate
   - Percent of non-accepted items that receive `MergeFeedback` instead of disappearing or moving to ad hoc chat.
4. Merge-to-output conversion rate
   - Percent of reviewed items that become `GroupArtifact`, group digest item, `ActionProposal`, or `GroupContract`.
5. Contributor response completion rate
   - Percent of feedback items acknowledged or resolved by contributors.

Confidence: Medium

Rationale: Metrics map directly to the simplified MVP loop, but thresholds require pilot data.

## 9. Unfair Advantage

Potential advantages:

- Local-first SPA can create the personal artifact supply before group merge happens.
- Personal-to-group boundary is explicit: provenance, redaction, approval, and PIC-managed merge.
- PIC workflow is not generic chat or generic knowledge base; it is a review/feedback/action system for weekly pushes and badcase/idea signals.
- The system can learn from personal capture, weekly reports, and group feedback loops together.

Open moat question:

- Competitors could copy a cloud-only workbench. The harder-to-copy advantage depends on SPA's local personal assistant pipeline and trusted approval boundary becoming real and useful.

Confidence: Medium-low

Rationale: The advantage is plausible only if local SPA adoption and personal-to-group provenance become strong.

## Evidence & Confidence

Validated:

- User direction in 2026-05-16 planning: V0 should be PIC-first.
- User direction in 2026-05-16 planning: V0 should have two merge lanes: member weekly report pushes and default-shared badcase/idea signals.
- User direction in 2026-05-16 planning: PIC should easily see who has pushed weekly reports and who has not.

Assumed:

- PICs will prefer structured feedback over IM for weak submissions.
- Members will push weekly reports or badcase/idea signals into the group lane.
- Weekly report push status is a high-frequency enough pain to anchor the first portal loop.
- Teams will pay for a group layer if the personal SPA layer already works.

Open questions:

- Which weekly report object is pushed: full report, summary, highlights, or reviewed digest?
- Are badcases and ideas submitted directly to cloud, or first reviewed locally by each member's SPA?
- Which feedback actions are mandatory for V0?
- Does PIC need one combined Workbench queue, or separate tabs for weekly reports and badcase/idea signals?
- What is the minimum provenance needed for PIC trust?
- What pricing or packaging would make sense if the portal is an extension of SPA?

Governance:

- Owner: Product strategy / SPA planning.
- Next review: after a clickable or simulated Merge Workbench prototype is tested with weekly report pushes and badcase/idea signals.
- Suggested paired skills: `measure-experiment-design` for pilot tests, `deliver-user-stories` for sprint slicing, `develop-solution-brief` for architecture handoff.
