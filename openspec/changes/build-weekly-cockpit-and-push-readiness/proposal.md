## Why

The product direction now treats weekly reporting as the primary PIC adoption wedge for Merge Portal, while SPA proves member-side value by preparing report-ready material from daily fragments.

The current prototype has pieces of weekly synthesis and local Project Reports, but the two P0 jobs are not explicit enough:

- PICs should land in a Weekly Synthesis Cockpit that makes the weekly synthesis ritual, coverage, blockers, and next action unmistakable.
- Members should see whether a local Project is ready to push: enough weekly material, a generated/ready report, and a saved route key that connects the Project/Topic to the portal.

## What Changes

- Promote the Merge Portal desk from a generic PIC synthesis desk into an explicit weekly synthesis cockpit.
- Add cockpit promise copy, readiness summary, weekly ritual state, and smoke-check invariants.
- Add `push_route_key` to local Project/Topic routing keys.
- Let Project/Topic settings save route keys such as `growth.checkout/mina`.
- Add a Project Reports readiness panel that shows material sufficiency, report readiness, route readiness, and the recommended next action before weekly push.
- Update PRD/change-log documentation and verification coverage.

## Capabilities

### Modified Capabilities

- `merge-portal`: PIC Weekly Synthesis Cockpit default surface and weekly synthesis framing.
- `spa-project-reports`: Member Push Readiness inside local Project Reports and Project/Topic key settings.

## Impact

- Updates Merge Portal React prototype UI, i18n, styles, and smoke checks.
- Updates SPA shared types, server validation, SQLite schema migration, Project/Topic key settings, and Project Reports UI.
- Updates PRD files to preserve the adopted P0 positioning.
