# Topic Domain Knowledge Repo Design

Date: 2026-05-26
Status: approved design draft
Scope: Merge Portal, Topic reporting, Domain knowledge persistence, SPA knowledge sync

## Goal

Topic work should continuously produce durable Domain knowledge. Weekly reports and reviewed knowledge distillation should accumulate in a Domain-level Git repository, and member SPA clients should be able to sync that repository so their local AI behavior becomes more informed over time.

The design intentionally stays simple for V0:

- Merge Portal DB owns workflow state, drafts, proposals, source material, review decisions, and audit records.
- A Domain Git repository owns published knowledge artifacts.
- SPA syncs Git files directly with simple directory filtering, rather than using a complex Memory Index API.
- Git submission runs asynchronously and is not on the foreground success path.
- Knowledge distillation is manually triggered by a PIC, not periodically run by AI in the background.

## Non-Goals

V0 does not build:

- AI periodic scanning or automatic knowledge generation.
- A Memory Index API, semantic index, vector store, or knowledge graph.
- PR-based Git review.
- Complex rollback UI.
- Automatic line-manager reminders or offline workflow tracking.
- Raw signal storage in Git.
- Draft/proposal/raw push storage in Git.
- Fine-grained file-level permission inside Merge Portal.
- Shared code asset management inside the Domain knowledge repo.

## Core Decisions

### Dual-Layer Storage

Use a dual-layer model:

- **Merge Portal DB**: workflow layer. Stores Topic reports, signals, feedback, route-key identity, proposal state, draft reports, publish status, knowledge distillation sessions, and Git submit task state.
- **Domain Git repo**: published knowledge layer. Stores only approved weekly reports and reviewed knowledge artifacts.

Git is not a raw work dump. It is a durable, readable knowledge substrate.

### One Domain, One Knowledge Repo

Each Domain owns one Git repository. The repository is for Topic product knowledge only. It does not contain broader application code, source-code assets, or unreviewed private working material.

Recommended repository naming:

```txt
topic-knowledge-<product-line>-<domain-key>
```

Example:

```txt
topic-knowledge-shopeepay-payment-processing
```

GitLab controls repo access. Product line members can read according to GitLab permissions. Merge Portal should not invent an additional file-level permission model for V0.

### Topic Directory Structure

Topic and subtopic structure maps to directories inside the Domain repo:

```txt
domain-knowledge-repo/
  index.md
  domain-memory/
    current.md
    ai-memory.json
    review-log.md
    snapshot-manifest.json
  topics/
    payment-processing/
      index.md
      current/
        memory.md
        ai-memory.json
        snapshot-manifest.json
      history/
        2026-W21/
          report.md
          report-manifest.json
      subtopics/
        refund-risk/
          index.md
          current/
            memory.md
            ai-memory.json
            snapshot-manifest.json
          history/
            2026-W21/
              report.md
              report-manifest.json
  weekly-index/
    2026-W21.md
  archive/
    2025/
```

`index.md` at repo root explains the Domain, Topic tree, directory rules, archive rules, and how agents or engineers should consume the repo.

`domain-memory/` contains Domain-level shared memory. Domain memory is not an automatic roll-up. It is created only after a Topic PIC nominates knowledge or after a Domain PIC reviews a knowledge candidate and approves it.

`topics/<topic>/current/` contains the latest reviewed Topic memory. It is the lightweight context used by SPA and Merge Portal when preparing future reports or distillation.

`topics/<topic>/history/<period>/` contains weekly reports. V0 puts weekly reports in Git; it does not put raw signals in Git.

`weekly-index/<period>.md` gives a Domain-wide weekly navigation page.

`archive/` stores older history by time. V0 uses time-based archive, not a complex Topic lifecycle archive. Current memory stays in place.

## Weekly Report Publish

Weekly report publish is the high-frequency durability path.

### Foreground Success

When a Topic PIC publishes a weekly report, foreground success means:

- Merge Portal DB records the report as published.
- The report is visible in Merge Portal's report surface.
- A Git submit task is enqueued.

Git commit success is not required for the publish action to succeed in the UI.

### Async Git Submit

After publish, Merge Portal enqueues a Git submit task. The task writes report artifacts to the Domain repo and commits directly to `main`.

Report files:

```txt
topics/<topic>/history/<period>/report.md
topics/<topic>/history/<period>/report-manifest.json
weekly-index/<period>.md
```

Signals, drafts, proposals, raw pushes, and local SPA private material do not enter Git.

Commit message examples:

```txt
publish(report): payment-processing 2026-W21
archive: move snapshots before 2025-W01
```

Commit body should include:

- requested_by
- Merge Portal report id
- Topic key
- Domain key
- period
- source refs
- audit task id

## Git Submit Task And Audit Log

Git submission is a background queue. The queue is visible through Audit Log rather than hidden as an implementation detail.

Task shape:

```ts
type GitSubmitTask = {
  id: string;
  product_line_key: string;
  domain_key: string;
  topic_key?: string;
  task_type:
    | "git_submit_report"
    | "git_submit_topic_memory"
    | "git_submit_domain_memory"
    | "git_archive_old_snapshots";
  status: "queued" | "running" | "success" | "failed";
  target_repo: string;
  target_paths: string[];
  source_object_type: string;
  source_object_id: string;
  source_revision_id?: string;
  requested_by: string;
  requested_at: string;
  started_at?: string;
  finished_at?: string;
  commit_hash?: string;
  error_code?: string;
  error_message?: string;
};
```

Audit Log should show:

- task type
- status
- Topic / Domain
- target paths
- commit hash if successful
- error reason if failed
- retry action for failed tasks

If Git submission fails, the report remains published in Portal. PICs can retry the Git submit task. If published knowledge is wrong, correction is done by editing in Portal and publishing a new version. Git history and audit log provide traceability; V0 does not need a complex rollback UI.

## Knowledge Distillation

Knowledge distillation is intentionally human-triggered.

### Trigger

After weekly report publish, Merge Portal shows a light prompt:

```txt
This report is published. You can also run knowledge distillation for this Topic.
```

The prompt links to `Start knowledge distillation`.

No AI background scan runs automatically. No periodic AI task generates candidates.

### Topic PIC Flow

When the Topic PIC starts distillation:

1. Merge Portal creates a distillation session.
2. AI scans current Portal DB material for that Topic:
   - reports
   - signals
   - feedback
   - merge usage links
   - existing Topic current memory
3. AI generates knowledge experience cards.
4. PIC reviews and edits cards.
5. PIC can reject, merge, approve as Topic memory, or nominate as Domain memory candidate.
6. Approved Topic memory enqueues `git_submit_topic_memory`.
7. Domain candidate enters Domain PIC review.

### Knowledge Experience Card

Card fields:

```ts
type KnowledgeExperienceCard = {
  id: string;
  title: string;
  scope: "topic_memory" | "domain_candidate";
  summary: string;
  reusable_lesson: string;
  evidence_refs: Array<{
    source_type: "report" | "signal" | "feedback" | "usage_link" | "memory";
    source_id: string;
    source_revision_id?: string;
    quote_or_summary: string;
  }>;
  confidence: "low" | "medium" | "high";
  conflicts_or_open_questions: string[];
  suggested_target_path: string;
};
```

PIC actions:

- edit card
- merge cards
- reject
- approve as Topic memory
- nominate to Domain memory

### AI Prompt/Skill Configuration

The distillation generator should have its own configurable skill/prompt. It should be debuggable separately from weekly report generation.

The prompt must require:

- evidence refs for each card
- clear separation between fact, inference, and recommendation
- no invented Topic names or business facts
- explicit confidence
- surfaced conflicts and open questions
- no direct Git write without PIC approval

## Domain PIC Knowledge Audit

Domain PIC gets a dedicated Knowledge Audit page.

The page does not trigger AI scans automatically. It summarizes knowledge operations and stale Topic signals.

V0 contents:

- Topic list with last knowledge distillation date.
- Distillation sessions and card outcomes.
- Domain memory candidates pending review.
- Git submit tasks related to memory.
- Warning icon when an ongoing Topic has no knowledge distillation for more than 30 days.

The warning is informational. The product does not design offline reminder workflow. Domain PIC can handle follow-up outside Merge Portal.

Domain PIC can approve Domain memory candidates. Approved candidates enqueue `git_submit_domain_memory`.

## SPA Sync

SPA sync should stay simple. It syncs Domain Git repo files directly and applies directory filtering.

Default sync includes:

- `domain-memory/`
- `topics/<ongoing-topic>/current/`
- recent `topics/<ongoing-topic>/history/`
- recent `weekly-index/` if useful

Default sync excludes:

- `archive/`
- completed/inactive Topic directories
- old history beyond the retained window
- raw signals, because raw signals are not in Git

SPA can clone/pull the repo or use a lightweight downloader. V0 does not need Memory Index API, server-side incremental query, or semantic retrieval service.

When SPA ingests synced files into local memory, it should preserve minimal provenance:

```txt
source_scope = domain_git_repo
repo_url
git_commit
file_path
synced_at
product_line_key
domain_key
topic_key optional
```

Current memory may upsert locally by stable memory id. Historical weekly reports are append-only local history.

## Archive Policy

V0 uses time-based archive.

Recommended default:

- active history keeps recent N weeks, for example 26 weeks.
- older report history moves to `archive/<year>/...`.
- `current/` memory stays active.
- `domain-memory/current.md` stays active.

Archive runs through the same Git submit queue and audit log.

## User Experience Surfaces

### Topic PIC

- Publish report.
- See non-blocking Git sync status.
- Start knowledge distillation from post-publish prompt.
- Review knowledge experience cards.
- Approve Topic memory or nominate Domain memory.

### Domain PIC

- Configure/read Domain Git repo location.
- Review Knowledge Audit page.
- See Topics stale for more than 30 days.
- Review Domain memory candidates.
- Retry failed Git submit tasks.

### Member SPA

- Sync Domain knowledge repo.
- Ingest Domain memory and report history into local SPA memory with provenance.
- Use the synced knowledge during report drafting, idea/badcase compile, and Topic work preparation.

### Engineer Or Agent

- Clone or submodule the Domain knowledge repo.
- Read `index.md` to understand structure.
- Use published knowledge as context for code, analysis, or agent work.

## Success Criteria

V0 succeeds if:

- PIC-published weekly reports are asynchronously committed to the Domain Git repo.
- Git submit task state is visible in Audit Log.
- Topic PICs can manually run knowledge distillation after report publish.
- Knowledge candidates are reviewable and editable before entering Git.
- Domain PIC can see distillation history and stale Topic warnings.
- SPA can sync Domain repo files with simple filtering.
- Synced Domain knowledge improves SPA report/idea/badcase preparation without requiring a complex central memory service.

## Open Implementation Notes

Implementation should start with the smallest usable slice:

1. Domain repo metadata on Domain settings.
2. Git submit task model and audit log.
3. Weekly report publish enqueues async Git submit.
4. Post-publish "Start knowledge distillation" prompt.
5. Knowledge experience card draft/review UI.
6. Topic memory Git submit.
7. Domain PIC Knowledge Audit page.
8. SPA repo sync prototype with simple directory filters.

Each slice should preserve the V0 simplification: no automatic AI scan, no Memory Index API, no raw signal Git export.
