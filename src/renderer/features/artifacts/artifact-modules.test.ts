import { describe, expect, it } from "vitest";
import { artifactViewKeys, artifactViewToThreadType, getArtifactModuleByType, threadTypeToArtifactView } from "./artifact-modules";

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
    expect(module.createFields.map((field) => field.label)).toContain("Key finding");
    expect(module.validate({ type: "verification", classification_tags: [] }, { selectedTopic: "" })).toBeUndefined();
  });
});
