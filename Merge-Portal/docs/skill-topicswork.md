# /topicswork Skill Blueprint

Date: 2026-05-24
Status: V0 skill creation blueprint

## Goal

Guide an agent builder to create a Topic collaboration skill for SPA and Merge Portal.

## Recommended Name

- User-facing invocation name: `/topicswork`
- Package or folder id: `topicswork`

Use the package id when the target runtime does not allow `/` in skill package names.

## Use It When

- The user wants to work on a configured Topic.
- The user wants to prepare a report or signal from SPA evidence.
- The user wants to inspect a Merge Portal route key.
- The user wants to push reviewed work to Merge Portal.
- The user wants to pull feedback back to SPA.

## Implementation Surfaces

- SPA MCP tools: `query_leads`, `query_threads`, `process_lead`, `create_weekly_draft`.
- SPA HTTP APIs: `POST /integrations/merge-portal/pair/preview`, `POST /integrations/merge-portal/pair/accept`.
- Merge Portal APIs: `POST /api/pair/preview`, `POST /api/merge-requests`, `GET /api/feedbacks`.

## Skill Instructions

- Load only approved local SPA evidence before drafting.
- Treat Product line, Domain, Topic, contributor, and route key as configured objects.
- Never invent ownership or route keys from free text.
- Preview the route before any push and show the target Product line, Domain, Topic, and contributor.
- Require explicit human approval before pushing, merging upward, changing Topic setup, or sharing private SPA context.
- Return source ids, route key, author email, Topic key, portal request id, feedback cursor, validation result, and recommended next step.

## Update Boundary

Update this doc when Topic APIs, route-key behavior, report/signal contracts, feedback pullback, or approval gates change.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/skill-topicswork.html`
- `public/docs/en/skill-topicswork.html`
- `public/docs/id/skill-topicswork.html`
- `public/docs/skill-topicswork.html` as the English compatibility path.

The HTML should help an agent builder quickly understand how to create the `/topicswork` skill.

Required visual structure:

- Hero with recommended skill name and package/folder id.
- Code block for the creation instruction.
- Three cards: Use when, Implement with, Approval gate.
- API/tool chips for the implementation surfaces.

Generation rules:

- Keep this as a skill creation blueprint, not a runtime prompt transcript.
- Generate Chinese, English, and Bahasa Indonesia variants in the same update. The active Docs UI selects the matching variant from the site language option.
- Make approval boundaries visually prominent.
- Preserve route key, Topic, Product line, Domain, contributor, and source provenance requirements.
