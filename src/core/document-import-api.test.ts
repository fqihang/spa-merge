import fs from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { createServer } from "./server";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;
let currentServer: Server | undefined;

async function makeApi(): Promise<{ baseUrl: string; store: MemoryStore }> {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-document-import-api-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  const { app, store } = createServer(currentStore);
  currentServer = await new Promise<Server>((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
  const address = currentServer.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${address.port}`, store };
}

afterEach(async () => {
  if (currentServer) {
    await new Promise<void>((resolve, reject) => {
      currentServer?.close((error) => (error ? reject(error) : resolve()));
    });
  }
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentServer = undefined;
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

describe("document import API", () => {
  it("imports a DOCX and confirms a proposal as a child Lead", async () => {
    const { baseUrl, store } = await makeApi();
    const contentBase64 = await createDocxBase64(["Weekly", "Idea: improve report feedback loop."]);

    const importResponse = await fetch(`${baseUrl}/document-import/docx`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ filename: "Weekly.docx", content_base64: contentBase64 })
    });

    expect(importResponse.status).toBe(201);
    const imported = await importResponse.json();
    expect(imported.lead.source).toBe("document:docx");
    const proposal = imported.lead.meta.split_proposals[0];

    const confirmResponse = await fetch(`${baseUrl}/leads/${imported.lead.id}/document-proposals/${proposal.id}/confirm-lead`, {
      method: "POST",
      headers: { "content-type": "application/json" }
    });

    expect(confirmResponse.status).toBe(201);
    const confirmed = await confirmResponse.json();
    expect(confirmed.lead.meta).toMatchObject({
      parent_lead_id: imported.lead.id,
      split_proposal_id: proposal.id,
      requested_target_type: "idea"
    });
    expect(store.listLeads()).toHaveLength(2);
  });

  it("edits a proposal and compiles it directly into an artifact", async () => {
    const { baseUrl, store } = await makeApi();
    const contentBase64 = await createDocxBase64(["Weekly", "Idea: improve report feedback loop."]);

    const importResponse = await fetch(`${baseUrl}/document-import/docx`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ filename: "Weekly.docx", content_base64: contentBase64 })
    });
    const imported = await importResponse.json();
    const proposal = imported.lead.meta.split_proposals[0];

    const editResponse = await fetch(`${baseUrl}/leads/${imported.lead.id}/document-proposals/${proposal.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "Feedback loop idea",
        summary: "Idea: improve report feedback loop with explicit PIC replies.",
        suggested_target_type: "idea"
      })
    });

    expect(editResponse.status).toBe(200);
    const edited = await editResponse.json();
    expect(edited.lead.meta.split_proposals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: proposal.id,
          title: "Feedback loop idea",
          user_edited: true
        })
      ])
    );

    const compileResponse = await fetch(`${baseUrl}/leads/${imported.lead.id}/document-proposals/${proposal.id}/compile-artifact`, {
      method: "POST",
      headers: { "content-type": "application/json" }
    });

    expect(compileResponse.status).toBe(201);
    const compiled = await compileResponse.json();
    expect(compiled.threads[0]).toMatchObject({
      type: "idea",
      title: "Feedback loop idea"
    });
    expect(compiled.parent.meta.split_proposals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: proposal.id,
          state: "materialized_artifact",
          created_object_ref: { type: "artifact", id: compiled.threads[0].id }
        })
      ])
    );
    expect(store.listLeads()).toHaveLength(2);
  });

  it("ignores a split proposal without creating child Leads", async () => {
    const { baseUrl, store } = await makeApi();
    const contentBase64 = await createDocxBase64(["Weekly", "Risk: checkout conversion dropped."]);
    const importResponse = await fetch(`${baseUrl}/document-import/docx`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ filename: "Weekly.docx", content_base64: contentBase64 })
    });
    const imported = await importResponse.json();
    const proposal = imported.lead.meta.split_proposals[0];

    const ignoreResponse = await fetch(`${baseUrl}/leads/${imported.lead.id}/document-proposals/${proposal.id}/ignore`, {
      method: "POST",
      headers: { "content-type": "application/json" }
    });

    expect(ignoreResponse.status).toBe(200);
    const ignored = await ignoreResponse.json();
    expect(ignored.lead.meta.split_proposals).toEqual(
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
