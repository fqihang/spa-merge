# Topic Desk Implementation Notes

Last updated: 2026-05-25

This note is the handoff map for the Topic Desk implementation. It records the product semantics, code ownership, and regression checks that future agents should read before changing Topic collaboration, feedback, report merge, or route-key behavior.

## Current Product Shape

Merge Portal Topic work is split into two modes:

- `My Work`: the current actor's own submitted reports and signals. Members default here.
- `Topic Review`: all proposals in the selected Topic scope. PICs and Product line super admins default here.

PIC is not a separate workflow species. A PIC can do everything a member can do for their own work, and also coordinates merge, decision, and feedback across the Topic. Members can review peers in the same Topic through lightweight feedback.

Submitted report/signal records in Portal are `proposal` contributions. They are already mergeable when they arrive from SPA or an external agent. `draft_local` is reserved for SPA or external tools before push, not for Portal-visible submissions.

## State And Feedback Semantics

Avoid rebuilding heavyweight review states. Current semantics are:

- `proposal`: source contribution is visible in Portal and can be merged, commented, or revised.
- Merge-up does not mutate the source contribution into an accepted/published state. It creates a usage/provenance link and a `merged_up_notice` feedback.
- `ack`, `interesting`, and `need_more_offline_discussion` are feedback kinds, not source states.
- `accepted`, `published`, `archived`, and `in_review` are intentionally not part of the contribution state model.

This keeps collaboration light. If content is wrong, the source owner revises it; if the PIC/member has a reaction, they add feedback.

## Editing Rules

Source owners can revise their own proposal:

- Text signals can use direct edit in Portal.
- Reports should use the agent-assisted revision affordance.
- Image, HTML, screenshot, or other harder-to-edit artifacts should be handled with comment/feedback instead of direct mutation.

PICs follow the same rule for their own content. PICs do not directly edit another contributor's source artifact; they comment, ack, mark interesting, ask for offline discussion, or merge usage into a draft.

## Code Map

Core files:

- `src/types.ts`: canonical Topic, contributor, Push, Feedback, revision, and usage-link shapes.
- `src/topic-workflow.ts`: actor resolution, revision authorization, feedback creation, and usage-link helpers.
- `src/api.ts`: route-key preview, merge-request creation, feedback pull, and stable API error codes.
- `src/portal-events.ts`: structured audit/diagnostic event contract.
- `src/App.tsx`: Topic Desk UI, mode switching, feedback actions, source-owner revision UI, Super Admin/Domain/Topic/Docs/Metrics surfaces.
- `src/i18n.ts`: trilingual user copy. Keep product terms such as Topic, Product line, Domain, route key, Metric Set, and ACL stable across languages.
- `src/styles.css`: Topic Desk, contributor setup, docs, metrics, and admin layout styling.

Support files:

- `src/App.test.tsx`: Topic Desk behavior tests.
- `src/topic-workflow.test.ts`: workflow helper tests.
- `src/api.test.ts`: route/API/diagnostic tests.
- `scripts/prototype-smoke.mjs`: static invariant smoke harness.
- `scripts/diagnostic-harness.mjs`: logging/audit/error-code regression harness.
- `docs/topic-groups.md`: canonical Topic/subtopic and route-key explanation.
- `prd/requirements.md`: consolidated product requirements and recent decisions.

## Route Key And Contributor Model

Topic contributors are not only people. A contributor can be:

- `pic`: one and only one PIC per Topic.
- `member`: a human contributor.
- `subtopic`: a child Topic projected into the parent Topic as a contributor.

All contributor roles receive route keys. Route keys are the stable integration identity used by SPA, external agents, and Merge Portal APIs. Subtopics are added or removed by changing the Topic parent-child relationship, not by manually editing a fake member row in the parent.

## Domain And Topic Hierarchy

The management hierarchy is:

```txt
Product line
  Domain
    Topic
      Subtopic
```

Clicking a Domain opens Domain detail, not Topic setup. Topic setup owns the Topic definition, explicit Domain field, parent Topic field, contributors, route-key previews, optional metrics, and optional report template.

Creating a Topic from a Domain opens an unsaved draft. Draft Topics must not appear in the Domain/Topic tree or other operational surfaces until explicit save.

## Regression Checklist

Run these before claiming Topic Desk work is complete:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx Merge-Portal/src/api.test.ts Merge-Portal/src/topic-workflow.test.ts
npm --prefix Merge-Portal run typecheck
npm --prefix Merge-Portal test
npm --prefix Merge-Portal run harness:diagnostics
npm --prefix Merge-Portal run build
```

Manual browser smoke:

- Open `/<product-line>?mock=email`.
- Confirm Topic Desk shows `My Work` and `Topic Review`.
- Confirm Product line super admin defaults to `Topic Review`.
- Confirm a member defaults to `My Work`.
- Confirm quick feedback does not change source contribution status.
- Confirm merge-up leaves the source as `proposal` and records usage/provenance.

## Common Pitfalls

- Do not translate the product term `Topic` into local language.
- Do not put the global Topic selector back into Docs, Metrics, Super Admin, or other non-Topic surfaces.
- Do not add a generic "activity/dynamic feed" surface for feedback. Feedback needs a new product design, not the removed old Dynamic page.
- Do not default new contributors to `New member` or generate active route keys before the member name/key is set.
- Do not allow more than one PIC in a Topic.
- Do not replace the parent Topic tree selector with a long flat select; Topic lists will grow.
- Do not treat report cadence as Topic configuration. It is an observed team habit, not a setup field.
