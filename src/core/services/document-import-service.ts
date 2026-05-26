import mammoth from "mammoth";
import { randomUUID } from "node:crypto";
import type { CompileWorkflowTrace, LeanArtifactCard, LeanArtifactType } from "../../shared/lean-artifacts";
import type { DocumentSplitProposal, DocumentTextBlock, DocumentTextPacket, Lead, LeadCompileTargetType } from "../../shared/types";
import type { MemoryStore } from "../db";

export interface DocumentProposalPatch {
  title?: string;
  summary?: string;
  suggested_target_type?: DocumentSplitProposal["suggested_target_type"];
  suggested_topic_id?: string;
  reason?: string;
}

export class DocumentImportService {
  constructor(private readonly store: MemoryStore) {}

  async importDocx(input: { filename: string; content_base64: string }): Promise<{ lead: Lead }> {
    const buffer = Buffer.from(stripBase64Prefix(input.content_base64), "base64");
    const parsed = await mammoth.extractRawText({ buffer });
    const filenameTitle = titleFromFilename(input.filename);
    const packet = buildTextPacket(input.filename, parsed.value);
    const parent = this.store.createLead({
      source: "document:docx",
      content: packet.blocks.map((block) => block.text).join("\n\n") || filenameTitle,
      summary: `Document import: ${filenameTitle}`,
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
        document_text_packet: packet
      }
    });
    const proposals = buildSplitProposals(parent.id, packet);
    const lead = this.store.updateLead(parent.id, {
      meta: {
        ...parent.meta,
        split_proposals: proposals
      }
    });
    return { lead };
  }

  confirmProposalAsLead(parentLeadId: string, proposalId: string): Lead {
    const parent = requiredLead(this.store, parentLeadId);
    const proposal = findProposal(parent, proposalId);
    const child = this.createChildLead(parent, proposal);
    this.applyProposalPatch(parent, proposal.id, {
      state: "confirmed_lead",
      created_object_ref: { type: "lead", id: child.id }
    });
    return child;
  }

  updateProposal(parentLeadId: string, proposalId: string, patch: DocumentProposalPatch): Lead {
    const parent = requiredLead(this.store, parentLeadId);
    findProposal(parent, proposalId);
    return this.applyProposalPatch(parent, proposalId, {
      ...cleanProposalPatch(patch),
      user_edited: true
    });
  }

  ignoreProposal(parentLeadId: string, proposalId: string): Lead {
    const parent = requiredLead(this.store, parentLeadId);
    findProposal(parent, proposalId);
    return this.applyProposalPatch(parent, proposalId, { state: "ignored" });
  }

  createProposalCompileLead(parentLeadId: string, proposalId: string): Lead {
    const parent = requiredLead(this.store, parentLeadId);
    const proposal = findProposal(parent, proposalId);
    if (!isMaterializableTarget(proposal.suggested_target_type)) {
      throw new Error(`split proposal target is not materializable: ${proposal.suggested_target_type}`);
    }
    return this.createChildLead(parent, proposal, { seedCompile: true });
  }

  markProposalMaterialized(parentLeadId: string, proposalId: string, artifactId: string): Lead {
    const parent = requiredLead(this.store, parentLeadId);
    return this.applyProposalPatch(parent, proposalId, {
      state: "materialized_artifact",
      created_object_ref: { type: "artifact", id: artifactId }
    });
  }

  private createChildLead(parent: Lead, proposal: DocumentSplitProposal, options: { seedCompile?: boolean } = {}): Lead {
    const targetType = isMaterializableTarget(proposal.suggested_target_type) ? proposal.suggested_target_type : undefined;
    return this.store.createLead({
      source: "document:split",
      content: proposal.summary,
      summary: proposal.title,
      topics: proposal.suggested_topic_id ? [proposal.suggested_topic_id] : [],
      meta: {
        parent_lead_id: parent.id,
        split_proposal_id: proposal.id,
        source_block_ids: proposal.source_block_ids,
        source_document: parent.meta.document_import,
        requested_target_type: targetType,
        ...(options.seedCompile && targetType ? { lead_distribution_compile: buildProposalDistributionCompile(proposal, targetType) } : {})
      }
    });
  }

  private applyProposalPatch(parent: Lead, proposalId: string, patch: Partial<DocumentSplitProposal>): Lead {
    const proposals = readSplitProposals(parent).map((proposal) => (proposal.id === proposalId ? { ...proposal, ...patch } : proposal));
    return this.store.updateLead(parent.id, {
      meta: {
        ...parent.meta,
        split_proposals: proposals
      }
    });
  }
}

function buildTextPacket(filename: string, rawText: string): DocumentTextPacket {
  const lines = rawText
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const blocks: DocumentTextBlock[] = lines.map((text, index) => ({
    block_id: `block-${index + 1}`,
    kind: index === 0 ? "heading" : inferBlockKind(text),
    text,
    heading_level: index === 0 ? 1 : undefined,
    source_position: `paragraph ${index + 1}`
  }));
  return {
    document_id: randomUUID(),
    title: blocks[0]?.text || titleFromFilename(filename),
    source_type: "docx",
    blocks,
    warnings: []
  };
}

function buildSplitProposals(parentLeadId: string, packet: DocumentTextPacket): DocumentSplitProposal[] {
  return packet.blocks
    .filter((block, index) => index > 0 && block.text.length >= 8)
    .map((block) => {
      const target = inferTargetType(block.text);
      return {
        id: randomUUID(),
        parent_lead_id: parentLeadId,
        title: titleFromText(block.text),
        summary: block.text,
        suggested_target_type: target,
        confidence: target === "report_source_only" ? 0.45 : 0.78,
        reason: reasonForTarget(target),
        source_block_ids: [block.block_id],
        user_edited: false,
        state: "proposed" as const
      };
    })
    .slice(0, 8);
}

function inferBlockKind(text: string): DocumentTextBlock["kind"] {
  if (/^[-*]\s+/.test(text)) return "list";
  return "paragraph";
}

function inferTargetType(text: string): LeadCompileTargetType | "report_source_only" {
  const normalized = text.toLocaleLowerCase();
  if (/^\s*(idea|proposal|suggestion|想法|建议|机会)\s*[:：-]/i.test(normalized)) return "idea";
  if (/^\s*(next|next plan|plan|todo|follow[- ]?up|下周|计划|跟进|待办)\s*[:：-]/i.test(normalized)) return "follow_up";
  if (/^\s*(risk|problem|issue|badcase|bad case|风险|问题)\s*[:：-]/i.test(normalized)) return "badcase";
  if (/^\s*(goodcase|good case|success|亮点|成功)\s*[:：-]/i.test(normalized)) return "goodcase";
  if (/(badcase|bad case|risk|problem|issue|bug|failed|drop|风险|问题|失败|下降|异常)/i.test(normalized)) return "badcase";
  if (/(goodcase|good case|worked|success|improve|positive|复用|成功|有效|亮点)/i.test(normalized)) return "goodcase";
  if (/(idea|proposal|suggest|opportunity|should|可以|建议|想法|机会)/i.test(normalized)) return "idea";
  if (/(next|plan|todo|follow[- ]?up|下周|计划|跟进|待办)/i.test(normalized)) return "follow_up";
  if (/(metric|measure|kpi|指标|数据|转化率|conversion)/i.test(normalized)) return "verification";
  return "report_source_only";
}

function reasonForTarget(target: LeadCompileTargetType | "report_source_only"): string {
  const reasons: Record<LeadCompileTargetType | "report_source_only", string> = {
    lead: "The passage is useful but needs human review before a specific artifact type is chosen.",
    follow_up: "The passage describes a next step, plan, or follow-up action.",
    badcase: "The passage describes a risk, problem, failure, or negative case.",
    goodcase: "The passage describes a positive result or reusable working pattern.",
    idea: "The passage proposes an idea, suggestion, or opportunity.",
    verification: "The passage points to a metric, finding, or claim that may need verification.",
    report_source_only: "The passage may be useful as report context but does not clearly fit a durable artifact type yet."
  };
  return reasons[target];
}

function cleanProposalPatch(patch: DocumentProposalPatch): Partial<DocumentSplitProposal> {
  return {
    ...(typeof patch.title === "string" ? { title: patch.title.trim() } : {}),
    ...(typeof patch.summary === "string" ? { summary: patch.summary.trim() } : {}),
    ...(patch.suggested_target_type ? { suggested_target_type: patch.suggested_target_type } : {}),
    ...(typeof patch.suggested_topic_id === "string" ? { suggested_topic_id: patch.suggested_topic_id.trim() || undefined } : {}),
    ...(typeof patch.reason === "string" ? { reason: patch.reason.trim() } : {})
  };
}

function buildProposalDistributionCompile(proposal: DocumentSplitProposal, targetType: LeanArtifactType): Record<string, unknown> {
  const leanArtifact = buildProposalLeanArtifact(proposal, targetType);
  return {
    target_type: targetType,
    title: proposal.title,
    description: proposal.summary,
    problem: targetType === "follow_up" ? "" : proposal.summary,
    question: targetType === "follow_up" ? proposal.summary : "",
    answer: targetType === "follow_up" ? "Follow up on this document proposal." : "",
    reason: proposal.reason,
    lean_artifact: leanArtifact,
    compile_trace: buildProposalCompileTrace(proposal, targetType)
  };
}

function buildProposalLeanArtifact(proposal: DocumentSplitProposal, targetType: LeanArtifactType): LeanArtifactCard {
  const topicNames = proposal.suggested_topic_id ? [proposal.suggested_topic_id] : [];
  const sections: LeanArtifactCard["sections"] =
    targetType === "badcase"
      ? [
          { key: "what_happened", label: "What happened", value: proposal.summary },
          { key: "why_it_matters", label: "Why it matters", value: proposal.reason },
          { key: "lesson_or_next_action", label: "Lesson or next action", value: "Review and decide next action." }
        ]
      : targetType === "goodcase"
        ? [
            { key: "what_worked", label: "What worked", value: proposal.summary },
            { key: "why_it_matters", label: "Why it matters", value: proposal.reason },
            { key: "reusable_hint", label: "Reusable hint", value: "Reuse this pattern where relevant." }
          ]
        : targetType === "idea"
          ? [
              { key: "idea", label: "Idea", value: proposal.summary },
              { key: "why_it_matters", label: "Why it matters", value: proposal.reason },
              { key: "next_action", label: "Next action", value: "Review and refine this idea." }
            ]
          : targetType === "verification"
            ? [
                { key: "finding", label: "Finding", value: proposal.summary },
                { key: "reason", label: "Reason", value: proposal.reason }
              ]
            : [
                { key: "note", label: "Note", value: proposal.summary },
                { key: "next_action", label: "Next action", value: "Follow up on this proposal." }
              ];
  return {
    type: targetType,
    title: proposal.title,
    sections,
    topic_names: topicNames,
    reason: proposal.reason
  };
}

function buildProposalCompileTrace(proposal: DocumentSplitProposal, targetType: LeanArtifactType): CompileWorkflowTrace {
  return {
    version: "inbox-compile-v1",
    generated_at: new Date().toISOString(),
    stages: [
      { stage: "normalize", status: "ok", summary: "Document split proposal preserved with source block refs." },
      { stage: "understand", status: "ok", summary: proposal.reason },
      { stage: "route_transform", status: "ok", summary: `Document proposal routed as ${targetType}.` },
      { stage: "materialize", status: "ok", summary: "Ready for artifact materialization." }
    ]
  };
}

function isMaterializableTarget(target: DocumentSplitProposal["suggested_target_type"]): target is LeanArtifactType {
  return target === "follow_up" || target === "badcase" || target === "goodcase" || target === "idea" || target === "verification";
}

function findProposal(parent: Lead, proposalId: string): DocumentSplitProposal {
  const proposal = readSplitProposals(parent).find((item) => item.id === proposalId);
  if (!proposal) throw new Error(`split proposal not found: ${proposalId}`);
  if (proposal.state !== "proposed") throw new Error(`split proposal is not actionable: ${proposalId}`);
  return proposal;
}

function readSplitProposals(lead: Lead): DocumentSplitProposal[] {
  return Array.isArray(lead.meta.split_proposals) ? (lead.meta.split_proposals as DocumentSplitProposal[]) : [];
}

function requiredLead(store: MemoryStore, id: string): Lead {
  const lead = store.getLead(id);
  if (!lead) throw new Error(`lead not found: ${id}`);
  return lead;
}

function titleFromFilename(filename: string): string {
  return filename.replace(/\.[^.]+$/, "").trim() || "Imported document";
}

function titleFromText(text: string): string {
  const cleaned = text.replace(/^(risk|idea|next plan|plan|problem|goodcase|badcase)\s*[:：-]\s*/i, "").trim();
  return cleaned.length <= 64 ? cleaned : `${cleaned.slice(0, 61)}...`;
}

function stripBase64Prefix(value: string): string {
  return value.includes(",") ? value.slice(value.indexOf(",") + 1) : value;
}
