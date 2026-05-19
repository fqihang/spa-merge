# Merge Portal Change Log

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
