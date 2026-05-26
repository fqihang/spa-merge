# Doc Import Skill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build V0 offline `.docx` import that creates one parent Inbox Lead, shows document split proposals inside Lead detail, and lets the user confirm proposals as child Leads or compile them to artifacts.

**Architecture:** Add document import contracts in shared types, a core `DocumentImportService` that parses `.docx` with `mammoth` and produces deterministic split proposals, server endpoints for import/confirm/compile actions, and Inbox detail UI for proposal review. Store V0 document state in `Lead.meta` to avoid schema churn while preserving a future migration path.

**Tech Stack:** TypeScript, Express, Zod, SQLite-backed `MemoryStore`, `mammoth`, React, Vitest, Testing Library.

---

## File Structure

- Create `src/core/services/document-import-service.ts`: parse `.docx`, create parent Lead metadata, generate split proposals, confirm proposals, and compile selected proposals.
- Create `src/core/services/document-import-service.test.ts`: backend service tests for parent Lead creation, proposal state, child Lead confirmation, and compile provenance.
- Modify `src/shared/types.ts`: add document import source types, metadata, text packet, split proposal, request/response interfaces, and skill manifest ids.
- Modify `src/shared/brain-agent.ts`: add Document Parse and Document Split Skill manifests to Brain Skills.
- Modify `src/core/server.ts`: add Zod schemas and REST endpoints.
- Create `src/core/document-import-api.test.ts`: server route tests for `.docx` import.
- Modify `src/renderer/api.ts`: add document import API client calls.
- Modify `src/renderer/features/inbox/lead-panel.tsx`: render document import summary and split proposals for parent Leads.
- Create `src/renderer/features/inbox/document-split-workbench.test.tsx`: renderer tests for proposal visibility and actions.
- Modify `src/renderer/features/inbox/index.ts`: export any new helper component if extracted.

## Task 1: Shared Contracts And Skill Manifests

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/shared/brain-agent.ts`

- [x] **Step 1: Write failing type/manifest expectations**

Add compile-time expectations by extending existing manifest tests or adding assertions to `src/renderer/features/agent/brain-workspace.test.tsx`:

```ts
expect(screen.getByText("Document Parse Skill")).toBeTruthy();
expect(screen.getByText("Document Split Skill")).toBeTruthy();
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm test -- src/renderer/features/agent/brain-workspace.test.tsx`
Expected: FAIL because the new skill names are not rendered.

- [x] **Step 3: Add shared type contracts**

Add to `src/shared/types.ts`:

```ts
export const documentImportSourceTypes = ["docx", "pdf", "markdown", "html", "google_doc_export"] as const;
export const documentImportParseStatuses = ["pending", "parsed", "failed"] as const;
export const documentImportSplitStatuses = ["not_started", "ready", "failed"] as const;
export const documentSplitProposalStates = ["proposed", "confirmed_lead", "materialized_artifact", "ignored", "superseded"] as const;

export type DocumentImportSourceType = (typeof documentImportSourceTypes)[number];
export type DocumentImportParseStatus = (typeof documentImportParseStatuses)[number];
export type DocumentImportSplitStatus = (typeof documentImportSplitStatuses)[number];
export type DocumentSplitProposalState = (typeof documentSplitProposalStates)[number];

export interface DocumentImportMetadata {
  source_type: DocumentImportSourceType;
  filename: string;
  imported_at: string;
  parse_skill_id: BrainSkillManifestId;
  split_skill_id?: BrainSkillManifestId;
  parse_status: DocumentImportParseStatus;
  split_status: DocumentImportSplitStatus;
  parser_adapter: string;
  warnings: string[];
}

export interface DocumentTextBlock {
  block_id: string;
  kind: "heading" | "paragraph" | "table" | "list" | "unknown";
  text: string;
  heading_level?: number;
  source_position?: string;
}

export interface DocumentTextPacket {
  document_id: string;
  title: string;
  source_type: DocumentImportSourceType;
  blocks: DocumentTextBlock[];
  warnings: string[];
}

export interface DocumentSplitProposal {
  id: string;
  parent_lead_id: string;
  title: string;
  summary: string;
  suggested_target_type: LeadCompileTargetType | "report_source_only";
  suggested_topic_id?: string;
  confidence: number;
  reason: string;
  source_block_ids: string[];
  user_edited: boolean;
  state: DocumentSplitProposalState;
  created_object_ref?: { type: "lead" | "artifact"; id: string };
}

export interface DocumentImportLeadMeta {
  document_import: DocumentImportMetadata;
  document_text_packet?: DocumentTextPacket;
  split_proposals?: DocumentSplitProposal[];
}
```

Extend `brainSkillManifestIds` with `"document-parse"` and `"document-split"`.

- [x] **Step 4: Add factory skill manifests**

Add to `src/shared/brain-agent.ts`:

```ts
{
  id: "document-parse",
  name: "Document Parse Skill",
  summary: "Parses offline documents into structured text packets without making business judgments.",
  source: "factory",
  version: "1.0.0",
  required_capabilities: ["filesystem", "local_only"],
  used_by_agent_ids: ["inbox-compile-agent"]
},
{
  id: "document-split",
  name: "Document Split Skill",
  summary: "Splits parsed document text into Topic-aware work asset proposals for Inbox review.",
  source: "factory",
  version: "1.0.0",
  required_capabilities: ["chat", "structured_output"],
  used_by_agent_ids: ["inbox-compile-agent"]
}
```

- [x] **Step 5: Run test to verify it passes**

Run: `npm test -- src/renderer/features/agent/brain-workspace.test.tsx`
Expected: PASS.

## Task 2: Backend Document Import Service

**Files:**
- Create: `src/core/services/document-import-service.ts`
- Create: `src/core/services/document-import-service.test.ts`

- [x] **Step 1: Write failing service tests**

Create tests that assert:

```ts
const contentBase64 = await createDocxBase64(["# Weekly", "Risk in checkout flow", "Next plan for metric follow-up"]);
const result = await service.importDocx({
  filename: "Weekly.docx",
  content_base64: contentBase64,
  actor: "manual"
});
expect(result.lead.source).toBe("document:docx");
expect(result.lead.meta.document_import).toMatchObject({ source_type: "docx", parse_status: "parsed", split_status: "ready" });
expect(result.lead.meta.split_proposals).toHaveLength(2);
expect(store.listLeads()).toHaveLength(1);
```

Also test:

```ts
const child = service.confirmProposalAsLead(parent.id, proposal.id);
expect(child.meta.parent_lead_id).toBe(parent.id);
expect(child.meta.split_proposal_id).toBe(proposal.id);
expect(store.getLead(parent.id)?.meta.split_proposals[0].state).toBe("confirmed_lead");
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm test -- src/core/services/document-import-service.test.ts`
Expected: FAIL because the service file does not exist.

- [x] **Step 3: Implement parse and split helpers**

Implement `DocumentImportService` with these public methods:

```ts
import mammoth from "mammoth";
import { randomUUID } from "node:crypto";
import type { DocumentSplitProposal, DocumentTextPacket, Lead } from "../../shared/types";
import type { MemoryStore } from "../db";

export class DocumentImportService {
  constructor(private readonly store: MemoryStore) {}

  async importDocx(input: { filename: string; content_base64: string; actor?: string }): Promise<{ lead: Lead }> {
    const buffer = Buffer.from(stripBase64Prefix(input.content_base64), "base64");
    const parsed = await mammoth.extractRawText({ buffer });
    const packet = buildTextPacket(input.filename, parsed.value);
    const proposals = buildSplitProposals(packet);
    const lead = this.store.createLead({
      source: "document:docx",
      content: packet.blocks.map((block) => block.text).join("\n\n"),
      summary: `Document import: ${titleFromFilename(input.filename)}`,
      meta: {
        document_import: {
          source_type: "docx",
          filename: input.filename,
          imported_at: new Date().toISOString(),
          parse_skill_id: "document-parse",
          split_skill_id: "document-split",
          parse_status: "parsed",
          split_status: "ready",
          parser_adapter: "mammoth.extractRawText",
          warnings: parsed.messages.map((message) => message.message)
        },
        document_text_packet: packet,
        split_proposals: proposals
      }
    });
    return { lead };
  }

  confirmProposalAsLead(parentLeadId: string, proposalId: string): Lead {
    const parent = requiredLead(this.store, parentLeadId);
    const proposal = findProposal(parent, proposalId);
    const child = this.store.createLead({
      source: "document:split",
      content: proposal.summary,
      summary: proposal.title,
      topics: proposal.suggested_topic_id ? [proposal.suggested_topic_id] : [],
      meta: {
        parent_lead_id: parent.id,
        split_proposal_id: proposal.id,
        source_block_ids: proposal.source_block_ids,
        requested_target_type: proposal.suggested_target_type === "report_source_only" ? undefined : proposal.suggested_target_type
      }
    });
    this.updateProposal(parent, proposal.id, { state: "confirmed_lead", created_object_ref: { type: "lead", id: child.id } });
    return child;
  }
}
```

Use a deterministic `buildSplitProposals` that groups non-empty paragraphs into high-signal proposals based on keywords (`risk`, `problem`, `badcase`, `idea`, `next`, `plan`, `metric`, Chinese equivalents) and caps output at 8 proposals.

- [x] **Step 4: Run service tests**

Run: `npm test -- src/core/services/document-import-service.test.ts`
Expected: PASS.

## Task 3: Server Endpoints And Renderer API

**Files:**
- Modify: `src/core/server.ts`
- Modify: `src/renderer/api.ts`

- [x] **Step 1: Write failing endpoint test**

Add `src/core/document-import-api.test.ts` with:

```ts
const contentBase64 = await createDocxBase64(["# Weekly", "Risk in checkout flow", "Next plan for metric follow-up"]);
const response = await fetch(`${baseUrl}/document-import/docx`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ filename: "Weekly.docx", content_base64: contentBase64 })
});
expect(response.status).toBe(201);
const body = await response.json();
expect(body.lead.source).toBe("document:docx");
expect(body.lead.meta.split_proposals.length).toBeGreaterThan(0);
```

- [x] **Step 2: Run endpoint test to verify it fails**

Run: `npm test -- src/core/document-import-api.test.ts`
Expected: FAIL with 404 or missing route.

- [x] **Step 3: Add endpoints**

In `src/core/server.ts`, instantiate `DocumentImportService` and add:

```ts
app.post("/document-import/docx", async (request, response, next) => {
  try {
    const input = documentImportDocxSchema.parse(request.body);
    response.status(201).json(await documentImport.importDocx(input));
  } catch (error) {
    next(error);
  }
});

app.post("/leads/:id/document-proposals/:proposalId/confirm-lead", (request, response, next) => {
  try {
    response.status(201).json({ lead: documentImport.confirmProposalAsLead(request.params.id, request.params.proposalId) });
  } catch (error) {
    next(error);
  }
});
```

- [x] **Step 4: Add renderer API functions**

In `src/renderer/api.ts`:

```ts
export async function importDocxDocument(input: { filename: string; content_base64: string }): Promise<{ lead: Lead }> {
  return apiSend("/document-import/docx", "POST", input);
}

export async function confirmDocumentProposalAsLead(parentLeadId: string, proposalId: string): Promise<{ lead: Lead }> {
  return apiSend(`/leads/${parentLeadId}/document-proposals/${proposalId}/confirm-lead`, "POST", {});
}
```

- [x] **Step 5: Run endpoint test**

Run: `npm test -- src/core/document-import-api.test.ts`
Expected: PASS.

## Task 4: Inbox Detail Workbench UI

**Files:**
- Modify: `src/renderer/features/inbox/lead-panel.tsx`
- Create: `src/renderer/features/inbox/document-split-workbench.test.tsx`
- Modify: `src/renderer/api.ts` if action calls need typing

- [x] **Step 1: Write failing renderer test**

Render `LeadPanel` with a parent document Lead:

```ts
expect(screen.getByText("Document import")).toBeTruthy();
expect(screen.getByText("Split proposals")).toBeTruthy();
expect(screen.getByText("Risk in checkout flow")).toBeTruthy();
await user.click(screen.getByRole("button", { name: /Confirm as Lead/i }));
expect(onConfirmProposalAsLead).toHaveBeenCalledWith(lead.id, "proposal-1");
```

- [x] **Step 2: Run renderer test to verify it fails**

Run: `npm test -- src/renderer/features/inbox/document-split-workbench.test.tsx`
Expected: FAIL because UI does not render document proposals.

- [x] **Step 3: Extend LeadPanel props and render workbench**

Add optional prop:

```ts
onConfirmDocumentProposalAsLead?: (parentLeadId: string, proposalId: string) => Promise<void>;
```

Inside `LeadPanel`, read:

```ts
const documentImport = draft.meta.document_import;
const splitProposals = Array.isArray(draft.meta.split_proposals) ? draft.meta.split_proposals : [];
```

Render a section when `documentImport` is an object:

```tsx
<section className="document-split-workbench" aria-label="Document import">
  <h3>Document import</h3>
  <p>{String(documentImport.filename ?? "Imported document")}</p>
  <h4>Split proposals</h4>
  {splitProposals.map((proposal) => (
    <article key={proposal.id} className="proposal-card">
      <strong>{proposal.title}</strong>
      <p>{proposal.summary}</p>
      <button type="button" onClick={() => onConfirmDocumentProposalAsLead?.(draft.id, proposal.id)}>
        Confirm as Lead
      </button>
    </article>
  ))}
</section>
```

- [x] **Step 4: Wire App handler**

In `src/renderer/App.tsx`, import `confirmDocumentProposalAsLead`, define:

```ts
async function handleConfirmDocumentProposalAsLead(parentLeadId: string, proposalId: string) {
  setSaving(true);
  try {
    await confirmDocumentProposalAsLead(parentLeadId, proposalId);
    await refreshAll();
  } finally {
    setSaving(false);
  }
}
```

Pass it to `LeadPanel`.

- [x] **Step 5: Run renderer test**

Run: `npm test -- src/renderer/features/inbox/document-split-workbench.test.tsx`
Expected: PASS.

## Task 5: Import Entry Point

**Files:**
- Modify: `src/renderer/features/inbox/lead-create.tsx`
- Modify: `src/renderer/App.tsx`
- Modify: `src/renderer/api.ts`

- [x] **Step 1: Write failing UI test or component test**

Assert the New Lead page exposes a DOCX import input:

```ts
expect(screen.getByLabelText(/Import DOCX/i)).toBeTruthy();
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm test -- src/renderer/features/inbox/document-split-workbench.test.tsx`
Expected: FAIL because the import input is absent.

- [x] **Step 3: Add DOCX import control**

Add a file input in `LeadCreatePage`:

```tsx
<label className="mini-button">
  <span>Import DOCX</span>
  <input type="file" accept=".docx" onChange={(event) => void onDocxImport?.(event.currentTarget.files?.[0])} />
</label>
```

Add prop:

```ts
onDocxImport?: (file: File | undefined) => Promise<void>;
```

- [x] **Step 4: Wire App import handler**

Use existing file-base64 style from Topic workspace:

```ts
async function handleImportDocxLead(file: File | undefined) {
  if (!file) return;
  setSaving(true);
  try {
    const result = await importDocxDocument({ filename: file.name, content_base64: await readFileAsBase64(file) });
    await refreshAll();
    setSelectedLeadId(result.lead.id);
    setInboxCreateOpen(false);
    setInboxDetailOpen(true);
  } finally {
    setSaving(false);
  }
}
```

- [x] **Step 5: Run tests**

Run: `npm test -- src/renderer/features/inbox/document-split-workbench.test.tsx`
Expected: PASS.

## Task 6: Focused Verification

**Files:**
- No new files.

- [x] **Step 1: Run backend tests**

Run: `npm test -- src/core/services/document-import-service.test.ts src/core/document-import-api.test.ts`
Expected: PASS.

- [x] **Step 2: Run renderer tests**

Run: `npm test -- src/renderer/features/inbox/document-split-workbench.test.tsx src/renderer/features/agent/brain-workspace.test.tsx`
Expected: PASS.

- [x] **Step 3: Run typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [x] **Step 4: Run shell guard**

Run: `npm run shell:guard`
Expected: PASS because this work does not modify legacy Electron shell files.
