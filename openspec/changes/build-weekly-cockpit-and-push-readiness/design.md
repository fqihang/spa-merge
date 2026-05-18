## Design

### Weekly Synthesis Cockpit

The Portal should keep the existing three-column desk structure, but make the default surface read as the weekly operating ritual:

- Scope bar still carries Topic Group and week.
- The main title and nav should name the surface `PIC Weekly Synthesis Cockpit`.
- The center canvas should surface readiness before evidence detail.
- The cockpit should show the three product promises as compact operating commitments, not as a marketing hero.
- The source rail remains `Needs Action` by default so blockers drive the weekly synthesis.

### Member Push Readiness

Member push readiness is local-first and should not require cloud sync in this slice.

The readiness panel is computed from existing local Project data:

- `Material`: count project knowledge fragments inside the selected report window.
- `Report`: whether the selected week has a ready report, a draft report, or no report.
- `Route`: whether at least one enabled merge-trigger Project/Topic key has a parseable `push_route_key`.

The panel should show one recommended next action:

- Add/save a push route when route is missing.
- Capture more material when the report window has too few source items.
- Generate a report when there is enough material but no report.
- Mark/review the report as ready when a draft exists.
- Confirm push when material, report, and route are ready.

### Route Key Persistence

`ProjectTopicKey` gets an optional `push_route_key`.

V0 only parses and displays route readiness locally:

- Valid route format: `<topic_group_key>/<member_key>`.
- Topic group key and member key are shown after parsing.
- The key is routing identity, not auth.

Existing databases need a lightweight `ALTER TABLE` migration.

### Scope Boundaries

This change does not implement actual cloud upload from SPA. It makes the local and portal surfaces ready for the push route contract and weekly synthesis flow.
