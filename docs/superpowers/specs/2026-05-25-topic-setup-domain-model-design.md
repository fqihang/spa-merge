# Topic Setup Domain Model Design

Date: 2026-05-25
Status: approved design, awaiting user review
Primary users: Product line super admin, Domain PIC, Topic PIC

## Problem

Merge Portal needs a reliable setup flow before Cowork can work. A Topic must be defined, assigned to a Domain, optionally attached to a parent Topic, given contributors, and issued route keys before members and subtopics can push reports or signals. The current implementation already contains many of these ideas, but the model is too UI-shaped: Domain, Topic, Subtopic, contributors, route keys, and report templates are mixed in one large surface.

The design direction is to define the Topic Setup domain model first, then let the progressive setup UI and future APIs use that model.

## Scope

This design covers Topic Setup only:

- Product line, Domain, Topic, and Subtopic structure.
- Topic contributor model for people and subtopics.
- Topic draft/save behavior.
- Parent Topic validation and max-depth enforcement.
- Route key preview, activation, copy, and inactive states.
- Optional metric references.
- Optional report template upload, parsing, and prompt editing.
- Setup permissions for super admin, Domain PIC, and Topic PIC.

Cowork Signals/Reports UI, published report sharing, Metrics Management selector integration, full cloud persistence, and realtime collaboration are out of scope.

## Domain Model

The target hierarchy is:

```mermaid
flowchart TD
  PL["Product line"] --> D["Domain"]
  D --> T["Topic"]
  T --> ST["Subtopic / child Topic"]
  T --> C["TopicContributor"]
  ST --> SC["Subtopic contributor on parent Topic"]
  C --> RK["RouteKey"]
  T --> TM["ReportTemplate"]
  T --> MR["Optional metric refs"]
```

### ProductLine

ProductLine is the top-level workspace. The development-stage URL form is `/<product-line-key>`, which establishes the current Product line and its super admin permission context.

Core fields:

- `key`
- `name`
- `superAdminEmail`

### Domain

Domain is the first organizational boundary under a Product line. Domain is not a Topic contributor. It is the ownership and grouping boundary for Topics.

Core fields:

- `key`
- `name`
- `productLineKey`
- `picName`
- `picEmail`

### Topic

Topic is the real collaboration target. A Topic belongs to one Domain. A Topic may optionally attach to a parent Topic in the same Domain, becoming a child Topic or subtopic in the tree.

Core fields:

- `key`
- `name`
- `theme`
- `domainKey`
- `parentTopicKey`
- `metricRefs`
- `status`
- `lifecycleStatus`

Rules:

- `parentTopicKey` can only point to a Topic in the same Domain.
- A parent assignment must not create a cycle.
- A parent assignment must not make the tree deeper than the configured maximum depth.
- The default maximum depth is 3.
- A normal product copy should make clear that 2 levels is usually enough and 3 is the hard guardrail.

### TopicContributor

TopicContributor is the contributor abstraction for a Topic. It is not only a person table. It represents sources that can contribute material into a Topic.

Role enum:

- `pic`
- `member`
- `subtopic`

Person contributors:

- `pic` and `member` usually represent people.
- They include `name`, `email`, `jobFunction`, and `contributorKey`.
- Job function is optional because many teams may default to full-stack responsibility.

Subtopic contributors:

- `subtopic` also uses the TopicContributor abstraction.
- Its source is a child Topic, not a free-form person row.
- It includes `topicKey`, `name`, and `contributorKey`.
- Email and job function can be empty or derived from child Topic metadata later.
- It receives a route key just like PICs and members.

Contributor rules:

- A Topic saved as active must have exactly one PIC.
- Contributor keys must be unique inside a Topic.
- `subtopic` contributors are projected from parent-child Topic relationships.
- Users should not freely create subtopic contributors in the same way as member rows.
- Parent Topic contributor tables may show subtopic contributors and allow a clear "remove subtopic" action. That action means disconnecting or changing the child Topic's `parentTopicKey`.

### RouteKey

RouteKey is owned by Merge Portal and identifies the Topic plus contributor source for incoming pushes and future SPA pairing.

Rules:

- Every active contributor role receives a route key: `pic`, `member`, and `subtopic`.
- Route key generation is based on `topicKey + contributorKey`.
- The generated key must remain compatible with the existing `merge-t-<domain>-<topic>-<member-id>` clipboard/pairing handoff.
- Draft-stage route keys are preview-only and cannot be copied.
- Active route keys are generated on successful Topic save and can be copied.
- Removing or disconnecting a contributor should mark the active route key inactive or revoked rather than simply disappearing.
- Route resolution should be able to return stable errors such as `inactive_contributor`.

### ReportTemplate

ReportTemplate is optional Topic configuration. A Topic can be saved and route keys can be distributed before a report template exists.

Core fields:

- `sourceFileName`
- `rawText`
- `markdown`
- `prompt`
- `parserMode`
- `parserStatus`
- `errorMessage`
- `updatedAt`

Rules:

- Uploading a file extracts raw text.
- The parser first attempts the AI parser when available.
- If AI parsing fails or is unavailable, deterministic fallback parsing runs.
- The fallback result is still useful and editable.
- PICs can edit Markdown and prompt after parsing.
- The saved prompt is the source of truth for future report draft generation until changed or regenerated.

## Unified Progressive Setup Flow

All entry points must converge into one Topic Setup flow:

- Domain detail: `New Topic in this Domain`.
- Topic Settings: `New Topic`.
- Topic Desk: `Configure Topic`.
- Super Admin tree: open an existing Topic or create from a Domain.

The UI is a progressive single page, not a multi-page wizard. It teaches the required sequence while keeping later maintenance efficient.

### Section 1: Topic Identity

Fields:

- Topic key.
- Name.
- Theme.
- Domain.
- Parent Topic tree picker.
- Optional metric refs as lightweight text/key references.

Behavior:

- The page starts as a local draft.
- The draft is not persisted.
- The draft does not appear in the Domain/Topic tree.
- The draft does not create active route keys.
- Leaving or switching away discards the draft.
- Structure fields such as Domain and Parent Topic are editable by Product line super admin and Domain PIC, but read-only for Topic PIC.

### Section 2: Contributors

Fields for editable person contributors:

- Name.
- Email.
- Contributor key.
- Role.
- Job function.

Behavior:

- PIC/member rows are editable according to permission.
- Subtopic rows are visible in the same contributor area, but their source is a child Topic relationship.
- Adding a new person contributor starts as an empty row, not a fake default member.
- Contributor key can auto-follow normalized name until manually edited.
- A Topic cannot be saved active unless it has exactly one PIC.
- Changing a role to PIC while another PIC exists is blocked with a clear tip.
- Deleting a member requires confirmation.
- Removing a subtopic requires confirmation and explains that it changes the child Topic's parent relationship.

### Section 3: Route Keys

Route keys are shown inline with contributor rows rather than as a separate page.

Behavior:

- Before save: show grey preview route keys and disable copy.
- After save: active route keys are shown with copy icons.
- Copy failures must show user-facing error copy and emit a diagnostic event.
- Route keys remain tied to contributor lifecycle and should support inactive/revoked states.

### Section 4: Report Template

Template setup is optional and should not block Topic save.

Behavior:

- A visible upload action imports text from `.md`, `.txt`, and similar simple sources in V0.
- The parser produces raw text, Markdown, and prompt artifacts.
- Parser status is visible enough for PICs to trust whether the output came from AI or fallback.
- Markdown and prompt are editable before save.
- Parser failure does not block manual editing or saving.

### Save Behavior

Save validates and activates the Topic. On success it:

- Writes the Topic.
- Writes person contributors.
- Generates active route keys.
- Stores optional template data.
- Recomputes subtopic contributor projection for parent Topics.
- Refreshes the UI from active data.

Validation errors use stable machine-readable codes:

- `topic_key_required`
- `topic_key_conflict`
- `domain_required`
- `parent_domain_mismatch`
- `topic_tree_cycle`
- `topic_tree_depth_exceeded`
- `pic_required`
- `pic_conflict`
- `contributor_key_conflict`
- `route_key_inactive`
- `template_parse_failed`

## Services

### TopicSetupService

Responsibilities:

- Hold local draft shape for the UI.
- Save a draft into active Topic data.
- Validate Topic key, Domain, parent relationship, max depth, PIC count, and contributor key uniqueness.
- Trigger subtopic contributor projection after save.

### TopicHierarchyService

Responsibilities:

- Maintain Product line -> Domain -> Topic -> Subtopic hierarchy.
- Provide data for parent tree picker and Domain detail views.
- Calculate depth.
- Detect cycles.
- Read `maxTopicDepth`, defaulting to 3.

### ContributorService

Responsibilities:

- Normalize contributor keys.
- Manage person contributors.
- Project subtopic contributors from Topic parent relationships.
- Enforce that subtopic contributors are relationship-derived, not arbitrary free-form member rows.
- Interpret subtopic removal as a parent relationship update.

### RouteKeyService

Responsibilities:

- Generate draft previews.
- Generate active route key records on save.
- Mark route keys inactive or revoked when contributors are removed.
- Resolve route keys for SPA/Merge Portal communication.
- Return stable route errors.

### TemplateParserService

Responsibilities:

- Extract text from uploaded template files.
- Attempt AI parser when available.
- Fall back to deterministic parsing.
- Return Markdown and prompt artifacts.
- Preserve parser mode, status, and error context.

## Permission Model

Product line super admin:

- Full management across the Product line.
- Can create Domains and Topics.
- Can change Domain and Parent Topic structure.
- Can edit contributors, route key lifecycle, metrics, and templates.

Domain PIC:

- Can manage Topics inside their Domain.
- Can change Parent Topic relationships inside that Domain.
- Can edit contributors, route key lifecycle, metrics, and templates for Topics in that Domain.

Topic PIC:

- Can edit their Topic's contributors, optional metrics, and report template.
- Cannot change Domain or Parent Topic structure fields.
- Cannot manage unrelated Topics.

Other members:

- No Topic Setup edit permission in V0.
- They may receive route keys and push material through SPA or future integrations.

## Testing And Harness Direction

Service-level tests:

- Parent assignment rejects cross-Domain parent.
- Parent assignment rejects cycle.
- Parent assignment rejects depth greater than 3.
- Active save requires exactly one PIC.
- Contributor keys must be unique inside Topic.
- Draft Topic does not appear in tree.
- Draft route keys are preview-only.
- Active route keys become copyable after save.
- Subtopic contributor projection follows parent-child relationships.
- Removing a subtopic contributor disconnects parent relationship.
- Template parser falls back deterministically when AI parsing fails.

UI tests:

- Domain detail and Topic Settings entry points open the same setup flow.
- Draft is discarded when leaving without save.
- Save enables route key copy.
- Topic PIC sees structure fields as read-only.
- Domain PIC can edit structure inside their Domain.

Harness alignment:

- Shared fixtures should represent the same Product line, Domain, Topic, contributor, route key, report template, and push contracts used by SPA and Merge Portal.
- Cowork Signals/Reports work should later consume the same contributor and route-key model instead of inventing separate fields.

## Non Goals

This design does not implement:

- Cowork Signals/Reports redesign.
- Published report library.
- Metrics Management selector integration.
- Full document image/table extraction quality.
- Email replacement.
- Realtime collaboration.
- Full production OAuth/DB migration.

## Implementation Slices

1. Extract Topic setup domain model and services.
2. Build unified progressive setup UI from all entry points.
3. Implement contributor and route key lifecycle.
4. Implement subtopic contributor projection and removal.
5. Implement template parser boundary with AI attempt and deterministic fallback.
6. Add PRD, tests, and shared fixture/harness alignment.

## Acceptance Criteria

- A Product line super admin can create a Topic from a Domain without the unsaved draft appearing in the official tree.
- A Domain PIC can create and manage Topics inside their Domain.
- A Topic PIC can maintain contributors, optional metrics, and report template without changing Domain or Parent Topic structure.
- Saving an active Topic requires exactly one PIC.
- Parent Topic assignment is same-Domain only and rejects cycles or depth greater than 3.
- Every saved PIC, member, and subtopic contributor has an active route key.
- Draft route keys are visible as preview only and cannot be copied.
- Active route keys can be copied and copy failures are visible and diagnosable.
- A child Topic appears as a `subtopic` contributor on its parent Topic.
- Removing a subtopic contributor disconnects the child Topic from that parent.
- Topic save is not blocked by missing metric refs or missing report template.
- Template upload can produce editable Markdown and prompt through AI parser or deterministic fallback.
