import {
  buildArtifactRichBodyFromThread,
  type ArtifactActionKey,
  type ArtifactProposal,
  type ArtifactProposalStatus
} from "../../shared/artifact-rich-body";
import type { Thread } from "../../shared/types";

export interface CreateArtifactProposalInput {
  action_key: ArtifactActionKey;
  instruction?: string;
}

export interface ApplyArtifactProposalInput {
  comment?: string;
}

export function listArtifactProposals(meta: Thread["meta"] | undefined): ArtifactProposal[] {
  const proposals = meta?.artifact_proposals;
  return Array.isArray(proposals) ? (proposals as ArtifactProposal[]) : [];
}

export function createArtifactProposal(thread: Thread, input: CreateArtifactProposalInput): ArtifactProposal {
  const now = new Date().toISOString();
  const comment = buildProposalComment(input.action_key, input.instruction);
  const body = buildArtifactRichBodyFromThread(thread);
  return {
    id: `artifact-proposal-${now}-${Math.random().toString(36).slice(2, 8)}`,
    action_key: input.action_key,
    status: "draft",
    comment,
    suggested_body: {
      ...body,
      reason: comment,
      updated_at: now
    },
    instruction: input.instruction?.trim() || undefined,
    created_at: now,
    updated_at: now
  };
}

export function appendArtifactProposal(meta: Thread["meta"] | undefined, proposal: ArtifactProposal): Thread["meta"] {
  return {
    ...(meta ?? {}),
    artifact_proposals: [proposal, ...listArtifactProposals(meta)]
  };
}

export function applyArtifactProposal(
  meta: Thread["meta"] | undefined,
  proposalId: string,
  input: ApplyArtifactProposalInput = {}
): Thread["meta"] {
  const proposals = listArtifactProposals(meta);
  const proposal = proposals.find((item) => item.id === proposalId);
  if (!proposal) return meta ?? {};
  const comment = input.comment?.trim() || proposal.comment;
  const suggestedBody = proposal.suggested_body
    ? {
        ...proposal.suggested_body,
        reason: comment,
        updated_at: new Date().toISOString()
      }
    : proposal.suggested_body;

  return {
    ...(meta ?? {}),
    artifact_rich_body: suggestedBody ?? meta?.artifact_rich_body,
    artifact_proposals: proposals.map((item) =>
      item.id === proposalId
        ? updateProposalStatus({ ...item, comment, suggested_body: suggestedBody }, "applied")
        : item
    )
  };
}

export function dismissArtifactProposal(meta: Thread["meta"] | undefined, proposalId: string): Thread["meta"] {
  return {
    ...(meta ?? {}),
    artifact_proposals: listArtifactProposals(meta).map((item) =>
      item.id === proposalId ? updateProposalStatus(item, "dismissed") : item
    )
  };
}

function updateProposalStatus(proposal: ArtifactProposal, status: ArtifactProposalStatus): ArtifactProposal {
  return {
    ...proposal,
    status,
    updated_at: new Date().toISOString()
  };
}

function buildProposalComment(actionKey: ArtifactActionKey, instruction?: string): string {
  const base = {
    "artifact.clarify_next_move": "AI suggests making the next move explicit and easy to act on.",
    "artifact.extract_lesson": "AI suggests sharpening this into one reusable lesson from the case.",
    "artifact.extract_reusable_pattern": "AI suggests turning this into a reusable success pattern.",
    "artifact.shape_validation": "AI suggests shaping this idea into a concrete validation direction.",
    "artifact.use_in_report": "AI suggests preparing this as report-ready evidence."
  }[actionKey];
  const steering = instruction?.trim();
  return steering ? `${base} User steering: ${steering}` : base;
}
