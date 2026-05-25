# Metrics Admin Workbench Design

Date: 2026-05-25
Status: approved design, awaiting user review
Primary user: Metric Set Admin

## Problem

Metrics Management already has the right product objects: Metric Set, Metric, read/write ACL, Access Key, Audit Log, and MCP/API tools. The UI still risks making users learn too many concepts at once. The next design pass should make Metric Set Admin work feel like operating a metrics console, not reading a product explanation.

## Approved Direction

Use an Admin Workflow Console as the default Metrics experience.

The default page should help a Metric Set Admin answer:

- Which Metric Set am I maintaining?
- What is the L1/L2/L3 structure?
- Which Metric definition am I editing?
- Can this Metric be saved safely?
- Who can read or write it?
- Where do Access Keys live when SPA, Codex, or another agent calls the MCP/API layer?

## Page Structure

The workbench uses three zones:

- Left: Metric Set selector and creation entry.
- Center: L1/L2/L3 hierarchy editor and selected Metric Meta editor.
- Right: Save Requirements for the selected Metric or hierarchy action.

The page should open into real work, not a documentation landing page. It can have compact tabs for adjacent workflows:

- Metric Sets
- Metric View
- Access Keys
- Audit Log

## Metric Set Editing

The normal admin UI should not expose `Business Direction` as a separate editable concept.

The visible hierarchy is only:

- L1
- L2
- L3

Imported legacy columns that contained business direction can be kept as import provenance or mapped during migration, but day-to-day editing should not ask admins to maintain an extra direction layer.

The hierarchy editor should behave like a tree-table:

- L1 nodes are collapsible top-level metric nodes.
- L2 nodes are children of L1.
- L3 nodes are future children of L2.
- Current metric values are not shown in this editor.
- Admins can add L1 metrics, add child metrics, reorder, reparent, save hierarchy, and delete with confirmation.

## Metric Meta Editor

Selecting a metric opens a Metric Meta editor. It edits only fields owned by the Metric object:

- Metric name
- Metric key
- Value type
- Associated Domains
- Read-only people
- Read-write people
- Natural-language definition
- SQL definition
- Save action
- Delete action

The Metric Meta editor must not contain:

- Editable L1/L2/L3 fields
- Business Direction fields
- Current value editing
- Access Key creation or management

The editor may show a read-only placement breadcrumb so the admin knows where the selected Metric sits in the current Metric Set.

## Save Requirements

The right-side panel near the editor should be named `Save Requirements`, not `Operational Health` or `Domain Status`.

It should list concrete requirements the admin must satisfy:

- Metric name is required.
- At least one configured Domain must be associated.
- At least one read-write email is required.
- L2 cannot exist without L1.
- L3 cannot exist without L2.
- Save/delete actions will be audited.

Associated Domains are normal Metric Meta data. They are selected from the shared Merge Portal Domain registry and cannot be free-typed.

## Permissions

Metric permissions are edited in Metric Meta:

- Read-only people can read but cannot update.
- Read-write people can read and update.
- Empty read-only list can represent public-readable behavior according to product policy.
- Read-write list must have at least one email.

The UI should present these as people lists, not abstract ACL infrastructure.

## Access Keys

Access Keys are a separate tab and workflow.

The Metric Meta editing UI must not include Access Key management. Users go to the Access Keys tab to:

- Create an email-bound key.
- Inspect fingerprint, created time, last-used time, scopes, and status.
- Revoke keys.

Access Keys prove identity for API/MCP access. They do not grant Metric read/write permission by themselves.

## MCP/API Authorization

SPA app, Codex agent, and other agent integrations should use one unified MCP/API authorization model:

1. Validate the Access Key.
2. Resolve the key to an email identity.
3. Check required scope.
4. Check whether that email is allowed by the Metric read-only or read-write people list.
5. For writes, create an Audit Log record.

No separate API/MCP preview drawer should appear in the Metric Set Admin workbench. Exact tool usage, examples, and skill-building instructions belong in Docs and skill blueprints.

## Adjacent Surfaces

Metric View:

- Separate page for current values.
- Filters readable Metrics by current identity.
- Allows value edits only for read-write people.

Audit Log:

- Separate page for update history.
- Shows who changed which Metric, when, source, and reason.
- Does not show before/after values by default.

Docs and skill blueprints:

- Explain MCP/API tools and access-key usage for SPA/Codex agent builders.
- Keep API examples out of the core Metric Meta editing workflow.

## Implementation Boundaries

This design should be implemented as a focused Metrics UI/IA change. It should not expand into a new integration console, a BI dashboard, or a broad organization-management redesign.

The existing permission-rule source remains canonical. UI validation, HTTP API, and MCP tools must continue to share the same policy behavior.

## Acceptance Criteria

- A Metric Set Admin can open Metrics and immediately see a workbench centered on Metric Set maintenance.
- The hierarchy UI only exposes L1/L2/L3.
- Metric Meta does not show editable hierarchy fields, current value editing, or Access Key management.
- Associated Domains are selected from configured Domains and are required before save.
- Read-write people are required before save.
- Access Keys are managed only in the Access Keys tab.
- API/MCP auth follows access-key identity plus metric people-list permission.
- Current values remain in Metric View.
- Audit Log remains a separate update-history surface.
