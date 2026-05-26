# Metrics A2 Admin Workbench Design

Date: 2026-05-26
Status: approved design, ready for implementation planning
Primary users: Metric Set Admin, metric owner, API/MCP agent builder
Supersedes/refines: `docs/superpowers/specs/2026-05-25-metrics-admin-workbench-design.md`

## Problem

Metrics Management has the right objects: Metric Set, Metric, Domain, read-only ACL, read-write ACL, Access Key, Metric View, Audit Log, and API/MCP tools. The UI still needs a sharper product shape so users can understand:

- Metric Set is where hierarchy is managed.
- Metric Meta is where the metric definition and ACL are managed.
- Current values are managed in Metric View, not in the definition page.
- Access Keys prove caller identity for API/MCP; they do not grant metric permission by themselves.

The confirmed direction is `A2: Tree + Metric Meta Drawer`.

## Design Principles

- Make the hierarchy the primary work object.
- Keep long fields and permission editing in a focused drawer.
- Do not turn the hierarchy tree into a full spreadsheet.
- Keep Access Key management out of Metric Meta editing.
- Make API/MCP behavior identical to product UI permission behavior.
- Keep Audit Log useful for governance without exposing before/after values in normal UI.

## Product IA

Metrics Management should expose four first-level surfaces:

- `Metric Sets`: default admin workbench for hierarchy plus metric meta definition.
- `Metric View`: current value read/update surface.
- `Access Keys`: employee-owned key management.
- `Audit Log`: update action history for manual, API, MCP, and agent-skill changes.

## Metric Sets Workbench

The default workbench has three zones:

- Left: Metric Set selector, owner/admin context, and `New Metric Set`.
- Center: Metric Set hierarchy tree.
- Right: Metric Meta drawer for the selected metric.

### Left: Metric Set Selector

The selector shows product-line owned Metric Sets, their owner/admin, active/draft status, and metric count. Creating a Metric Set opens a dialog for:

- Metric Set name.
- Owner.
- Admin email list.

The new set should not be created as an anonymous empty card without these fields.

### Center: Metric Set Structure

The center tree manages only placement:

- L1
- L2
- L3

It should show enough operational context to scan the set:

- Metric hierarchy.
- Associated Domain summary.
- Permission summary such as `2 read / 1 write`.
- Status such as `Ready`, `Needs Domain`, `Needs SQL`, or `Invalid ACL`.

The center tree should support:

- Add L1.
- Add child.
- Expand/collapse.
- Reorder/reparent where practical.
- Save hierarchy.
- Select metric to open the Metric Meta drawer.
- Delete with confirmation and audit.

The center tree must not include:

- Current value column.
- Access Key management.
- Long natural-language definition editing.
- SQL editing.
- Business Direction as a normal editable hierarchy level.

Business Direction from imported data may remain migration/import provenance or rollup context, but the normal hierarchy is L1/L2/L3.

### Right: Metric Meta Drawer

The drawer edits Metric-owned fields only:

- Name.
- Key.
- Value type.
- Associated Domains selected from the configured Domain registry.
- Public-readable flag when applicable.
- Read-only people.
- Read-write people.
- Natural-language definition.
- SQL definition.
- Read-only placement breadcrumb.
- Updated timestamp.
- Save metric.
- Delete metric.

The drawer owns validation and should show concrete blockers near the Save action:

- Metric name is required.
- At least one Domain is required.
- At least one read-write person is required.
- L2 requires L1.
- L3 requires L2.
- Save/delete actions create Audit Log entries.

The drawer must not include:

- Editable L1/L2/L3 fields.
- Current value editing.
- Access Key creation or revocation.

## Access Keys Flow

Access Keys are an independent tab and workflow. The page follows a GitHub SSH-key style interaction:

- Page title: Access Keys.
- Primary action: New Access Key.
- List of authentication keys.
- Each key shows label, associated email, fingerprint, created time, last-used status, scopes, and revoke/delete action.

Product rule:

Access Keys prove identity and allowed API/MCP scopes. They do not grant permission to a metric by themselves.

API/MCP authorization path:

1. Validate the Access Key.
2. Resolve the key to an email identity.
3. Check required scope.
4. Check Metric Meta ACL.
5. For writes, create Audit Log records.

Read authorization:

- Public-readable metric, or
- email in read-only list, or
- email in read-write list.

Write authorization:

- email in read-write list only.

No API/MCP preview drawer belongs in the Metric Meta drawer. API/MCP usage belongs in Docs and skill blueprints such as `/metricsync`.

## Metric View

Metric View is a separate page for current values.

It should:

- List only metrics readable by the current identity.
- Show metric name, definition summary, current display value, value type, Domain summary, and access state.
- Allow inline or drawer-based value update only when the current identity has read-write permission.
- Disable or hide update actions for read-only users.
- Record every successful value update as an Audit Log event.

Metric View must not redefine hierarchy or Metric Meta. It reads the canonical Metric object and current value.

## Audit Log

Audit Log is a separate page for governance.

It should show:

- Time.
- Metric.
- Actor.
- Source.
- Action type.
- Optional reason or note.

Sources include:

- Manual UI.
- API.
- MCP `/metricsync`.
- SPA or Merge Portal integration.
- Future agent skills.

Audit Log backend records may store before/after values, but the normal UI must not show those values by default to avoid leaking sensitive metric values through audit browsing.

## API/MCP Product Boundary

The API/MCP surface is unified:

- SPA app, Merge Portal, Codex, and future skills call the same Metrics API/MCP permission layer.
- Access Key identity and scope are necessary but not sufficient.
- Metric Meta read/write lists decide resource access.
- Value writes from MCP/API must set source such as `mcp` or `api` and create the same audit events as manual UI writes.

Docs should explain usage with concrete examples. The product UI should expose keys and permissions, not a special API preview composer inside Metric Meta.

## Acceptance Criteria

- Metrics opens into the Metric Sets workbench, not a docs-style landing page.
- A Metric Set Admin can select a set, scan its L1/L2/L3 tree, and select a metric without losing hierarchy context.
- Metric Meta edits happen in a drawer focused on metric-owned fields.
- The drawer does not repeat editable hierarchy fields and does not contain current value or Access Key management.
- The hierarchy tree shows Domain, permission summary, and validity status without becoming a full spreadsheet.
- New Metric Set creation requires name, owner, and admin.
- Access Keys are managed only from the Access Keys tab.
- API/MCP authorization uses access-key identity plus Metric Meta ACL.
- Metric View owns current value reading and editing.
- Audit Log shows action metadata but hides before/after values in normal UI.

## Follow-Up Implementation Plan Trigger

After this design is reviewed, implementation planning should cover:

- Renderer IA changes from the current workbench to A2 tree + drawer.
- API integration points needed by the drawer and Metric View.
- Validation and audit coverage.
- Access Keys page polish.
- UI tests for hierarchy validation, ACL validation, value update permission, and audit visibility.
