# PRD Inbox

Raw or ambiguous requirements waiting for consolidation.

## Pending Items

### 2026-05-15 - Metric Strip Concept Taxonomy

Source:

User review of Project page header metrics.

Raw input:

Day, Week, and Inbox should not be visually placed beside data concepts such as Gaps and Ideas as if they were equivalent objects. This may indicate hallucinated product design or hidden data-format assumptions.

Initial interpretation:

The current global metrics strip mixes time windows, feature surfaces, artifact/data types, and workflow queues into one badge row. This breaks the product taxonomy and can mislead users about what data exists.

Target PRD file:

`prd/requirements.md`

Open questions:

- Should page headers show only page-local context and actions, with cross-app counts moved to Today?
- Should Project headers show only Project-scoped objects: Leads, Knowledge, Threads, Reports, Agent Runs, Access?
- Should Ideas and Gaps be represented as Thread types, or promoted to top-level artifact workspaces?
- Should Today/Week be navigation/time lenses only, never peer metrics beside object counts?

Next action:

Consolidated into `prd/requirements.md` on 2026-05-15. Keep here only as the raw review note that triggered the IA correction.

## Intake Template

```md
### YYYY-MM-DD - Short Title

Source:

Raw input:

Initial interpretation:

Target PRD file:

Open questions:

Next action:
```
