import { describe, expect, it } from "vitest";
import type { Thread } from "../../types";
import { artifactViewKeys, artifactViewToThreadType, getArtifactModuleByType, threadPreviewText, threadTypeToArtifactView } from "./artifact-modules";

function makeThread(type: Thread["type"], meta: Record<string, unknown>): Thread {
  return {
    id: "thread-1",
    created_at: "2026-05-25T00:00:00.000Z",
    updated_at: "2026-05-25T00:00:00.000Z",
    lead_id: "lead-1",
    type,
    title: "Artifact title",
    description: "legacy description",
    problem: "legacy problem",
    question: "",
    answer: "legacy answer",
    status: "open",
    meta,
    knowledge_tags: [type],
    classification_tags: []
  };
}

describe("artifact modules", () => {
  it("keeps Gaps out of product-facing artifact views while routing legacy gap threads to Follow-up", () => {
    expect(artifactViewKeys).not.toContain("gaps");
    expect(artifactViewToThreadType("followUps")).toBe("follow_up");
    expect(threadTypeToArtifactView("gap")).toBe("followUps");
  });

  it("treats the legacy verification type as a lightweight Insight module", () => {
    const module = getArtifactModuleByType("verification");
    expect(module.requiresTopic).toBe(false);
    expect(module.knowledgeTag).toBe("insight");
    expect(module.detailFields.map((field) => field.label)).toEqual(["Finding", "Reason"]);
    expect(module.validate({ type: "verification", classification_tags: [] }, { selectedTopic: "" })).toBeUndefined();
  });

  it("previews lean badcase content without exposing heavy fields", () => {
    const thread = makeThread("badcase", {
      lean_artifact: {
        type: "badcase",
        title: "Checkout blocked",
        sections: [
          { key: "what_happened", label: "What happened", value: "Checkout button is disabled." },
          { key: "why_it_matters", label: "Why it matters", value: "Users cannot pay." }
        ],
        topic_names: []
      }
    });

    expect(threadPreviewText(thread)).toBe("Checkout button is disabled.");
  });
});
