# Topic Group

Created: 2026-05-16
Status: draft

## Product Decision

Merge Portal V0 needs Topic Group routing, but the full management UI should stay out of the default homepage.

Employees use a Topic Group key to find the right group before pushing:

- weekly reports
- badcases
- ideas

The key routes the submitted material into the correct PIC weekly synthesis workspace.

2026-05-16 correction: Topic Group is not a high-frequency PIC function. The main workspace should show the selected Topic Group as a compact selector, breadcrumb, or scoped chip. The classic collapsible L1/L2/L3 tree and right settings panel belong under Admin/Settings.

2026-05-25 workflow correction: submitted report and signal material is a Portal-visible `proposal` contribution. `accepted`, `published`, and `archived` are not source contribution states in the Topic Desk. Merge, acknowledgement, and review decisions are represented as feedback events, usage links, and provenance.

## Topic Group Tree

V0 supports a maximum depth of three levels:

```txt
L1: growth
  L2: growth.checkout
    L3: growth.checkout.refunds
```

Depth rules:

- `L1` is the top-level synthesis group.
- `L2` is a domain or project area under L1.
- `L3` is the most specific workstream under L2.
- V0 does not support L4 or arbitrary-depth trees.

## Key Rules

- Topic Group keys must be unique.
- Keys should be stable and human-readable.
- Recommended format: `l1.l2.l3`.
- Employees can use the key to locate the right topic group.
- Each key maps to one Topic Group and one PIC owner.

Examples:

| Level | Key | Meaning |
| --- | --- | --- |
| L1 | `growth` | Growth Platform |
| L2 | `growth.checkout` | Checkout group |
| L3 | `growth.checkout.refunds` | Refunds workstream |

## Layered Merge

Topic Groups enable layered merge:

```txt
L3 workstream review
  -> L2 domain synthesis
    -> L1 group-level synthesis
```

Examples:

- A refund badcase enters `growth.checkout.refunds`.
- The Refunds PIC or a peer member comments, acknowledges, marks interesting, or asks for offline discussion.
- The signal can be used in a draft or merged upward into `growth.checkout` through a usage/provenance link while the source stays `proposal`.
- Checkout-level synthesis can merge upward into `growth`.

## Main Workspace Scope

The main PIC workspace should show:

- Selected Topic Group key.
- Parent path or breadcrumb.
- `My Work` and `Topic Review` modes.
- Active weekly template.
- Report and signal lanes.
- Proposal counts and pending feedback.
- Link or action to open Topic Group settings.

It should not show the full L1/L2/L3 tree by default.

## Admin/Settings Surface

This surface is for routing identity, not live operations.

The Topic Group Admin/Settings surface should use:

- Left classic tree navigation for L1, L2, and L3 Topic Groups.
- Disclosure arrows for expand/collapse.
- Collapsed parent nodes should hide child Topic Groups.
- Search should show matching paths without permanently changing the user's expanded/collapsed state.
- Right settings panel for the selected Topic Group.

The settings panel should show:

- Topic ID key.
- Level: L1 / L2 / L3.
- Parent key.
- Merge-up target.
- PIC owner.
- Description.
- Member push keys.

Member push key rows should show:

- Member name.
- Member key.
- Role: PIC or Member.
- Computed push route, such as `merge-t-growth-checkout-mina`.
- Copy action for the computed push route.

The push route is intentionally human-transferable in V0:

1. Admin/PIC creates or confirms the Topic Group and member key.
2. Portal computes a human-transferable `merge-t-<domain>-<topic>-<member-id>` route key from the Topic Group and member identity.
3. Admin/PIC gives the route to the member offline or through an existing IM.
4. The member saves that exact route in their local SPA Project/Topic settings.
5. SPA attaches the route to future report, badcase, idea, key finding, and other signal pushes.

When a member pushes a weekly report, badcase, or idea, the portal resolves the route key back to the Topic Group and contributor through the route registry.

If the route cannot be resolved, the portal should reject the push with a clear route error: unknown Topic Group, unknown member key, disabled member, or revoked route.

The first prototype's Admin/Settings state should support:

- Add top-level L1 Topic Group.
- Insert child Topic Group under L1 or L2.
- Save selected Topic Group settings.
- Delete a Topic Group only after its children are removed.
- Prevent duplicate keys.
- Prevent child insertion under L3.

It should not show a separate layered-merge diagram, bulk member assignment, permissions, or broad admin workflow in the first prototype. Those belong in later Admin/Settings expansion.

It also should not show real-time pushed, missing, late, feedback, or routed-item statistics. Those belong to the Weekly Synthesis workspace.

## Open Questions

- Should employees search by key only, or also by name/project?
- Can one member belong to multiple topic groups?
- Does a weekly report push target one topic group or multiple topic groups?
- Who can create/edit Topic Groups: only admin, or PICs for their subtree?
