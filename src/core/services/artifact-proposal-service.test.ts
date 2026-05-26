import { describe, expect, it } from "vitest";
import {
  appendArtifactProposal,
  applyArtifactProposal,
  createArtifactProposal,
  dismissArtifactProposal,
  listArtifactProposals
} from "./artifact-proposal-service";
import type { Thread } from "../../shared/types";

function makeThread(overrides: Partial<Thread> = {}): Thread {
  return {
    id: "thread-1",
    created_at: "2026-05-26T09:00:00.000Z",
    updated_at: "2026-05-26T09:00:00.000Z",
    lead_id: "lead-1",
    type: "badcase",
    title: "Retry loop",
    description: "Retry loops after risk reject.",
    problem: "Users cannot recover.",
    question: "",
    answer: "Reset cached reject state.",
    status: "open",
    meta: {},
    knowledge_tags: ["badcase"],
    classification_tags: ["Checkout"],
    ...overrides
  };
}

describe("artifact proposal service", () => {
  it("creates a natural-language proposal comment", () => {
    const proposal = createArtifactProposal(makeThread(), {
      action_key: "artifact.extract_lesson",
      instruction: "Make the lesson sharper."
    });

    expect(proposal.status).toBe("draft");
    expect(proposal.comment).toContain("lesson");
    expect(proposal.instruction).toBe("Make the lesson sharper.");
    expect(proposal.suggested_body?.reason).toContain("lesson");
  });

  it("applies a proposal into artifact rich body and marks it applied", () => {
    const thread = makeThread();
    const proposal = createArtifactProposal(thread, {
      action_key: "artifact.extract_lesson"
    });
    const metaWithProposal = appendArtifactProposal(thread.meta, proposal);
    const nextMeta = applyArtifactProposal(metaWithProposal, proposal.id);

    expect(listArtifactProposals(nextMeta)[0]?.status).toBe("applied");
    expect(nextMeta?.artifact_rich_body).toMatchObject({
      ...proposal.suggested_body,
      updated_at: expect.any(String)
    });
  });

  it("applies a human-edited proposal comment into the rich body reason", () => {
    const thread = makeThread();
    const proposal = createArtifactProposal(thread, {
      action_key: "artifact.extract_lesson"
    });
    const metaWithProposal = appendArtifactProposal(thread.meta, proposal);
    const nextMeta = applyArtifactProposal(metaWithProposal, proposal.id, {
      comment: "Sharper human-approved lesson."
    });

    expect(listArtifactProposals(nextMeta)[0]?.comment).toBe("Sharper human-approved lesson.");
    expect(nextMeta?.artifact_rich_body).toMatchObject({
      reason: "Sharper human-approved lesson."
    });
  });

  it("dismisses a proposal without changing artifact rich body", () => {
    const thread = makeThread();
    const proposal = createArtifactProposal(thread, {
      action_key: "artifact.extract_lesson"
    });
    const metaWithProposal = appendArtifactProposal(thread.meta, proposal);
    const nextMeta = dismissArtifactProposal(metaWithProposal, proposal.id);

    expect(listArtifactProposals(nextMeta)[0]?.status).toBe("dismissed");
    expect(nextMeta?.artifact_rich_body).toBeUndefined();
  });
});
