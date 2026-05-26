import { describe, expect, it } from "vitest";
import {
  buildArtifactRichBodyFromThread,
  getArtifactPrimaryAction,
  readArtifactReuseIntent,
  writeArtifactReuseIntent
} from "./artifact-rich-body";
import type { Thread } from "./types";

function makeThread(overrides: Partial<Thread> = {}): Thread {
  return {
    id: "thread-1",
    created_at: "2026-05-26T09:00:00.000Z",
    updated_at: "2026-05-26T09:05:00.000Z",
    lead_id: "lead-1",
    type: "badcase",
    title: "Checkout retry loops after risk reject",
    description: "User hits retry and sees the same failure loop.",
    problem: "Retry does not recover after a risk reject.",
    question: "",
    answer: "Risk reject state is cached without a clear reset path.",
    status: "open",
    meta: {
      lean_artifact: {
        type: "badcase",
        title: "Checkout retry loops after risk reject",
        sections: [
          { key: "situation", label: "Situation", value: "Retry loops after risk reject." },
          { key: "evidence", label: "Evidence", value: "Screenshot shows repeated failure." },
          { key: "lesson", label: "Lesson", value: "Retry needs a state reset." }
        ],
        topic_names: ["Checkout"],
        reason: "Repeated customer-facing failure with product lesson."
      }
    },
    knowledge_tags: ["badcase"],
    classification_tags: ["Checkout"],
    ...overrides
  };
}

describe("artifact rich body", () => {
  it("builds a rich body from an existing lean artifact", () => {
    const body = buildArtifactRichBodyFromThread(makeThread());

    expect(body.type).toBe("badcase");
    expect(body.title).toContain("Checkout retry");
    expect(body.sections.map((section) => section.title)).toEqual(["Situation", "Evidence", "Lesson"]);
    expect(body.reason).toBe("Repeated customer-facing failure with product lesson.");
  });

  it("uses type-specific primary actions", () => {
    expect(getArtifactPrimaryAction("idea").label).toBe("Shape validation");
    expect(getArtifactPrimaryAction("badcase").label).toContain("Extract");
    expect(getArtifactPrimaryAction("follow_up").label).toContain("Clarify");
  });

  it("stores reuse intent compactly in thread meta", () => {
    const meta = writeArtifactReuseIntent(
      {},
      {
        use_in_report: true,
        push_as_signal: true,
        topic_name: "Checkout",
        note: "Use this as a weekly risk signal.",
        updated_at: "2026-05-26T10:00:00.000Z"
      }
    );

    expect(readArtifactReuseIntent(meta)).toEqual({
      use_in_report: true,
      push_as_signal: true,
      topic_name: "Checkout",
      note: "Use this as a weekly risk signal.",
      updated_at: "2026-05-26T10:00:00.000Z"
    });
  });
});
