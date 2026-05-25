# Organization And Permission Model

Date: 2026-05-24
Status: V0 shared model guide

## Goal

Explain the shared identity and permission concepts used by SPA, Merge Portal, and Metrics Management.

## Target Readers

- Product line super admins.
- Module admins.
- PICs and contributors.
- Agent and API implementers.

## Shared Concepts

- Product line: top-level operating space, for example ShopeePay.
- Domain: Product line sub-area that groups Topics and Metrics.
- Topic: Merge Portal collaboration unit.
- PIC: person responsible for a Topic or module area.
- Contributor: person or child Topic contributing work into a Topic.
- Email principal: human identity used for role and permission checks.
- Access key: email-bound credential used by agents or APIs.
- ACL: read/write permission record for a Metric, Metric Set, Topic, or integration action.

## Policy

- Google/email identity is the primary human principal for Merge Portal.
- Metrics API access keys are bound to email and scoped to read/write actions.
- Write actions should be auditable with actor, reason, source, and affected ids.
- Super admins can create Product line-level structures and appoint admins.
- Module admins manage their own module objects but should not silently gain unrelated module permissions.
- Metric read permission comes from public-readable metrics or email membership in `read_acl` / `write_acl`.
- Metric write permission requires email membership in `write_acl`; access-key scope alone is not enough.
- Metric Set admin permission controls hierarchy and set-level maintenance.
- Domain assignment must use configured Product line Domains so Topic, Metric, and permission boundaries stay aligned.

## Boundaries

- SPA local memory remains private unless the user explicitly approves sharing.
- Merge Portal should not own metric definitions or metric values.
- Agents should not infer Product line, Domain, Topic, Metric, owner, or permission from free text alone.

## Update Boundary

Update this doc when Product line, Domain, admin/PIC, contributor, email principal, access-key, or ACL rules change.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/organization-permission-model.html`
- `public/docs/en/organization-permission-model.html`
- `public/docs/id/organization-permission-model.html`
- `public/docs/organization-permission-model.html` as the English compatibility path.

The HTML should make permission concepts feel like product infrastructure shared by SPA, Merge Portal, Metrics, APIs, and agents.

Required visual structure:

- Hero with one-sentence purpose.
- Matrix table for concepts, meaning, and primary owner.
- Callout that agents must use configured ids, email principals, and scopes instead of inferring permissions from free text.
- Optional chips for Product line, Domain, PIC, Contributor, Email principal, Access key, ACL.
- Permission flow showing identity -> scope -> object ACL/admin -> audit.

Generation rules:

- Keep permission language concrete and role-based.
- Generate Chinese, English, and Bahasa Indonesia variants in the same update. The active Docs UI selects the matching variant from the site language option.
- Make human identity and agent/API access part of the same governance model.
- Avoid implying a user can gain cross-module permission implicitly.
- Keep Metrics permission rules aligned with `prd/metrics-permission-rules.md`.
