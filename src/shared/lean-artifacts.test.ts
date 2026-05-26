import { describe, expect, it } from "vitest";
import type { Thread } from "./types";
import {
  buildLeanArtifactFromThread,
  buildThreadInputFromLeanArtifact,
  readLeanArtifactFromThread,
  summarizeCompileFailure
} from "./lean-artifacts";

function makeThread(overrides: Partial<Thread>): Thread {
  return {
    id: "thread-1",
    created_at: "2026-05-25T00:00:00.000Z",
    updated_at: "2026-05-25T00:00:00.000Z",
    lead_id: "lead-1",
    type: "badcase",
    title: "Checkout image issue",
    description: "User sent a screenshot where checkout fails.",
    problem: "Payment CTA is disabled without explanation.",
    question: "",
    answer: "Check the payment eligibility state.",
    status: "open",
    meta: {},
    knowledge_tags: ["badcase"],
    classification_tags: ["Checkout"],
    ...overrides
  };
}

describe("lean artifact helpers", () => {
  it("maps a badcase thread into a lean artifact card", () => {
    const card = buildLeanArtifactFromThread(makeThread({}));

    expect(card).toMatchObject({
      type: "badcase",
      title: "Checkout image issue",
      sections: [
        { key: "what_happened", label: "What happened", value: "User sent a screenshot where checkout fails." },
        { key: "why_it_matters", label: "Why it matters", value: "Payment CTA is disabled without explanation." },
        { key: "lesson_or_next_action", label: "Lesson or next action", value: "Check the payment eligibility state." }
      ],
      topic_names: ["Checkout"]
    });
  });

  it("maps a lean idea card back to legacy thread fields", () => {
    const input = buildThreadInputFromLeanArtifact({
      type: "idea",
      title: "Capture quality loop",
      sections: [
        { key: "idea", label: "Idea", value: "Use correction events to tune future prompts." },
        { key: "why_it_matters", label: "Why it matters", value: "It improves routing without adding heavy forms." },
        { key: "next_action", label: "Next action", value: "Add local feedback events." }
      ],
      topic_names: ["SPA"]
    });

    expect(input).toMatchObject({
      type: "idea",
      title: "Capture quality loop",
      description: "Use correction events to tune future prompts.",
      problem: "It improves routing without adding heavy forms.",
      answer: "Add local feedback events.",
      classification_tags: ["SPA"]
    });
    expect(input.meta?.lean_artifact).toMatchObject({ type: "idea", title: "Capture quality loop" });
  });

  it("prefers stored lean artifact metadata when present", () => {
    const thread = makeThread({
      meta: {
        lean_artifact: {
          type: "follow_up",
          title: "Review SeaTalk reader",
          sections: [{ key: "note", label: "Note", value: "Reader should not start SeaTalk.app." }],
          topic_names: []
        }
      }
    });

    expect(readLeanArtifactFromThread(thread)).toMatchObject({
      type: "follow_up",
      title: "Review SeaTalk reader",
      sections: [{ key: "note", label: "Note", value: "Reader should not start SeaTalk.app." }]
    });
  });

  it("summarizes compile failures without leaking raw prompt data", () => {
    expect(
      summarizeCompileFailure({
        reason: "provider_not_configured",
        stage: "route_transform",
        raw_response: "{\"large\":\"raw\"}"
      })
    ).toEqual("route_transform failed: provider_not_configured");
  });
});
