# Topic Report Composer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Topic Report Composer V0: latest-50 signal lane, manual AI highlight, report focus notes, AI/human report draft generation, and submit-time checks.

**Architecture:** Keep source selection and submit checks as shared/pure functions, extend the existing weekly report contract for selected thread signals and focus notes, and replace the current Reports tab body with a focused composer. Core APIs remain local-first and reuse existing Brain provider plumbing; Merge Portal push is prepared as checked metadata but not sent automatically.

**Tech Stack:** TypeScript, React, Express/Zod local API, SQLite via `better-sqlite3`, Vitest, existing SPA Brain OpenAI-compatible provider.

---

## File Structure

- Create `src/shared/topic-report-composer.ts`
  - Own pure signal-lane helpers: latest-50 sorting, pagination, highlight application, short-note clamping, selected-source snapshot formatting.
- Create `src/shared/topic-report-composer.test.ts`
  - Unit tests for signal sorting, pagination, highlight immutability, and note clamping.
- Modify `src/shared/types.ts`
  - Extend `WeeklyDraftInput` / `WeeklyReport` with composer metadata.
- Modify `src/renderer/types.ts`
  - Re-export `TopicReportComposerTrace` with the rest of the shared data model.
- Modify `src/core/brain.ts`
  - Strengthen the default `weekly_draft` prompt for selected signals, focus notes, and template-following behavior.
- Create `src/core/topic-report-composer.ts`
  - Own core-only formatting for Brain highlight and draft prompts, fallback highlight notes, and LLM JSON normalization.
- Create `src/core/topic-report-composer.test.ts`
  - Tests for prompt input shape, fallback highlight, and invalid JSON fallback.
- Modify `src/core/server.ts`
  - Extend `/reports/weekly` schema.
  - Add `POST /topics/:name/report-highlight`.
  - Keep all AI highlight behavior manual and local.
- Modify `src/core/db.ts`
  - Add `weekly_reports` columns for selected thread signals, focus notes, focus-note signal intent, and composer trace.
  - Persist extended draft input into `WeeklyReport`.
- Modify `src/core/reports.ts`
  - Build draft markdown from selected signal snapshots and focus notes in addition to memory entries.
- Modify `src/core/reports.test.ts`
  - Cover selected signals and focus notes in generated drafts.
- Modify `src/renderer/api.ts`
  - Add `highlightTopicReportSignals`.
  - Extend `createWeeklyDraft` input type usage through shared types.
- Create `src/renderer/features/topics/topic-report-submit-checks.ts`
  - Own compact submit/push checks.
- Create `src/renderer/features/topics/topic-report-submit-checks.test.ts`
  - Unit tests for blocking/non-blocking checks.
- Create `src/renderer/features/topics/topic-report-composer.tsx`
  - New Reports tab composer component.
- Modify `src/renderer/features/topics/topic-workspace.tsx`
  - Delegate Reports tab to `TopicReportComposer`.
  - Remove the permanent Member Push Readiness panel from the normal composer.
- Modify `src/renderer/features/topics/index.ts`
  - Export `TopicReportComposer` from the local barrel so topic feature imports stay consistent.
- Modify `src/renderer/styles.css`
  - Add compact layout styles for latest signal lane, focus notes, co-editor, highlight notes, and submit-check message panel.

---

### Task 1: Shared Signal Lane Utilities

**Files:**
- Create: `src/shared/topic-report-composer.ts`
- Create: `src/shared/topic-report-composer.test.ts`

- [ ] **Step 1: Write failing shared utility tests**

Create `src/shared/topic-report-composer.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { Thread } from "./types";
import {
  applyTopicSignalHighlights,
  buildLatestTopicSignals,
  clampHighlightNote,
  paginateTopicSignals,
  TOPIC_SIGNAL_LIMIT,
  TOPIC_SIGNAL_PAGE_SIZE
} from "./topic-report-composer";

function thread(input: Partial<Thread> & Pick<Thread, "id" | "type" | "title" | "updated_at">): Thread {
  return {
    id: input.id,
    created_at: input.created_at ?? input.updated_at,
    updated_at: input.updated_at,
    lead_id: input.lead_id,
    type: input.type,
    title: input.title,
    description: input.description ?? "",
    problem: input.problem ?? "",
    question: input.question ?? "",
    answer: input.answer ?? "",
    status: input.status ?? "open",
    meta: input.meta ?? {},
    knowledge_tags: input.knowledge_tags ?? [],
    classification_tags: input.classification_tags ?? ["Growth"]
  };
}

describe("topic report composer signal lane", () => {
  it("builds latest 50 topic signals in newest-first order", () => {
    const threads = Array.from({ length: 55 }, (_, index) =>
      thread({
        id: `thread-${index}`,
        type: index % 2 === 0 ? "idea" : "badcase",
        title: `Signal ${index}`,
        description: `Description ${index}`,
        updated_at: new Date(Date.UTC(2026, 4, 1, 0, index)).toISOString()
      })
    );

    const signals = buildLatestTopicSignals(threads, "Growth");

    expect(signals).toHaveLength(TOPIC_SIGNAL_LIMIT);
    expect(signals[0]?.id).toBe("thread-54");
    expect(signals.at(-1)?.id).toBe("thread-5");
  });

  it("paginates 10 signals per page", () => {
    const signals = buildLatestTopicSignals(
      Array.from({ length: 22 }, (_, index) =>
        thread({
          id: `thread-${index}`,
          type: "idea",
          title: `Signal ${index}`,
          updated_at: new Date(Date.UTC(2026, 4, 1, 0, index)).toISOString()
        })
      ),
      "Growth"
    );

    expect(paginateTopicSignals(signals, 1).items).toHaveLength(TOPIC_SIGNAL_PAGE_SIZE);
    expect(paginateTopicSignals(signals, 3).items).toHaveLength(2);
    expect(paginateTopicSignals(signals, 0).page).toBe(1);
  });

  it("applies highlight notes without mutating original signal records", () => {
    const [signal] = buildLatestTopicSignals(
      [
        thread({
          id: "thread-1",
          type: "badcase",
          title: "Checkout issue",
          updated_at: "2026-05-26T08:00:00.000Z"
        })
      ],
      "Growth"
    );

    const highlighted = applyTopicSignalHighlights([signal], {
      run_id: "highlight-1",
      created_at: "2026-05-26T09:00:00.000Z",
      source: "llm",
      highlights: [{ signal_id: "thread-1", rank: 1, note: "Important risk for this week's report." }]
    });

    expect(signal.highlight_note).toBeUndefined();
    expect(highlighted[0]?.highlight_note).toBe("Important risk for this week's report.");
    expect(highlighted[0]?.highlight_rank).toBe(1);
  });

  it("clamps highlight notes to 25 words", () => {
    const note = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six";
    expect(clampHighlightNote(note).split(/\s+/)).toHaveLength(25);
  });
});
```

- [ ] **Step 2: Run the failing test**

Run:

```bash
npm test -- src/shared/topic-report-composer.test.ts
```

Expected: FAIL because `src/shared/topic-report-composer.ts` does not exist.

- [ ] **Step 3: Implement shared utility module**

Create `src/shared/topic-report-composer.ts`:

```ts
import type { Thread, ThreadType } from "./types";

export const TOPIC_SIGNAL_LIMIT = 50;
export const TOPIC_SIGNAL_PAGE_SIZE = 10;
export const HIGHLIGHT_NOTE_MAX_WORDS = 25;

export type TopicSignalSourceKind = "thread";

export interface TopicSignalCandidate {
  id: string;
  source_kind: TopicSignalSourceKind;
  source_id: string;
  type: ThreadType;
  title: string;
  summary: string;
  updated_at: string;
  status: string;
  source_ref?: {
    lead_id?: string;
  };
  highlight_note?: string;
  highlight_rank?: number;
}

export interface TopicSignalHighlight {
  signal_id: string;
  rank: number;
  note: string;
}

export interface TopicSignalHighlightRun {
  run_id: string;
  created_at: string;
  source: "llm" | "fallback";
  provider?: string;
  model?: string;
  reason?: string;
  highlights: TopicSignalHighlight[];
}

export interface TopicSignalPage {
  page: number;
  page_size: number;
  total: number;
  page_count: number;
  items: TopicSignalCandidate[];
}

export interface TopicReportHighlightInput {
  signal_ids: string[];
  previous_report_id?: string;
}

export interface TopicReportHighlightResponse {
  run: TopicSignalHighlightRun;
  signals: TopicSignalCandidate[];
}

export function buildLatestTopicSignals(threads: Thread[], topicName: string, limit = TOPIC_SIGNAL_LIMIT): TopicSignalCandidate[] {
  const normalizedTopic = normalizeTag(topicName);
  return threads
    .filter((thread) => thread.status !== "archived")
    .filter((thread) => !normalizedTopic || thread.classification_tags.map(normalizeTag).includes(normalizedTopic))
    .map(threadToSignal)
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, limit);
}

export function paginateTopicSignals(
  signals: TopicSignalCandidate[],
  requestedPage: number,
  pageSize = TOPIC_SIGNAL_PAGE_SIZE
): TopicSignalPage {
  const pageCount = Math.max(1, Math.ceil(signals.length / pageSize));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage) || 1), pageCount);
  const start = (page - 1) * pageSize;
  return {
    page,
    page_size: pageSize,
    total: signals.length,
    page_count: pageCount,
    items: signals.slice(start, start + pageSize)
  };
}

export function applyTopicSignalHighlights(
  signals: TopicSignalCandidate[],
  run: TopicSignalHighlightRun | undefined
): TopicSignalCandidate[] {
  if (!run) return signals.map((signal) => ({ ...signal }));
  const byId = new Map(run.highlights.map((item) => [item.signal_id, item]));
  return signals
    .map((signal) => {
      const highlight = byId.get(signal.id);
      if (!highlight) return { ...signal };
      return {
        ...signal,
        highlight_note: clampHighlightNote(highlight.note),
        highlight_rank: highlight.rank
      };
    })
    .sort((a, b) => {
      const rankA = a.highlight_rank ?? Number.MAX_SAFE_INTEGER;
      const rankB = b.highlight_rank ?? Number.MAX_SAFE_INTEGER;
      if (rankA !== rankB) return rankA - rankB;
      return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    });
}

export function clampHighlightNote(note: string): string {
  const words = note.trim().replace(/\s+/g, " ").split(" ").filter(Boolean);
  if (words.length <= HIGHLIGHT_NOTE_MAX_WORDS) return words.join(" ");
  return words.slice(0, HIGHLIGHT_NOTE_MAX_WORDS).join(" ");
}

function threadToSignal(thread: Thread): TopicSignalCandidate {
  return {
    id: thread.id,
    source_kind: "thread",
    source_id: thread.id,
    type: thread.type,
    title: thread.title,
    summary: summarizeThread(thread),
    updated_at: thread.updated_at,
    status: thread.status,
    source_ref: thread.lead_id ? { lead_id: thread.lead_id } : undefined
  };
}

function summarizeThread(thread: Thread): string {
  const lean = thread.meta.lean_artifact;
  if (lean && typeof lean === "object" && "sections" in lean && Array.isArray((lean as { sections: unknown[] }).sections)) {
    const section = (lean as { sections: Array<{ value?: unknown }> }).sections.find((item) => typeof item.value === "string" && item.value.trim());
    if (typeof section?.value === "string") return section.value.trim();
  }
  return [thread.description, thread.problem, thread.answer].map((value) => value.trim()).find(Boolean) ?? thread.title;
}

function normalizeTag(value: string): string {
  return value.trim().toLocaleLowerCase();
}
```

- [ ] **Step 4: Run shared utility tests**

Run:

```bash
npm test -- src/shared/topic-report-composer.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/shared/topic-report-composer.ts src/shared/topic-report-composer.test.ts
git commit -m "feat: add topic report signal utilities"
```

---

### Task 2: Weekly Report Composer Types And Persistence

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/renderer/types.ts`
- Modify: `src/core/db.ts`
- Modify: `src/core/reports.ts`
- Modify: `src/core/reports.test.ts`

- [ ] **Step 1: Write failing report-generation tests**

Append this test to `src/core/reports.test.ts`:

```ts
import type { Thread } from "../shared/types";

function reportThread(overrides: Partial<Thread> = {}): Thread {
  return {
    id: overrides.id ?? "thread-1",
    created_at: overrides.created_at ?? "2026-05-26T00:00:00.000Z",
    updated_at: overrides.updated_at ?? "2026-05-26T00:00:00.000Z",
    lead_id: overrides.lead_id,
    type: overrides.type ?? "idea",
    title: overrides.title ?? "Capture supply layer",
    description: overrides.description ?? "Capture should become SPA's supply layer.",
    problem: overrides.problem ?? "",
    question: overrides.question ?? "",
    answer: overrides.answer ?? "",
    status: overrides.status ?? "open",
    meta: overrides.meta ?? {},
    knowledge_tags: overrides.knowledge_tags ?? [],
    classification_tags: overrides.classification_tags ?? ["Growth"]
  };
}

it("includes selected topic signals and report focus notes in templated drafts", () => {
  const draft = buildWeeklyDraft(
    {
      weekStart: "2026-05-25",
      projects: ["Growth"],
      focus_notes: "Emphasize Capture as the product supply layer.",
      focus_notes_push_signal: true,
      source_thread_ids: ["thread-1"]
    },
    [],
    undefined,
    [reportThread()]
  );

  expect(draft.draft_markdown).toContain("Report focus notes");
  expect(draft.draft_markdown).toContain("Emphasize Capture as the product supply layer.");
  expect(draft.draft_markdown).toContain("[idea] Capture supply layer");
  expect(draft.source_thread_ids).toEqual(["thread-1"]);
  expect(draft.focus_notes_push_signal).toBe(true);
});
```

- [ ] **Step 2: Run the failing report test**

Run:

```bash
npm test -- src/core/reports.test.ts
```

Expected: FAIL because `WeeklyDraftInput` and `WeeklyDraft` do not yet include `focus_notes`, `focus_notes_push_signal`, or `source_thread_ids`, and `buildWeeklyDraft` still accepts only three arguments.

- [ ] **Step 3: Extend shared weekly report types**

Modify `src/shared/types.ts` near `WeeklyDraftInput`, `WeeklyDraft`, and `WeeklyReport`:

```ts
export interface TopicReportComposerTrace {
  selected_signal_ids?: string[];
  focus_notes_push_signal?: boolean;
  ai_highlight_run_id?: string;
  ai_highlight_source?: "llm" | "fallback";
  submit_checks?: Array<{ code: string; level: "warning" | "blocking"; message: string }>;
}

export interface WeeklyDraftInput {
  weekStart?: string;
  knowledgeFrom?: string;
  knowledgeTo?: string;
  projects?: string[];
  topics?: string[];
  template_id?: string;
  source_thread_ids?: string[];
  focus_notes?: string;
  focus_notes_push_signal?: boolean;
  composer_trace?: TopicReportComposerTrace;
}

export interface WeeklyDraft {
  id?: string;
  week_start: string;
  week_end: string;
  title: string;
  draft_markdown: string;
  status: WeeklyReportStatus;
  source_entry_ids: string[];
  source_thread_ids: string[];
  focus_notes: string;
  focus_notes_push_signal: boolean;
  composer_trace: TopicReportComposerTrace;
}

export interface WeeklyReport extends WeeklyDraft {
  id: string;
  created_at: string;
  updated_at: string;
  template_id?: string;
  project_names: string[];
  topic_names: string[];
  knowledge_from: string;
  knowledge_to: string;
  content_markdown: string;
  ai_review_markdown: string;
  human_notes: string;
}
```

In `src/renderer/types.ts`, import and re-export `TopicReportComposerTrace`.

- [ ] **Step 4: Extend `buildWeeklyDraft` to accept selected threads**

Modify the signature in `src/core/reports.ts`:

```ts
export function buildWeeklyDraft(input: WeeklyDraftInput, entries: MemoryEntry[], template?: WeeklyTemplate, selectedThreads: Thread[] = []): WeeklyDraft {
```

Add `Thread` to the import:

```ts
import type { EntryType, MemoryEntry, Thread, WeeklyDraft, WeeklyDraftInput, WeeklyTemplate } from "../shared/types";
```

At the top of `buildWeeklyDraft`, after `sourceIds`:

```ts
  const selectedThreadIds = selectedThreads.map((thread) => thread.id);
  const focusNotes = input.focus_notes?.trim() ?? "";
  const focusNotesPushSignal = input.focus_notes_push_signal ?? false;
  const composerTrace = {
    ...(input.composer_trace ?? {}),
    selected_signal_ids: selectedThreadIds,
    focus_notes_push_signal: focusNotesPushSignal
  };
```

Before returning the non-template draft, insert focus notes and selected signal sections after `## 本周重点`:

```ts
    ...(focusNotes ? ["", "## Report focus notes", focusNotes, ""] : []),
    ...buildSelectedSignalSection(selectedThreads),
```

For every returned `WeeklyDraft`, add:

```ts
    source_thread_ids: selectedThreadIds,
    focus_notes: focusNotes,
    focus_notes_push_signal: focusNotesPushSignal,
    composer_trace: composerTrace
```

Add helper functions to `src/core/reports.ts`:

```ts
function buildSelectedSignalSection(threads: Thread[]): string[] {
  if (threads.length === 0) return [];
  return [
    "",
    "## Selected Topic signals",
    ...threads.map((thread) => `- [${thread.type}] ${thread.title}: ${formatThreadSummary(thread)}`),
    ""
  ];
}

function formatThreadSummary(thread: Thread): string {
  return [thread.description, thread.problem, thread.answer].map((value) => value.trim()).find(Boolean) ?? thread.title;
}
```

In `buildTemplatedWeeklyDraft`, add the same focus notes and selected signals immediately after the title line:

```ts
  if (focusNotes) {
    lines.push("## Report focus notes", focusNotes, "");
  }
  lines.push(...buildSelectedSignalSection(selectedThreads));
```

Update `buildTemplatedWeeklyDraft` parameters to accept `selectedThreads`, `focusNotes`, `focusNotesPushSignal`, and `composerTrace`, and return the same new `WeeklyDraft` properties.

- [ ] **Step 5: Persist extended weekly report metadata**

Modify `src/core/db.ts`.

In the weekly report table creation, add:

```sql
source_thread_ids TEXT NOT NULL DEFAULT '[]',
focus_notes TEXT NOT NULL DEFAULT '',
focus_notes_push_signal INTEGER NOT NULL DEFAULT 0,
composer_trace_json TEXT NOT NULL DEFAULT '{}',
```

In migration setup near existing `ensureColumn("weekly_reports", ...)`, add:

```ts
    this.ensureColumn("weekly_reports", "source_thread_ids", "TEXT NOT NULL DEFAULT '[]'");
    this.ensureColumn("weekly_reports", "focus_notes", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("weekly_reports", "focus_notes_push_signal", "INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("weekly_reports", "composer_trace_json", "TEXT NOT NULL DEFAULT '{}'");
```

In `createWeeklyDraft`, fetch selected threads before calling `buildWeeklyDraft`:

```ts
    const selectedThreads = (input.source_thread_ids ?? [])
      .map((id) => this.getThread(id))
      .filter((thread): thread is Thread => Boolean(thread));
    const draft = buildWeeklyDraft(input, entries, template, selectedThreads);
```

Extend the `INSERT INTO weekly_reports` column list and values with:

```sql
source_thread_ids, focus_notes, focus_notes_push_signal, composer_trace_json
```

and bind:

```ts
        source_thread_ids: JSON.stringify(draft.source_thread_ids),
        focus_notes: draft.focus_notes,
        focus_notes_push_signal: draft.focus_notes_push_signal ? 1 : 0,
        composer_trace_json: JSON.stringify(draft.composer_trace),
```

In weekly report hydration, parse the new fields:

```ts
    source_thread_ids: parseStringArray(row.source_thread_ids),
    focus_notes: row.focus_notes,
    focus_notes_push_signal: Boolean(row.focus_notes_push_signal),
    composer_trace: parseJsonObject(row.composer_trace_json),
```

Use the existing public `getThread(id)` method in `MemoryStore`; it is already available and hydrates through the existing thread path.

- [ ] **Step 6: Run report tests and typecheck**

Run:

```bash
npm test -- src/core/reports.test.ts
npm run typecheck
```

Expected: both PASS.

- [ ] **Step 7: Commit**

```bash
git add src/shared/types.ts src/renderer/types.ts src/core/db.ts src/core/reports.ts src/core/reports.test.ts
git commit -m "feat: persist topic report composer metadata"
```

---

### Task 3: Manual AI Highlight API

**Files:**
- Create: `src/core/topic-report-composer.ts`
- Create: `src/core/topic-report-composer.test.ts`
- Modify: `src/core/server.ts`
- Modify: `src/core/brain.ts`
- Modify: `src/renderer/api.ts`
- Modify: `src/shared/topic-report-composer.ts`

- [ ] **Step 1: Add failing core highlight tests**

Create `src/core/topic-report-composer.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { TopicSignalCandidate } from "../shared/topic-report-composer";
import { applyHighlightResponseJson, buildHighlightFallbackRun, formatHighlightPromptInput } from "./topic-report-composer";

const signals: TopicSignalCandidate[] = [
  {
    id: "thread-1",
    source_kind: "thread",
    source_id: "thread-1",
    type: "badcase",
    title: "Logout risk",
    summary: "SeaTalk app launch may cause logout.",
    updated_at: "2026-05-26T08:00:00.000Z",
    status: "open"
  },
  {
    id: "thread-2",
    source_kind: "thread",
    source_id: "thread-2",
    type: "idea",
    title: "Capture supply layer",
    summary: "Capture sources should feed the product.",
    updated_at: "2026-05-26T07:00:00.000Z",
    status: "open"
  }
];

describe("topic report AI highlight", () => {
  it("formats compact prompt input with previous report context", () => {
    const input = formatHighlightPromptInput({
      topic_name: "Growth",
      signals,
      previous_report_markdown: "Last report emphasized Capture and SeaTalk.",
      topic_knowledge: ["Capture is strategic."]
    });

    expect(input).toContain("Topic: Growth");
    expect(input).toContain("Previous report");
    expect(input).toContain("thread-1");
  });

  it("normalizes valid LLM highlight JSON", () => {
    const run = applyHighlightResponseJson(
      signals,
      "{\"highlights\":[{\"signal_id\":\"thread-2\",\"rank\":1,\"note\":\"Matches current capture strategy.\"}]}",
      { provider: "custom", model: "gpt-test" }
    );

    expect(run.source).toBe("llm");
    expect(run.highlights[0]).toMatchObject({ signal_id: "thread-2", rank: 1 });
  });

  it("falls back when LLM JSON is invalid", () => {
    const run = applyHighlightResponseJson(signals, "not-json", { provider: "custom", model: "gpt-test" });

    expect(run.source).toBe("fallback");
    expect(run.highlights).toHaveLength(2);
    expect(run.reason).toBe("invalid_llm_json");
  });

  it("builds fallback highlights from newest signals", () => {
    const run = buildHighlightFallbackRun(signals, "provider_not_configured");

    expect(run.source).toBe("fallback");
    expect(run.highlights[0]?.signal_id).toBe("thread-1");
    expect(run.highlights[0]?.note.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run failing highlight tests**

Run:

```bash
npm test -- src/core/topic-report-composer.test.ts
```

Expected: FAIL because `src/core/topic-report-composer.ts` does not exist.

- [ ] **Step 3: Add shared API types**

In `src/shared/topic-report-composer.ts`, add these exports below `TopicSignalHighlightRun`:

```ts
export interface TopicReportHighlightInput {
  signal_ids: string[];
  previous_report_id?: string;
}

export interface TopicReportHighlightResponse {
  run: TopicSignalHighlightRun;
  signals: TopicSignalCandidate[];
}
```

In `src/renderer/api.ts`, import these types directly from `../shared/topic-report-composer`.

- [ ] **Step 4: Implement core highlight module**

Create `src/core/topic-report-composer.ts`:

```ts
import { randomUUID } from "crypto";
import type { TopicSignalCandidate, TopicSignalHighlightRun } from "../shared/topic-report-composer";
import { clampHighlightNote } from "../shared/topic-report-composer";

export interface HighlightPromptInput {
  topic_name: string;
  signals: TopicSignalCandidate[];
  previous_report_markdown?: string;
  topic_knowledge?: string[];
}

export function formatHighlightPromptInput(input: HighlightPromptInput): string {
  return [
    `Topic: ${input.topic_name}`,
    "",
    "Previous report:",
    input.previous_report_markdown?.trim() || "No previous report available.",
    "",
    "Topic knowledge:",
    ...(input.topic_knowledge?.length ? input.topic_knowledge.map((item) => `- ${item}`) : ["- No extra knowledge provided."]),
    "",
    "Signals:",
    ...input.signals.map((signal) => `- id=${signal.id}; type=${signal.type}; updated_at=${signal.updated_at}; title=${signal.title}; summary=${signal.summary}`),
    "",
    "Return JSON only: {\"highlights\":[{\"signal_id\":\"thread id\",\"rank\":1,\"note\":\"max 25 words\"}]}."
  ].join("\n");
}

export function applyHighlightResponseJson(
  signals: TopicSignalCandidate[],
  content: string,
  meta: { provider?: string; model?: string } = {}
): TopicSignalHighlightRun {
  try {
    const parsed = JSON.parse(content) as { highlights?: Array<{ signal_id?: unknown; rank?: unknown; note?: unknown }> };
    const validIds = new Set(signals.map((signal) => signal.id));
    const highlights = (parsed.highlights ?? [])
      .filter((item) => typeof item.signal_id === "string" && validIds.has(item.signal_id))
      .map((item, index) => ({
        signal_id: item.signal_id as string,
        rank: typeof item.rank === "number" && Number.isFinite(item.rank) ? Math.max(1, Math.trunc(item.rank)) : index + 1,
        note: clampHighlightNote(typeof item.note === "string" ? item.note : "Potentially relevant for this report.")
      }))
      .sort((a, b) => a.rank - b.rank);

    if (highlights.length === 0) return buildHighlightFallbackRun(signals, "empty_llm_highlights", meta);

    return {
      run_id: randomUUID(),
      created_at: new Date().toISOString(),
      source: "llm",
      provider: meta.provider,
      model: meta.model,
      highlights
    };
  } catch {
    return buildHighlightFallbackRun(signals, "invalid_llm_json", meta);
  }
}

export function buildHighlightFallbackRun(
  signals: TopicSignalCandidate[],
  reason: string,
  meta: { provider?: string; model?: string } = {}
): TopicSignalHighlightRun {
  return {
    run_id: randomUUID(),
    created_at: new Date().toISOString(),
    source: "fallback",
    provider: meta.provider,
    model: meta.model,
    reason,
    highlights: signals.slice(0, 50).map((signal, index) => ({
      signal_id: signal.id,
      rank: index + 1,
      note: clampHighlightNote(`${signal.type} signal to review for this report.`)
    }))
  };
}
```

- [ ] **Step 5: Add API route**

In `src/core/server.ts`, add schema near other Zod schemas:

```ts
const topicReportHighlightSchema = z.object({
  signal_ids: z.array(z.string()).max(50),
  previous_report_id: z.string().optional()
});
```

Add import:

```ts
import { applyTopicSignalHighlights, buildLatestTopicSignals } from "../shared/topic-report-composer";
import { applyHighlightResponseJson, buildHighlightFallbackRun, formatHighlightPromptInput } from "./topic-report-composer";
```

Add route near `/topics`:

```ts
  app.post("/topics/:name/report-highlight", async (request, response, next) => {
    try {
      const input = topicReportHighlightSchema.parse(request.body);
      const topicName = request.params.name;
      const threads = store.listThreads({ limit: 500 });
      const latestSignals = buildLatestTopicSignals(threads, topicName);
      const selectedSignals = input.signal_ids.length
        ? latestSignals.filter((signal) => input.signal_ids.includes(signal.id))
        : latestSignals;
      const previousReport = input.previous_report_id ? store.getWeeklyReport(input.previous_report_id) : undefined;
      const selected = selectChatProvider(store);

      let run = buildHighlightFallbackRun(selectedSignals, selected.reason ?? "provider_not_configured", { provider: selected.provider });

      if (selected.configured && selectedSignals.length > 0) {
        const config = store.getBrainProviderConfig(selected.provider);
        const prompts = store.getBrainPrompts();
        try {
          const result = await runOpenAICompatibleChatCompletion(
            config,
            [
              { role: "system", content: prompts.prompts.weekly_draft.prompt },
              {
                role: "user",
                content: formatHighlightPromptInput({
                  topic_name: topicName,
                  signals: selectedSignals,
                  previous_report_markdown: previousReport?.content_markdown || previousReport?.draft_markdown
                })
              }
            ],
            { timeoutMs: 25_000 }
          );
          run = applyHighlightResponseJson(selectedSignals, result.content, { provider: config.provider, model: result.model });
        } catch (error) {
          run = buildHighlightFallbackRun(selectedSignals, error instanceof Error ? error.message : "highlight_failed", { provider: selected.provider });
        }
      }

      response.json({
        run,
        signals: applyTopicSignalHighlights(latestSignals, run)
      });
    } catch (error) {
      next(error);
    }
  });
```

- [ ] **Step 6: Update default weekly draft prompt**

In `src/core/brain.ts`, replace the `weekly_draft.prompt` text with:

```ts
    prompt: [
      "你是 SPA Brain 的 Topic 周报草稿助手。",
      "用户会显式选择本次周报要引用的 signals，并写 report focus notes；这些用户选择比自动推断更重要。",
      "请尽力遵循当前 Topic 的 member report template；没有素材支撑的段落不要编造结果、指标、owner 或决策。",
      "如果素材不足，用简短、可人工编辑的占位句表达需要补充，不要把想法写成已完成事实。",
      "当用于 AI highlight 时，只输出 JSON：{\"highlights\":[{\"signal_id\":\"\",\"rank\":1,\"note\":\"25 words max\"}]}。不要自动勾选、不要触发 push。"
    ].join("\n")
```

- [ ] **Step 7: Add renderer API client**

In `src/renderer/api.ts`, add:

```ts
import type { TopicReportHighlightInput, TopicReportHighlightResponse } from "../shared/topic-report-composer";
```

Then add:

```ts
export async function highlightTopicReportSignals(topicName: string, input: TopicReportHighlightInput): Promise<TopicReportHighlightResponse> {
  return apiSend(`/topics/${encodeURIComponent(topicName)}/report-highlight`, "POST", input);
}
```

- [ ] **Step 8: Run highlight tests and typecheck**

Run:

```bash
npm test -- src/core/topic-report-composer.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/core/topic-report-composer.ts src/core/topic-report-composer.test.ts src/core/server.ts src/core/brain.ts src/renderer/api.ts src/shared/topic-report-composer.ts
git commit -m "feat: add topic report AI highlight"
```

---

### Task 4: Renderer Topic Report Composer UI

**Files:**
- Create: `src/renderer/features/topics/topic-report-composer.tsx`
- Modify: `src/renderer/features/topics/topic-workspace.tsx`
- Modify: `src/renderer/features/topics/index.ts`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Write a renderer component smoke test**

Create `src/renderer/features/topics/topic-report-composer.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Project, Thread, WeeklyReport, WeeklyTemplate } from "../../types";
import { TopicReportComposer } from "./topic-report-composer";

function project(): Project {
  return {
    id: "project-1",
    created_at: "2026-05-26T00:00:00.000Z",
    updated_at: "2026-05-26T00:00:00.000Z",
    name: "Growth",
    description: "",
    kind: "project",
    status: "active"
  };
}

function thread(id: string, title: string): Thread {
  return {
    id,
    created_at: "2026-05-26T00:00:00.000Z",
    updated_at: "2026-05-26T00:00:00.000Z",
    type: "idea",
    title,
    description: `${title} description`,
    problem: "",
    question: "",
    answer: "",
    status: "open",
    meta: {},
    knowledge_tags: [],
    classification_tags: ["Growth"]
  };
}

describe("TopicReportComposer", () => {
  it("renders latest signal lane, focus notes, and draft actions", async () => {
    const onGenerate = vi.fn();

    render(
      <TopicReportComposer
        project={project()}
        threads={[thread("thread-1", "Capture supply layer")]}
        reports={[] as WeeklyReport[]}
        reportsLoading={false}
        templates={[] as WeeklyTemplate[]}
        disabled={false}
        onGenerateDraft={onGenerate}
        onReportsChange={vi.fn()}
      />
    );

    expect(screen.getByText("Latest 50 Signals")).toBeInTheDocument();
    expect(screen.getByText("Capture supply layer")).toBeInTheDocument();
    expect(screen.getByText("Report focus notes")).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText(/Capture supply layer/i));
    await userEvent.type(screen.getByLabelText("Report focus notes"), "Emphasize Capture as supply layer.");
    await userEvent.click(screen.getByRole("button", { name: "Generate draft" }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        source_thread_ids: ["thread-1"],
        focus_notes: "Emphasize Capture as supply layer."
      })
    );
  });
});
```

- [ ] **Step 2: Run failing renderer test**

Run:

```bash
npm test -- src/renderer/features/topics/topic-report-composer.test.tsx
```

Expected: FAIL because `TopicReportComposer` does not exist.

- [ ] **Step 3: Create composer component**

Create `src/renderer/features/topics/topic-report-composer.tsx`:

```tsx
import { Loader2, Wand2 } from "lucide-react";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import type { Project, Thread, WeeklyDraftInput, WeeklyReport, WeeklyTemplate } from "../../types";
import {
  applyTopicSignalHighlights,
  buildLatestTopicSignals,
  paginateTopicSignals,
  type TopicSignalHighlightRun
} from "../../../shared/topic-report-composer";
import { formatShortDate } from "../../utils/display";

export function TopicReportComposer({
  project,
  threads,
  reports,
  reportsLoading,
  templates,
  disabled,
  onGenerateDraft,
  onHighlight,
  onReportsChange
}: {
  project: Project;
  threads: Thread[];
  reports: WeeklyReport[];
  reportsLoading: boolean;
  templates: WeeklyTemplate[];
  disabled: boolean;
  onGenerateDraft: (input: WeeklyDraftInput) => Promise<void> | void;
  onHighlight?: (signalIds: string[]) => Promise<TopicSignalHighlightRun | undefined>;
  onReportsChange: Dispatch<SetStateAction<WeeklyReport[]>>;
}) {
  const [page, setPage] = useState(1);
  const [selectedSignalIds, setSelectedSignalIds] = useState<string[]>([]);
  const [focusNotes, setFocusNotes] = useState("");
  const [focusNotesPushSignal, setFocusNotesPushSignal] = useState(false);
  const [highlightRun, setHighlightRun] = useState<TopicSignalHighlightRun | undefined>();
  const [busy, setBusy] = useState<"highlight" | "generate" | undefined>();

  const baseSignals = useMemo(() => buildLatestTopicSignals(threads, project.name), [project.name, threads]);
  const visibleSignals = useMemo(() => applyTopicSignalHighlights(baseSignals, highlightRun), [baseSignals, highlightRun]);
  const signalPage = useMemo(() => paginateTopicSignals(visibleSignals, page), [page, visibleSignals]);
  const selectedTemplate = templates[0];

  function toggleSignal(id: string) {
    setSelectedSignalIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function runHighlight() {
    if (!onHighlight) return;
    setBusy("highlight");
    try {
      setHighlightRun(await onHighlight(baseSignals.map((signal) => signal.id)));
      setPage(1);
    } finally {
      setBusy(undefined);
    }
  }

  async function generateDraft() {
    setBusy("generate");
    try {
      await onGenerateDraft({
        projects: [project.name],
        template_id: selectedTemplate?.id,
        source_thread_ids: selectedSignalIds,
        focus_notes: focusNotes,
        focus_notes_push_signal: focusNotesPushSignal,
        composer_trace: {
          selected_signal_ids: selectedSignalIds,
          focus_notes_push_signal: focusNotesPushSignal,
          ai_highlight_run_id: highlightRun?.run_id,
          ai_highlight_source: highlightRun?.source
        }
      });
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <section className="topic-report-composer">
      <aside className="topic-signal-lane">
        <div className="section-head-row">
          <div>
            <span className="type-pill type-note">Latest 50 Signals</span>
            <h3>Page {signalPage.page} / {signalPage.page_count}</h3>
          </div>
          <button className="mini-button" disabled={disabled || busy === "highlight"} type="button" onClick={() => void runHighlight()}>
            {busy === "highlight" ? <Loader2 size={14} className="spin" /> : <Wand2 size={14} />}
            <span>AI highlight</span>
          </button>
        </div>
        <p className="form-helper">Sorted by time. Showing 10 per page.</p>
        <div className="topic-signal-list">
          {signalPage.items.map((signal) => (
            <label className="topic-signal-card" key={signal.id}>
              <input checked={selectedSignalIds.includes(signal.id)} type="checkbox" onChange={() => toggleSignal(signal.id)} />
              <span>
                <strong>{signal.title}</strong>
                <small>{signal.type} · {formatShortDate(signal.updated_at)}</small>
                <em>{signal.summary}</em>
                {signal.highlight_note ? <b>{signal.highlight_note}</b> : null}
              </span>
            </label>
          ))}
          {signalPage.items.length === 0 ? <div className="compact-empty">No signals for this Topic yet.</div> : null}
        </div>
        <div className="topic-signal-pagination">
          <button className="mini-button" disabled={signalPage.page <= 1} type="button" onClick={() => setPage((current) => Math.max(1, current - 1))}>Prev</button>
          <span>{signalPage.items.length} / {signalPage.total}</span>
          <button className="mini-button" disabled={signalPage.page >= signalPage.page_count} type="button" onClick={() => setPage((current) => current + 1)}>Next</button>
        </div>
      </aside>

      <main className="topic-report-editor">
        <label className="report-focus-notes">
          <span>Report focus notes</span>
          <textarea
            aria-label="Report focus notes"
            value={focusNotes}
            onChange={(event) => setFocusNotes(event.target.value)}
            placeholder="Write the points you want this report to express."
          />
        </label>
        <label className="compact-checkbox">
          <input checked={focusNotesPushSignal} type="checkbox" onChange={(event) => setFocusNotesPushSignal(event.target.checked)} />
          <span>Also push this as signal</span>
        </label>
        <section className="weekly-editor topic-report-draft-editor">
          <div className="section-head-row">
            <div>
              <span className="type-pill type-decision">AI + Human Co-editor</span>
              <h3>Topic report draft</h3>
            </div>
            <button className="primary-button" disabled={disabled || busy === "generate"} type="button" onClick={() => void generateDraft()}>
              {busy === "generate" ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
              <span>Generate draft</span>
            </button>
          </div>
          <div className="compact-empty">
            Generate a draft from selected signals, report focus notes, and the synced member report template.
          </div>
        </section>
      </main>
    </section>
  );
}
```

The `reports`, `reportsLoading`, and `onReportsChange` props are intentionally accepted now so the component can absorb the existing editor in the next step without changing call sites again.

- [ ] **Step 4: Wire Reports tab to composer**

In `src/renderer/features/topics/topic-workspace.tsx`:

- Import `TopicReportComposer`.
- In the Reports tab, pass `projectThreads`, `reports`, `reportsLoading`, templates, and callbacks.
- Keep `templates` loading inside the existing `ProjectReportsPanel` for this task and render `TopicReportComposer` inside that panel after templates are loaded.
- Keep the old `ProjectReportsPanel` code available only until the composer fully handles save/edit; do not render the permanent `push-readiness-panel` in the normal composer.

Use this adapter inside `ProjectReportsPanel` as the first V0 replacement:

```tsx
<TopicReportComposer
  project={project}
  threads={projectThreads}
  reports={reports}
  reportsLoading={reportsLoading}
  templates={templates}
  disabled={Boolean(busy)}
  onReportsChange={onReportsChange}
  onHighlight={async (signalIds) => {
    const result = await highlightTopicReportSignals(project.name, { signal_ids: signalIds, previous_report_id: selectedReportId });
    return result.run;
  }}
  onGenerateDraft={async (input) => {
    const report = await createWeeklyDraft({
      ...input,
      weekStart,
      knowledgeFrom,
      knowledgeTo,
      template_id: input.template_id || selectedTemplateId || undefined
    });
    onReportsChange((current) => upsertWeeklyReport(current, report));
    setSelectedReportId(report.id);
  }}
/>
```

- [ ] **Step 5: Add CSS**

Append to `src/renderer/styles.css`:

```css
.topic-report-composer {
  display: grid;
  grid-template-columns: minmax(280px, 0.92fr) minmax(520px, 2.08fr);
  gap: 18px;
  align-items: start;
}

.topic-signal-lane,
.topic-report-editor {
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  padding: 16px;
}

.topic-signal-list {
  display: grid;
  gap: 10px;
  margin-top: 12px;
}

.topic-signal-card {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 10px;
  align-items: start;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-muted);
}

.topic-signal-card span {
  display: grid;
  gap: 3px;
}

.topic-signal-card small {
  color: var(--muted);
}

.topic-signal-card em {
  color: var(--text-soft);
  font-style: normal;
}

.topic-signal-card b {
  color: var(--accent);
  font-weight: 700;
}

.topic-signal-pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}

.report-focus-notes textarea {
  min-height: 120px;
  resize: vertical;
}

.compact-checkbox {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0 14px;
  color: var(--muted);
}

@media (max-width: 980px) {
  .topic-report-composer {
    grid-template-columns: 1fr;
  }
}
```

If a CSS variable name does not exist, use the closest existing variable from `styles.css` rather than adding a new theme system.

- [ ] **Step 6: Run renderer test and typecheck**

Run:

```bash
npm test -- src/renderer/features/topics/topic-report-composer.test.tsx
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/renderer/features/topics/topic-report-composer.tsx src/renderer/features/topics/topic-report-composer.test.tsx src/renderer/features/topics/topic-workspace.tsx src/renderer/features/topics/index.ts src/renderer/styles.css
git commit -m "feat: add topic report composer UI"
```

---

### Task 5: Submit-Time Checks

**Files:**
- Create: `src/renderer/features/topics/topic-report-submit-checks.ts`
- Create: `src/renderer/features/topics/topic-report-submit-checks.test.ts`
- Modify: `src/renderer/features/topics/topic-report-composer.tsx`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Write failing submit-check tests**

Create `src/renderer/features/topics/topic-report-submit-checks.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildTopicReportSubmitChecks } from "./topic-report-submit-checks";

describe("topic report submit checks", () => {
  it("blocks submit when there are no selected signals and no focus notes", () => {
    const checks = buildTopicReportSubmitChecks({
      selected_signal_ids: [],
      focus_notes: "",
      focus_notes_push_signal: false,
      has_template: true,
      push_requested: false,
      has_push_route: false
    });

    expect(checks).toContainEqual(
      expect.objectContaining({ code: "empty_source_set", level: "blocking" })
    );
  });

  it("warns when pushing without route", () => {
    const checks = buildTopicReportSubmitChecks({
      selected_signal_ids: ["thread-1"],
      focus_notes: "",
      focus_notes_push_signal: false,
      has_template: true,
      push_requested: true,
      has_push_route: false
    });

    expect(checks).toContainEqual(
      expect.objectContaining({ code: "missing_push_route", level: "blocking" })
    );
  });

  it("warns when no template is available but allows local draft save", () => {
    const checks = buildTopicReportSubmitChecks({
      selected_signal_ids: ["thread-1"],
      focus_notes: "Focus",
      focus_notes_push_signal: false,
      has_template: false,
      push_requested: false,
      has_push_route: false
    });

    expect(checks).toContainEqual(
      expect.objectContaining({ code: "missing_template", level: "warning" })
    );
  });
});
```

- [ ] **Step 2: Run failing submit-check tests**

Run:

```bash
npm test -- src/renderer/features/topics/topic-report-submit-checks.test.ts
```

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement submit-check module**

Create `src/renderer/features/topics/topic-report-submit-checks.ts`:

```ts
export type TopicReportSubmitCheckLevel = "warning" | "blocking";

export interface TopicReportSubmitCheck {
  code: "empty_source_set" | "missing_template" | "missing_push_route" | "focus_note_signal_confirmation";
  level: TopicReportSubmitCheckLevel;
  message: string;
}

export interface TopicReportSubmitCheckInput {
  selected_signal_ids: string[];
  focus_notes: string;
  focus_notes_push_signal: boolean;
  has_template: boolean;
  push_requested: boolean;
  has_push_route: boolean;
}

export function buildTopicReportSubmitChecks(input: TopicReportSubmitCheckInput): TopicReportSubmitCheck[] {
  const checks: TopicReportSubmitCheck[] = [];
  const hasFocusNotes = input.focus_notes.trim().length > 0;

  if (input.selected_signal_ids.length === 0 && !hasFocusNotes) {
    checks.push({
      code: "empty_source_set",
      level: "blocking",
      message: "Select at least one signal or write report focus notes before generating/submitting a report."
    });
  }

  if (!input.has_template) {
    checks.push({
      code: "missing_template",
      level: "warning",
      message: "No synced report template is selected. SPA can save a local draft, but the report may not match the Merge Portal format."
    });
  }

  if (input.push_requested && !input.has_push_route) {
    checks.push({
      code: "missing_push_route",
      level: "blocking",
      message: "Configure a Merge Portal push route before pushing report material or signals."
    });
  }

  if (input.push_requested && input.focus_notes_push_signal && hasFocusNotes) {
    checks.push({
      code: "focus_note_signal_confirmation",
      level: "warning",
      message: "Report focus notes are marked as a signal. Review wording and privacy before pushing."
    });
  }

  return checks;
}
```

- [ ] **Step 4: Wire checks into composer**

In `TopicReportComposer`, add:

```tsx
import { buildTopicReportSubmitChecks, type TopicReportSubmitCheck } from "./topic-report-submit-checks";
```

Add state:

```tsx
  const [submitChecks, setSubmitChecks] = useState<TopicReportSubmitCheck[]>([]);
```

Before `generateDraft`, compute local checks:

```tsx
  const checks = buildTopicReportSubmitChecks({
    selected_signal_ids: selectedSignalIds,
    focus_notes: focusNotes,
    focus_notes_push_signal: focusNotesPushSignal,
    has_template: Boolean(selectedTemplate),
    push_requested: false,
    has_push_route: false
  });
  setSubmitChecks(checks);
  if (checks.some((check) => check.level === "blocking")) return;
```

Render checks above the editor:

```tsx
        {submitChecks.length > 0 ? (
          <div className="topic-submit-checks">
            {submitChecks.map((check) => (
              <div className={`topic-submit-check ${check.level}`} key={check.code}>
                <strong>{check.level === "blocking" ? "Blocked" : "Check"}</strong>
                <span>{check.message}</span>
              </div>
            ))}
          </div>
        ) : null}
```

This V0 check display appears only after action, not as a permanent rail.

- [ ] **Step 5: Add check styles**

Append to `src/renderer/styles.css`:

```css
.topic-submit-checks {
  display: grid;
  gap: 8px;
  margin: 10px 0;
}

.topic-submit-check {
  display: grid;
  gap: 2px;
  border-radius: 12px;
  padding: 10px 12px;
  border: 1px solid var(--border);
}

.topic-submit-check.warning {
  background: #fff8e6;
  border-color: #e0a500;
}

.topic-submit-check.blocking {
  background: #fff1f1;
  border-color: #d95c5c;
}
```

- [ ] **Step 6: Run submit-check and renderer tests**

Run:

```bash
npm test -- src/renderer/features/topics/topic-report-submit-checks.test.ts src/renderer/features/topics/topic-report-composer.test.tsx
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/renderer/features/topics/topic-report-submit-checks.ts src/renderer/features/topics/topic-report-submit-checks.test.ts src/renderer/features/topics/topic-report-composer.tsx src/renderer/styles.css
git commit -m "feat: add topic report submit checks"
```

---

### Task 6: Integration Verification And PRD Sync

**Files:**
- Modify if behavior changed: `prd/requirements.md`
- Modify if prompt behavior changed: `prd/brain-prompts.md`
- Modify if product decisions changed: `prd/change-log.md`

- [ ] **Step 1: Run focused tests**

Run:

```bash
npm test -- src/shared/topic-report-composer.test.ts src/core/topic-report-composer.test.ts src/core/reports.test.ts src/renderer/features/topics/topic-report-submit-checks.test.ts src/renderer/features/topics/topic-report-composer.test.tsx
```

Expected: PASS.

- [ ] **Step 2: Run full test suite**

Run:

```bash
npm test
```

Expected: PASS.

- [ ] **Step 3: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 4: Run shell architecture guard**

Run:

```bash
npm run shell:guard
```

Expected: PASS. This confirms no accidental Electron shell work was introduced.

- [ ] **Step 5: Manual SPA check**

Start the Wails/Vite path used by the current workspace. If already running, reload the app.

Check:

- Open a Topic.
- Open Reports.
- Confirm left lane says `Latest 50 Signals`.
- Confirm at most 10 signals are shown on page 1.
- Click `AI highlight`; confirm short notes appear without auto-checking boxes.
- Check one signal.
- Write report focus notes.
- Click `Generate draft`.
- Confirm a weekly report draft is created and selected.
- Confirm no permanent readiness rail is visible.
- Click Generate with no signal and no notes; confirm a blocking compact check appears.

- [ ] **Step 6: Update PRD only if implementation diverged**

If implementation changed the approved behavior, update the relevant PRD section in:

```bash
prd/requirements.md
prd/brain-prompts.md
prd/change-log.md
```

If no behavior changed, do not edit PRD files.

- [ ] **Step 7: Final commit if PRD/manual-fix changes exist**

If Step 6 or manual fixes created changes:

```bash
git add prd/requirements.md prd/brain-prompts.md prd/change-log.md src
git commit -m "chore: verify topic report composer"
```

If there are no changes, do not create an empty commit.
