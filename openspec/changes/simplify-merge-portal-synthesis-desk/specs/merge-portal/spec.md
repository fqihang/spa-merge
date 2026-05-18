## MODIFIED Requirements

### Requirement: PIC Synthesis Desk is the default V0 surface
The Merge Portal V0 SHALL open to a PIC-focused synthesis desk rather than a topic administration page, live dashboard, or multi-surface control center.

#### Scenario: PIC opens the portal
- **WHEN** the PIC opens Merge Portal V0
- **THEN** the primary title communicates the PIC Synthesis Desk
- **THEN** the center panel shows the synthesis draft and readiness state before detailed source evidence
- **THEN** topic group administration remains accessible through settings/admin rather than being the default surface

### Requirement: Needs Action prioritizes review work
The source rail SHALL default to a `Needs Action` filter that groups blockers before optional source browsing.

#### Scenario: Source rail loads
- **WHEN** the synthesis desk loads
- **THEN** `Needs Action` is the default active source filter
- **THEN** the filter includes missing or late weekly pushes, weak or conflicting material, and open feedback
- **THEN** weekly pushes, signal inputs, and child syntheses remain available as secondary filters

### Requirement: Decision rail shows one recommended next action
The decision rail SHALL emphasize a single recommended action while keeping advanced decision choices available but secondary.

#### Scenario: PIC reviews a selected signal or weekly section
- **WHEN** an item and optional template section are selected
- **THEN** the right rail shows one recommended next action with a short reason
- **THEN** the full decision chip set is available under a `More actions` disclosure
- **THEN** feedback composition remains signal-native and routes back to the member SPA feedback pull flow

### Requirement: Technical sync details are secondary
The Merge Portal UI SHALL preserve merge request and feedback pull contract details without making them first-screen operational content.

#### Scenario: PIC needs API or route context
- **WHEN** the PIC opens `Sync details`
- **THEN** the UI shows the push route, merge request API, feedback API, source signal id, and feedback event id
- **THEN** these details are collapsed by default during normal synthesis work

### Requirement: Outcomes are deferred until stateful
The Merge Portal V0 SHALL NOT present a top-level Outcomes lens until compiled output and archive state are implemented as real workflow state.

#### Scenario: V0 top navigation renders
- **WHEN** the top navigation/lens bar is displayed
- **THEN** it includes the working desk and feedback log controls
- **THEN** it does not expose an Outcomes lens as a top-level destination
