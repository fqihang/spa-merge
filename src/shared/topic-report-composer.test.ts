import { describe, expect, it } from "vitest";
import type { Thread } from "./types";
import {
  applyTopicSignalHighlights,
  buildLatestTopicSignals,
  clampHighlightNote,
  paginateTopicSignals,
  TOPIC_SIGNAL_LIMIT,
  TOPIC_SIGNAL_PAGE_SIZE
} from "./topic-report-composer";

function thread(input: Partial<Thread> & Pick<Thread, "id" | "type" | "title" | "updated_at">): Thread {
  return {
    id: input.id,
    created_at: input.created_at ?? input.updated_at,
    updated_at: input.updated_at,
    lead_id: input.lead_id,
    type: input.type,
    title: input.title,
    description: input.description ?? "",
    problem: input.problem ?? "",
    question: input.question ?? "",
    answer: input.answer ?? "",
    status: input.status ?? "open",
    meta: input.meta ?? {},
    knowledge_tags: input.knowledge_tags ?? [],
    classification_tags: input.classification_tags ?? ["Growth"]
  };
}

describe("topic report composer signal lane", () => {
  it("builds latest 50 topic signals in newest-first order", () => {
    const threads = Array.from({ length: 55 }, (_, index) =>
      thread({
        id: `thread-${index}`,
        type: index % 2 === 0 ? "idea" : "badcase",
        title: `Signal ${index}`,
        description: `Description ${index}`,
        updated_at: new Date(Date.UTC(2026, 4, 1, 0, index)).toISOString()
      })
    );

    const signals = buildLatestTopicSignals(threads, "Growth");

    expect(signals).toHaveLength(TOPIC_SIGNAL_LIMIT);
    expect(signals[0]?.id).toBe("thread-54");
    expect(signals.at(-1)?.id).toBe("thread-5");
  });

  it("surfaces artifacts marked for report or signal before unmarked latest items", () => {
    const signals = buildLatestTopicSignals(
      [
        thread({
          id: "newer",
          type: "idea",
          title: "Newer unmarked signal",
          updated_at: "2026-05-26T10:00:00.000Z"
        }),
        thread({
          id: "marked",
          type: "badcase",
          title: "Marked checkout risk",
          updated_at: "2026-05-25T10:00:00.000Z",
          meta: {
            artifact_reuse_intent: {
              use_in_report: true,
              push_as_signal: true,
              topic_name: "Growth",
              note: "Use as weekly signal."
            }
          }
        })
      ],
      "Growth"
    );

    expect(signals[0]?.id).toBe("marked");
    expect(signals[0]?.reuse_intent).toMatchObject({
      use_in_report: true,
      push_as_signal: true,
      topic_name: "Growth"
    });
  });

  it("paginates 10 signals per page", () => {
    const signals = buildLatestTopicSignals(
      Array.from({ length: 22 }, (_, index) =>
        thread({
          id: `thread-${index}`,
          type: "idea",
          title: `Signal ${index}`,
          updated_at: new Date(Date.UTC(2026, 4, 1, 0, index)).toISOString()
        })
      ),
      "Growth"
    );

    expect(paginateTopicSignals(signals, 1).items).toHaveLength(TOPIC_SIGNAL_PAGE_SIZE);
    expect(paginateTopicSignals(signals, 3).items).toHaveLength(2);
    expect(paginateTopicSignals(signals, 0).page).toBe(1);
  });

  it("applies highlight notes without mutating original signal records", () => {
    const [signal] = buildLatestTopicSignals(
      [
        thread({
          id: "thread-1",
          type: "badcase",
          title: "Checkout issue",
          updated_at: "2026-05-26T08:00:00.000Z"
        })
      ],
      "Growth"
    );

    const highlighted = applyTopicSignalHighlights([signal], {
      run_id: "highlight-1",
      created_at: "2026-05-26T09:00:00.000Z",
      source: "llm",
      highlights: [{ signal_id: "thread-1", rank: 1, note: "Important risk for this week's report." }]
    });

    expect(signal.highlight_note).toBeUndefined();
    expect(highlighted[0]?.highlight_note).toBe("Important risk for this week's report.");
    expect(highlighted[0]?.highlight_rank).toBe(1);
  });

  it("clamps highlight notes to 25 words", () => {
    const note =
      "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six";
    expect(clampHighlightNote(note).split(/\s+/)).toHaveLength(25);
  });
});
