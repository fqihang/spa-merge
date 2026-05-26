# Doc Import Skill Design

Date: 2026-05-26
Status: approved design, pending user review
Scope: SPA Inbox, Brain Skills, document import, Lead split proposals

## Context

The current Topic reporting and Merge Portal direction assumes users can turn work signals into reports, feedback, metrics, and reusable Topic memory. The adoption risk is that people already keep their own documents, especially weekly reports and analysis drafts, and they may resist a new writing surface.

The V0 strategy is to avoid fighting that habit. SPA should accept an existing offline document first, then turn the document into reviewable work assets inside Inbox. Google Docs can wait because account and permission handling adds avoidable friction. The first implementation target is local Word `.docx` import.

## Product Goal

Let a user import an existing document and see SPA decompose it into useful work signals without flooding the Inbox list or taking irreversible action.

The aha moment is:

> I can keep writing in my normal document, and SPA can turn that document into traceable Leads, Ideas, Badcases, Goodcases, Follow-ups, Insights, and Topic report source material when I approve it.

## Chosen Approach

Use **Word Doc Intake -> Parent Lead -> Split Proposals -> Inbox Review**.

The Inbox list receives exactly one parent Lead for the imported document. The extracted child candidates are not immediately flat Inbox items. They live inside the parent Lead detail as split proposals until the user confirms or materializes them.

This keeps the Inbox calm while still making the document's hidden work assets visible.

## Skill Pipeline

Doc import is a three-skill pipeline, not one large prompt.

### 1. Document Parse Skill

Purpose: convert a source file into a stable structured text packet.

V0 supports local `.docx` files. Later adapters can support PDF, Markdown, HTML, Google Doc export files, or web articles.

Responsibilities:

- Extract title, headings, paragraphs, table text, and lightweight style or heading hierarchy.
- Assign stable local paragraph ids and source positions where available.
- Preserve file name, file reference, import time, parser adapter, parser warnings, and extraction limits.
- Return a `DocumentTextPacket`.

Non-responsibilities:

- It does not classify business meaning.
- It does not create child Leads or artifacts.
- It does not invent missing text when parsing is incomplete.

### 2. Document Split Skill

Purpose: understand the parsed document and propose work-asset candidates.

It uses the `DocumentTextPacket` plus SPA product context: existing Topics, report templates, artifact taxonomy, Metric concepts, Merge Portal concepts, and current user instructions.

Responsibilities:

- Identify sections or passages that look like progress, problem, risk, idea, badcase, goodcase, metric clue, next plan, insight, or report-only context.
- Suggest existing Topic or subtopic matches only from supplied Topic context.
- Suggest a target type for each candidate without materializing it.
- Explain why each candidate was split out.
- Preserve source paragraph ids for each proposal.

Output: `SplitProposal[]`.

Non-responsibilities:

- It does not create artifacts.
- It does not create new Topics.
- It does not push to Merge Portal.

### 3. Inbox Compile / Materialization Skill

Purpose: reuse the existing Inbox Compile capability to turn selected split proposals into official child Leads or artifacts.

Responsibilities:

- Accept one or more user-selected split proposals.
- Create formal child Leads when the user chooses "Confirm as Lead".
- Materialize Idea, Badcase, Goodcase, Follow-up, or Insight artifacts when the user chooses "Compile to artifact".
- Preserve `parent_lead_id`, `split_proposal_id`, source document provenance, and source paragraph ids.
- Record correction feedback when the user edits a proposal before compile.

Non-responsibilities:

- It does not parse documents.
- It does not rerun document splitting unless the user asks.

## Inbox Detail Experience

The parent Lead detail becomes a lightweight document decomposition workbench.

### Source Summary

Shows:

- File name.
- Import time.
- Source type, starting with `docx`.
- Parse status.
- Split status.
- Suggested document type, such as personal weekly, topic analysis, PIC summary, proposal draft, or unknown.
- Topic candidates, if any.
- Links to created child Leads or artifacts.

### Parse Result

Shows a compact extraction summary by default. The user can expand parsed headings, paragraph snippets, and table text if needed.

Warnings are visible when parsing is partial, truncated, or table-heavy.

### Split Proposals

The main area lists proposed child signals. Each row/card shows:

- Proposal title.
- Short summary.
- Suggested target type.
- Suggested Topic.
- Source paragraph references.
- Confidence.
- Reason.
- Current state.

Actions:

- Ignore.
- Edit proposal.
- Confirm as Lead.
- Compile to artifact.
- Batch confirm selected as Leads.
- Batch compile selected.
- Retry split.

Low-confidence proposals are not selected by default for batch actions.

## State Model

Parent Lead states:

```text
importing -> parsed -> split_ready -> partially_processed -> processed
             |          |
             parse_failed split_failed
```

Split proposal states:

```text
proposed -> confirmed_lead
         -> materialized_artifact
         -> ignored
         -> superseded
```

## Data Contracts

Suggested parent Lead metadata:

```ts
type DocumentImportMetadata = {
  source_type: "docx" | "pdf" | "markdown" | "html" | "google_doc_export";
  filename: string;
  local_file_ref?: string;
  imported_at: string;
  parse_skill_id: string;
  split_skill_id?: string;
  parse_status: "pending" | "parsed" | "failed";
  split_status: "not_started" | "ready" | "failed";
  parser_adapter: string;
  warnings: string[];
};
```

Suggested parse output:

```ts
type DocumentTextPacket = {
  document_id: string;
  title: string;
  source_type: string;
  blocks: Array<{
    block_id: string;
    kind: "heading" | "paragraph" | "table" | "list" | "unknown";
    text: string;
    heading_level?: number;
    source_position?: string;
  }>;
  warnings: string[];
};
```

Suggested split proposal:

```ts
type SplitProposal = {
  id: string;
  parent_lead_id: string;
  title: string;
  summary: string;
  suggested_target_type:
    | "lead"
    | "follow_up"
    | "badcase"
    | "goodcase"
    | "idea"
    | "verification"
    | "report_source_only";
  suggested_topic_id?: string;
  confidence: number;
  reason: string;
  source_block_ids: string[];
  user_edited: boolean;
  state:
    | "proposed"
    | "confirmed_lead"
    | "materialized_artifact"
    | "ignored"
    | "superseded";
  created_object_ref?: {
    type: "lead" | "artifact";
    id: string;
  };
};
```

## Error Handling

- If document parsing fails, SPA keeps the parent Lead with file metadata and `parse_failed`, then offers retry or replace file.
- If parsing succeeds but splitting fails, SPA keeps the parsed text packet and offers retry split without reimporting the file.
- If one proposal fails to materialize, other proposals remain usable.
- If batch compile partially succeeds, successful items show created object links and failed items remain proposed with error copy.
- If the document is too long, parse should surface truncation or extraction limits and split only visible parsed blocks.
- If the active runtime lacks the needed capability, the ActionRun should fail with a clear skill/runtime compatibility warning.

## Privacy And Trust

- V0 uses local offline file import.
- The product does not require Google Doc account access.
- The parser should preserve local file references rather than uploading source documents by default.
- External push to Merge Portal is out of scope for import; created artifacts may later be reviewed and pushed through existing approval flows.
- The user must confirm before child Leads or artifacts are created from split proposals.

## Testing And Verification

Focused test coverage should include:

- Importing a `.docx` creates one parent Lead in the Inbox list.
- Parsed content is visible in the parent Lead detail.
- Split proposals appear inside the parent Lead detail and do not appear as separate Inbox rows until confirmed.
- Confirming a proposal creates a child Lead with `parent_lead_id` and source block provenance.
- Compiling a proposal creates the selected artifact type with source document provenance.
- Ignored proposals stay attached to the parent Lead and are not recreated by normal refresh.
- Parse failure, split failure, and materialization failure can be retried independently.
- Future parser adapters can produce the same `DocumentTextPacket` without changing the split proposal and Inbox workbench model.

## Out Of Scope

- Google Doc OAuth or permission integration.
- Direct Google Doc live sync.
- Automatic Merge Portal push from imported documents.
- Automatic Topic creation from document content.
- Direct creation of many Inbox rows before the user opens and reviews the parent Lead detail.
- Building a full document editor inside SPA.

## Implementation Slices

1. Add document parent Lead metadata and local `.docx` parse adapter.
2. Add Document Parse Skill contract and parse ActionRun.
3. Add Document Split Skill contract and split proposal persistence.
4. Extend Inbox Lead detail with parse summary and split proposal review.
5. Connect single-proposal confirm and compile actions.
6. Add batch confirm and batch compile with preview and partial-failure handling.
7. Add parser adapter extension points for PDF and Markdown.
