## MODIFIED Requirements

### Requirement: PIC Weekly Synthesis Cockpit is the default V0 surface
The Merge Portal V0 SHALL open to a PIC weekly synthesis cockpit that makes the weekly operating ritual the primary work surface.

#### Scenario: PIC opens the portal
- **WHEN** the PIC opens Merge Portal V0
- **THEN** the primary title communicates `PIC Weekly Synthesis Cockpit`
- **THEN** the source rail defaults to work that blocks this week's synthesis
- **THEN** the center canvas shows synthesis readiness before detailed source evidence
- **THEN** Topic Group administration remains accessible through settings/admin rather than being the default surface

### Requirement: Weekly cockpit communicates the three user promises
The cockpit SHALL make the member, PIC, and group weekly promises visible enough to guide the V0 experience without becoming a marketing page.

#### Scenario: PIC reviews the cockpit
- **WHEN** the cockpit loads
- **THEN** it shows that SPA reduces member recall burden
- **THEN** it shows that Portal turns pushed reports into coverage, risk gaps, group synthesis, and action proposals
- **THEN** it shows that weekly reporting is the group merge ritual for badcases, ideas, gaps, and actions

### Requirement: Cockpit readiness summarizes blockers and next action
The cockpit SHALL summarize readiness and the next recommended PIC action for the selected Topic Group and week.

#### Scenario: PIC reviews readiness
- **WHEN** weekly pushes are missing, late, weak, conflicting, or awaiting feedback
- **THEN** the cockpit shows those blockers as readiness inputs
- **THEN** the right context rail still provides one recommended next action before advanced decisions
