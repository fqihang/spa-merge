import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { DocumentImportService } from "./document-import-service";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-document-import-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

async function createDocxBase64(paragraphs: string[]): Promise<string> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.folder("_rels")?.file(
    ".rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.folder("word")?.file(
    "document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.map((paragraph) => `<w:p><w:r><w:t>${escapeXml(paragraph)}</w:t></w:r></w:p>`).join("\n")}
  </w:body>
</w:document>`
  );
  return zip.generateAsync({ type: "base64" });
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

describe("DocumentImportService", () => {
  it("imports a DOCX as one parent Lead with split proposals inside metadata", async () => {
    const store = makeStore();
    const service = new DocumentImportService(store);
    const contentBase64 = await createDocxBase64([
      "ShopeePay Weekly",
      "Risk: checkout conversion dropped after new eligibility rules.",
      "Idea: add a metric watch for failed eligibility checks.",
      "Next plan: compare PH and MY badcases next week."
    ]);

    const result = await service.importDocx({ filename: "ShopeePay Weekly.docx", content_base64: contentBase64 });

    expect(result.lead.source).toBe("document:docx");
    expect(result.lead.summary).toBe("Document import: ShopeePay Weekly");
    expect(result.lead.meta.document_import).toMatchObject({
      source_type: "docx",
      filename: "ShopeePay Weekly.docx",
      parse_skill_id: "document-parse",
      split_skill_id: "document-split",
      parse_status: "parsed",
      split_status: "ready",
      parser_adapter: "mammoth.extractRawText"
    });
    expect(result.lead.meta.document_text_packet).toMatchObject({
      title: "ShopeePay Weekly",
      source_type: "docx"
    });
    expect(result.lead.meta.split_proposals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ suggested_target_type: "badcase", state: "proposed" }),
        expect.objectContaining({ suggested_target_type: "idea", state: "proposed" }),
        expect.objectContaining({ suggested_target_type: "follow_up", state: "proposed" })
      ])
    );
    expect(store.listLeads()).toHaveLength(1);
  });

  it("confirms a split proposal as a child Lead and updates parent proposal state", async () => {
    const store = makeStore();
    const service = new DocumentImportService(store);
    const contentBase64 = await createDocxBase64(["Weekly", "Idea: improve PIC feedback turnaround."]);
    const parent = (await service.importDocx({ filename: "Weekly.docx", content_base64: contentBase64 })).lead;
    const proposal = (parent.meta.split_proposals as Array<{ id: string }>)[0];

    const child = service.confirmProposalAsLead(parent.id, proposal.id);

    expect(child.source).toBe("document:split");
    expect(child.meta).toMatchObject({
      parent_lead_id: parent.id,
      split_proposal_id: proposal.id,
      requested_target_type: "idea"
    });
    const updatedParent = store.getLead(parent.id);
    expect(updatedParent?.meta.split_proposals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: proposal.id,
          state: "confirmed_lead",
          created_object_ref: { type: "lead", id: child.id }
        })
      ])
    );
    expect(store.listLeads()).toHaveLength(2);
  });

  it("edits and ignores split proposals without creating child Leads", async () => {
    const store = makeStore();
    const service = new DocumentImportService(store);
    const contentBase64 = await createDocxBase64(["Weekly", "Risk: checkout conversion dropped."]);
    const parent = (await service.importDocx({ filename: "Weekly.docx", content_base64: contentBase64 })).lead;
    const proposal = (parent.meta.split_proposals as Array<{ id: string }>)[0];

    const editedParent = service.updateProposal(parent.id, proposal.id, {
      title: "Eligibility risk",
      summary: "Risk: eligibility rules block checkout.",
      suggested_target_type: "badcase"
    });

    expect(editedParent.meta.split_proposals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: proposal.id,
          title: "Eligibility risk",
          summary: "Risk: eligibility rules block checkout.",
          user_edited: true,
          state: "proposed"
        })
      ])
    );

    const ignoredParent = service.ignoreProposal(parent.id, proposal.id);

    expect(ignoredParent.meta.split_proposals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: proposal.id,
          state: "ignored"
        })
      ])
    );
    expect(store.listLeads()).toHaveLength(1);
  });
});
