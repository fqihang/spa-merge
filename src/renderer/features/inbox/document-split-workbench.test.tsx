import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import type { Lead } from "../../types";
import { LeadCreatePage } from "./lead-create";
import { LeadPanel } from "./lead-panel";

const parentLead: Lead = {
  id: "lead-parent",
  created_at: "2026-05-26T10:00:00.000Z",
  updated_at: "2026-05-26T10:00:00.000Z",
  source: "document:docx",
  raw_content: "Weekly\nRisk: checkout conversion dropped.",
  summary: "Document import: Weekly",
  status: "inbox",
  knowledge_tags: [],
  classification_tags: [],
  meta: {
    document_import: {
      source_type: "docx",
      filename: "Weekly.docx",
      imported_at: "2026-05-26T10:00:00.000Z",
      parse_skill_id: "document-parse",
      split_skill_id: "document-split",
      parse_status: "parsed",
      split_status: "ready",
      parser_adapter: "mammoth.extractRawText",
      warnings: []
    },
    document_text_packet: {
      document_id: "doc-1",
      title: "Weekly",
      source_type: "docx",
      warnings: [],
      blocks: [
        { block_id: "block-1", kind: "heading", text: "Weekly", heading_level: 1 },
        { block_id: "block-2", kind: "paragraph", text: "Risk: checkout conversion dropped.", source_position: "paragraph 2" }
      ]
    },
    split_proposals: [
      {
        id: "proposal-1",
        parent_lead_id: "lead-parent",
        title: "checkout conversion dropped.",
        summary: "Risk: checkout conversion dropped.",
        suggested_target_type: "badcase",
        confidence: 0.78,
        reason: "The passage describes a risk.",
        source_block_ids: ["block-2"],
        user_edited: false,
        state: "proposed"
      }
    ]
  }
};

describe("Document split workbench", () => {
  it("renders split proposals inside a document parent Lead and confirms one as a child Lead", async () => {
    const user = userEvent.setup();
    const onConfirmDocumentProposalAsLead = vi.fn().mockResolvedValue(undefined);
    const onUpdateDocumentProposal = vi.fn().mockResolvedValue(undefined);
    const onIgnoreDocumentProposal = vi.fn().mockResolvedValue(undefined);
    const onCompileDocumentProposal = vi.fn().mockResolvedValue(undefined);
    const Panel = LeadPanel as unknown as React.ComponentType<Record<string, unknown>>;

    render(
      <Panel
        lead={parentLead}
        threads={[]}
        entries={[]}
        disabled={false}
        onSave={vi.fn()}
        onArchive={vi.fn()}
        onProcess={vi.fn()}
        onConfirmDocumentProposalAsLead={onConfirmDocumentProposalAsLead}
        onUpdateDocumentProposal={onUpdateDocumentProposal}
        onIgnoreDocumentProposal={onIgnoreDocumentProposal}
        onCompileDocumentProposal={onCompileDocumentProposal}
        apiBase="http://127.0.0.1:37621"
        t={createTranslator("en")}
      />
    );

    const workbench = await screen.findByRole("region", { name: "Document import" });
    expect(within(workbench).getByText("Weekly.docx")).toBeTruthy();
    expect(within(workbench).getByText("Split proposals")).toBeTruthy();
    expect(within(workbench).getByText("checkout conversion dropped.")).toBeTruthy();

    await user.click(within(workbench).getByRole("button", { name: "Confirm as Lead" }));

    expect(onConfirmDocumentProposalAsLead).toHaveBeenCalledWith("lead-parent", "proposal-1");

    await user.click(within(workbench).getByRole("button", { name: "Edit proposal" }));
    await user.clear(within(workbench).getByLabelText("Proposal title"));
    await user.type(within(workbench).getByLabelText("Proposal title"), "Checkout risk");
    await user.clear(within(workbench).getByLabelText("Proposal summary"));
    await user.type(within(workbench).getByLabelText("Proposal summary"), "Risk: checkout conversion is still dropping.");
    await user.selectOptions(within(workbench).getByLabelText("Target type"), "badcase");
    await user.click(within(workbench).getByRole("button", { name: "Save proposal" }));

    expect(onUpdateDocumentProposal).toHaveBeenCalledWith("lead-parent", "proposal-1", {
      title: "Checkout risk",
      summary: "Risk: checkout conversion is still dropping.",
      suggested_target_type: "badcase"
    });

    await user.click(within(workbench).getByRole("button", { name: "Compile to artifact" }));
    expect(onCompileDocumentProposal).toHaveBeenCalledWith("lead-parent", "proposal-1");

    await user.click(within(workbench).getByRole("button", { name: "Ignore" }));
    expect(onIgnoreDocumentProposal).toHaveBeenCalledWith("lead-parent", "proposal-1");
  });

  it("offers a DOCX import entry point on the new Lead page", async () => {
    const user = userEvent.setup();
    const onDocxImport = vi.fn().mockResolvedValue(undefined);
    const file = new File(["docx"], "Weekly.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
    const refElement = { current: null } as React.RefObject<HTMLTextAreaElement | null>;
    const Page = LeadCreatePage as unknown as React.ComponentType<Record<string, unknown>>;

    render(
      <Page
        refElement={refElement}
        disabled={false}
        onDocxImport={onDocxImport}
        onSubmit={vi.fn()}
        t={createTranslator("en")}
      />
    );

    await user.upload(screen.getByLabelText("Import DOCX"), file);

    expect(onDocxImport).toHaveBeenCalledWith(file);
  });
});
