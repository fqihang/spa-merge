## MODIFIED Requirements

### Requirement: Project/Topic keys store push routes
SPA SHALL let a member save the Merge Portal push route key on a local Project/Topic key.

#### Scenario: Member configures a route
- **WHEN** the member edits Project/Topic key settings
- **THEN** they can enter a push route key in the canonical `<topic_group_key>/<member_key>` format
- **THEN** SPA persists the route with that Project/Topic key
- **THEN** SPA displays the parsed Topic Group and member key when the route is parseable
- **THEN** the UI clarifies that the route is routing identity, not authentication

### Requirement: Project Reports show member push readiness
SPA SHALL show a member whether this Project is ready for the weekly push from the Project Reports surface.

#### Scenario: Member opens Project Reports
- **WHEN** the member opens Project Reports for a selected week
- **THEN** SPA shows material readiness based on source items in the selected knowledge window
- **THEN** SPA shows report readiness based on whether the selected week has a ready report, draft report, or no report
- **THEN** SPA shows route readiness based on whether an enabled merge-trigger Project/Topic key has a parseable push route
- **THEN** SPA shows one recommended next action

### Requirement: Push readiness does not upload automatically
SPA SHALL NOT imply that data has been pushed to the cloud merely because readiness is green.

#### Scenario: All readiness checks pass
- **WHEN** material, report, and route are ready
- **THEN** SPA may show that the Project is ready to push
- **THEN** SPA still requires an explicit future push action before any report or signal leaves the local app
