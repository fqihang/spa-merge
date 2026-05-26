# Topic Report Template System Design

Date: 2026-05-26

## Context

SPA and Merge Portal are moving from a single weekly-template model toward Topic-owned reporting. The old model assumes the material being merged and the final PIC output share one structure. That does not match real Topic work: member inputs are usually simpler, field-light, and shaped by individual responsibility, while the PIC's output represents the whole Topic and includes synthesis sections that no single member owns.

The design below defines a V0 Topic template family that keeps merge flexible without turning template configuration into a heavy mapping product.

## Product Decision

Each Topic manages a report template family:

- `PIC Output Template`: the final report structure representing the whole Topic.
- `Member Role Template`: role/workstream-specific input structures for members or child Topics.
- `PIC Merge Prompt`: a simple editable instruction that tells AI how to merge member inputs into the PIC output template.

The system does not expose a visible field-mapping table in V0. AI performs the merge using the templates plus the PIC merge prompt. When merge quality is poor, the PIC edits the prompt/skill instruction.

## User Model

PICs think in terms of output ownership:

- "What does this Topic need to report upward or publish?"
- "What do I need each role/member to provide?"
- "How should AI combine their inputs into my Topic output?"

Members think in terms of contribution:

- "What template do I need to fill this week?"
- "Which fields match my workstream?"
- "If the template is wrong, who changes it?"

V0 keeps template authority with the PIC. Members use the Portal-managed canonical structure in SPA; they do not fork structural templates locally.

## Objects

### PIC Output Template

The `PIC Output Template` defines the final Topic-level report. It may include sections such as:

- Overall judgement.
- Key progress.
- Metrics and evidence.
- Cross-member conflicts or inconsistencies.
- Risks and blockers.
- Decisions needed.
- Next actions.
- PIC thinking by direction or owner.

This template is the target structure for AI merge.

### Member Role Template

`Member Role Template` defines input reports by role/workstream. Examples:

- `data`: metrics, anomalies, analysis notes, data risks.
- `backend`: delivery progress, incidents, tech debt, next-week plan.
- `ops`: rollout status, user impact, operational risks.
- `risk`: risk evidence, policy uncertainty, mitigation options.
- `subtopic`: child Topic synthesis and upward merge highlights.

The selected granularity is role/workstream first. Member-level structural override is out of scope for V0 because it increases setup cost and makes merge harder to reason about.

### PIC Merge Prompt

The `PIC Merge Prompt` is a simple textarea in V0. It describes how AI should transform multiple member reports into the PIC output template.

The prompt may include guidance such as:

- Which member sections are evidence only.
- Which sections should be summarized into final report sections.
- How to handle missing or conflicting member inputs.
- How to preserve contributor provenance.
- Which tone and output depth the PIC expects.

Versioned prompt presets, test fixtures, before/after diff preview, and prompt evaluation suites are deferred.

## UI Placement

Topic Settings should have a report-template area organized around the PIC's job:

1. `PIC Output Template`
2. `PIC Merge Prompt`
3. `Member Role Templates`
4. Contributor role/workstream assignment

The merge prompt appears beside the PIC Output Template because the PIC reads it as "how this output is synthesized." An Advanced disclosure can show the underlying `AI Merge Skill / Prompt` identity so the model remains compatible with Brain AI assembly.

Contributor rows should eventually show which role/workstream template applies to that contributor. The default contributor setup should stay lightweight: role/workstream selection, route key, and report template binding should not require the user to understand internal prompt contracts.

## SPA Boundary

SPA member report drafting uses the canonical Member Role Template resolved from Merge Portal through Topic/route-key setup.

SPA may later support personal notes, writing preferences, saved snippets, or local draft conveniences. SPA must not let the member alter the structural template locally in V0. If the member thinks the structure is wrong, the member should ask the PIC to update the canonical Topic template.

This keeps the merge contract stable and avoids hidden local drift.

## Merge Behavior

The AI merge input includes:

- PIC Output Template.
- PIC Merge Prompt.
- Member Role Templates.
- Member report submissions.
- Contributor role/workstream metadata.
- Source/provenance metadata.

The AI output is a draft report following the PIC Output Template. It should preserve enough provenance for the PIC to inspect where claims came from.

The product should not describe this as "mapping table configuration" in V0. Internally the prompt may express mapping logic, but the PIC-facing control is prompt instruction.

## Error Handling

Template and merge failures should be legible:

- Missing PIC Output Template: block merge and ask PIC to create/import one.
- Missing role template for a contributor: warn before merge and mark that contributor's report as unmapped input.
- Member report submitted with an outdated template: accept as evidence but warn that sections may merge less reliably.
- Merge prompt empty: allow default behavior, but show that default AI merge rules are being used.
- AI merge result does not fit PIC Output Template: keep the draft, flag structure mismatch, and let PIC revise prompt/template before rerun.

## V0 Scope

In scope:

- Topic-owned template family concept.
- PIC Output Template.
- Role/workstream-based Member Role Templates.
- Contributor-to-role/workstream template binding.
- Simple PIC Merge Prompt textarea.
- SPA uses Portal canonical member template structure.
- AI auto-merge using templates plus prompt.

Out of scope:

- Visible field-mapping tables.
- Member-local structural template forks.
- Per-member structural templates as the primary model.
- Prompt version history.
- Test fixtures, before/after prompt diff, and evaluation suite.
- Multi-template marketplace or global reusable template library.

## Testing

Acceptance tests should cover:

- A Topic can define one PIC Output Template and multiple Member Role Templates.
- A contributor can be assigned a role/workstream template.
- SPA member report drafting receives the Portal-managed role template.
- AI merge can produce a PIC output report from two different member role templates.
- Editing the PIC Merge Prompt changes the next merge attempt.
- A member cannot silently fork the structural template in SPA.
- Missing or outdated templates produce warnings instead of silent bad merges.

## Open Implementation Notes

The existing SPA weekly report template model is global and selected in the local Topic Reports UI. Implementation should move carefully: preserve existing weekly report behavior while introducing Topic-owned template family concepts in Merge Portal first, then connect SPA through route-key/Topic pairing once the Portal contract exists.

This design aligns with the Brain AI direction: the merge prompt can later be represented as a Topic-specific AI Merge Skill or prompt pack, while the V0 UI remains simple for PICs.
