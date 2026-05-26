# Merge Portal Change Log

## 2026-05-25 — Topic Desk Workflow Implementation Notes

- Added `docs/topic-desk-implementation-notes.md` as the handoff map for Topic Desk implementation, covering `My Work` / `Topic Review`, proposal-state semantics, source-owner revision rules, feedback types, route-key/contributor model, Domain -> Topic hierarchy, regression checks, and common product pitfalls.
- Linked the implementation notes from `README.md` so future agents can find the code map before editing Topic collaboration or merge behavior.

## 2026-05-24 — Product Docs Directory And Agent Skill Catalog

- Added a Product line-level `Docs` surface in the Merge Portal header beside Desk and Reports.
- Added a Product line-level `Metrics` surface in the Merge Portal header beside Desk, Reports, and Docs, routing to `/<product-line>/metrics` as the visible entry for the standalone Metrics Management module.
- Corrected the Metrics route from a documentation-style module summary into a table-first product workbench with Metric Set hierarchy editing, inline current-value updates, search, save state, Metrics registry, and Access Keys.
- Added a refreshed concise `Product Manifesto` Docs entry, with Markdown and visual HTML versions, covering SPA simplification, Merge Portal, Metrics Management, organization/permission governance, Domain/Topic/Metric boundaries, and agent/API extension.
- Split Docs into independent Markdown content/generation briefs instead of one combined omnibus doc. `docs/product-docs-directory.md` is now the index only, with separate files for SPA, Merge Portal, Metrics Management, organization/permissions, API integration, and each skill blueprint.
- Added localized visual HTML docs under `public/docs/{zh,en,id}/` for each independent document, sharing `docs-visual.css` for cards, flows, API chips, tables, and callouts.
- Updated the in-product Docs surface into a directory/reader experience with a left-side document list and a selected visual document preview on the right. Maintenance metadata such as Markdown paths, content brief labels, audience notes, and update boundaries now stays in the source docs instead of the reader UI. The reader follows the current Language selector and loads the matching Chinese, English, or Bahasa Indonesia HTML doc.
- Added `npm run docs:generate` in `Merge-Portal/` to regenerate all localized Docs HTML variants from one generation script.
- Consolidated the Metrics docs for first-time readers: the Metrics guide now explains Metric Set Table, Metric View, Access Keys, Audit Log, validation gates, permissions, and module boundaries; `/metricsync` now explains access-key scope, object ACL, approval, audit expectations, and concrete Metrics API surfaces.
- Shifted Metrics Guide and `/metricsync` HTML generation to read their localized visual content model from the Markdown `visual-doc` source block before writing the Chinese, English, Bahasa Indonesia, and compatibility HTML files.
- Documented reusable agent skill names, creation guidance, implementation surfaces, scenarios, approval gates, and output contracts in separate skill blueprint docs:
  - `/topicswork` for configured Topic work, route-key handling, report/signal preparation, push approval, and feedback pullback.
  - `/metricsync` for Metrics API and Metric Set hierarchy reads/writes with email-bound access keys and audit requirements.
  - `/spa-capture` for explicit agent-session capture into SPA through MCP `capture_lead`, `capture_memory`, or `POST /leads`.
- Listed skill-builder integration surfaces: SPA MCP tools, SPA local HTTP APIs, and Merge Portal APIs (`POST /api/pair/preview`, `POST /api/merge-requests`, `GET /api/feedbacks`).

## 2026-05-19 — Architecture Redesign: Unified Topic Model

### Motivation

The V0 architecture had two intertwined problems:

1. **L1/L2 split**: L1 (PIC synthesis) and L2 (domain) were modeled as separate surfaces with different UI logic, even though their information processing tasks are identical. Both levels receive reports and signals, give feedback, and compile drafts for the level above.

2. **Decision Rail**: The approval workflow (Accept / Archive / Request Clarification / Request Evidence) added ceremony around what is fundamentally a **knowledge merge** operation. The rail added cognitive overhead without adding clarity.

### Changes

#### `types.ts` — New data model

Removed:
- `ReviewStatus`, `ItemType`, `ReviewItem` (review-queue model)
- `Decision`, `FeedbackVisibility`, `FeedbackAuthorRole` (decision-rail model)
- `SignalComment`, `FeedbackEventStatus`, `FeedbackEvent` (old feedback model)
- `TemplateSectionKey`, `TemplateSectionState`, `WeeklyTemplateSection` (weekly-template model)
- `Lane: "weekly" | "signals"` (hard-coded cadence assumption)
- `weeklyStatus: { pushed, missing, late, needsFeedback }` on `TopicGroup`

Added:
- `Push` — unified input unit for both reports and signals; has `lane: "report" | "signal"`, `signalKind`, `provenanceChain`, `status: "open" | "merged_up" | "archived"`
- `ProvenanceLink` — traces a push back to its upstream origin after a merge-up
- `Feedback` — replaces both `SignalComment` and `FeedbackEvent`; has `propagatesToUpstream` and `pullStatus: "pending" | "pulled"`
- `CompiledReport` — AI-draft + human-edited output per topic/cadence window
- `TopicCadence` — `daily | 3day | weekly | biweekly | monthly | ondemand` (replaces hard-coded weekly)
- `inboxStatus: { newReports, newSignals, pendingFeedback }` on `TopicGroup`

#### `data.ts` — New fixture set

Replaced all old fixtures (`reviewItems`, `signalComments`, `feedbackEvents`) with:
- 8 `Push` fixtures demonstrating member reports, signals, merged-up pushes, and provenance chains
- 5 `Feedback` fixtures with `pullStatus` and `propagatesToUpstream` scenarios
- 1 `CompiledReport` with attached push and feedback references

Key cross-layer fixtures:
- `push-004` (L3 idea, `merged_up`) → `push-005` (L2 copy with provenanceChain back to push-004)
- `push-001` (L2 member report) → `push-008` (L1 subtopic copy after L2 compiled and merged up)
- `fb-004`, `fb-005` with `propagatesToUpstream: true` demonstrating upstream feedback propagation

#### `i18n.ts` — New translation keys (all 3 languages)

Removed:
- All `decision.*`, `coverage.*`, `section.state.*`, `sync.*`, `feedback.default.*`, `source.group.*`, `status.review.*`, `synthesis.*`, `action.*` key namespaces
- `nav.feedback` → replaced by `nav.activity`

Added:
- `inbox.tab.*` — "Reports" / "Signals" tab labels with counts
- `push.*` — from, routeKey, window, provenance, status chips, kind chips
- `feedback.*` — title, empty, add, visibility, kind, pull status, propagates, merge-up
- `compile.*` — section title, window, status, generate, save, attached signals, merge-up bar
- `activity.*` — received, sent, empty, feedback labels
- `cadence.*` — all 6 cadence options
- `scope.cadence` — replaces `scope.week`

#### `App.tsx` — Unified Topic Desk

Removed:
- Decision Rail (Accept / Archive / Archive-with-reason / Request Clarification / Request Evidence chips)
- `WeeklyTemplateCoverage` component (section-by-section coverage matrix)
- `SynthesisOverview` component
- `SyncContractCard` component (API sync details panel)
- `SignalCommentThread` component
- `QueueItem` and source-group tabs (Weekly pushes / Signals / Child syntheses)
- `FeedbackTrackingSurface` → replaced by `ActivitySurface`
- `Surface: "feedback"` → renamed to `"activity"`

Added:
- **`PushCard`**: accordion card with header (title, source, kind chip, status chip) + expandable detail (body, cadence window, provenance chain, comment section + composer + merge-up bar)
- **`ActivitySurface`**: received/sent tabs showing feedbacks in the selected topic scope
- **2-column layout**: `inbox-panel` (left, push list) + `topic-workbench` (right, sticky compile draft)
- Topic workbench: compile draft textarea + Generate button + attached signals list + merge-up-report bar

Key behavior:
- Inbox filters pushes by **exact** `selectedTopicKey` (focused, not scoped subtree)
- Push card merge-up button appears when `push.status !== "merged_up"` and topic has a parent
- `inboxTab` resets to `"reports"` on topic change
- `draftBody` resets to `compiledReport.draftBody` (or `""`) on topic change

#### `styles.css` — New component classes

Changed workbench grid from 3-column (`320px minmax(420px, 1fr) 330px`) to 2-column (`400px minmax(420px, 1fr)`), removing the decision-rail column.

Added CSS classes for all new components (`.inbox-panel`, `.push-card`, `.push-card-detail`, `.comment-section`, `.comment-composer`, `.merge-up-bar`, `.topic-workbench`, `.compile-card`, `.compile-draft-editor`, `.attached-signals`, `.merge-up-report-bar`, `.activity-surface`, status chips, etc.).

#### `scripts/prototype-smoke.mjs` — Updated invariant checks

Updated all assertion lists to check new model terms (`provenanceChain`, `lane: "report"`, `lane: "signal"`, `pushes`, `feedbacks`, `compiledReports`, etc.) and new i18n keys.

#### Test files

`data.test.ts` and `App.test.tsx` fully rewritten to cover the new model.

### Key Design Decisions

**L1/L2 unification**: Both levels now share identical UI. The only difference is push source type: L1 sees pushes from human members AND from subtopics (via `sourceKind: "subtopic"`). The subtopic push type was the missing abstraction — it makes L1 just another topic that happens to receive compiled reports from its children as special "member" pushes.

**Comment = Feedback**: Any push can be commented on. Comments become `Feedback` records that serve as LLM compilation context, can be pulled back by the originating SPA (`pullStatus`), and can propagate upstream to the push's original author (`propagatesToUpstream`).

**Merge Up**: Sending a push to the parent creates a new push at that level with a `provenanceChain` pointing to the original. The original is marked `merged_up`. This preserves the attribution chain across levels.

**Cadence generalization**: Removed all hard-coded weekly assumptions. Each topic has a `cadence` field; `cadenceWindow` on each push records the exact period it covers.
