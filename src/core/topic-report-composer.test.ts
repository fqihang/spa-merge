import { describe, expect, it } from "vitest";
import type { TopicSignalCandidate } from "../shared/topic-report-composer";
import { applyHighlightResponseJson, buildHighlightFallbackRun, formatHighlightPromptInput } from "./topic-report-composer";

const signals: TopicSignalCandidate[] = [
  {
    id: "thread-1",
    source_kind: "thread",
    source_id: "thread-1",
    type: "badcase",
    title: "Logout risk",
    summary: "SeaTalk app launch may cause logout.",
    updated_at: "2026-05-26T08:00:00.000Z",
    status: "open"
  },
  {
    id: "thread-2",
    source_kind: "thread",
    source_id: "thread-2",
    type: "idea",
    title: "Capture supply layer",
    summary: "Capture sources should feed the product.",
    updated_at: "2026-05-26T07:00:00.000Z",
    status: "open"
  }
];

describe("topic report AI highlight", () => {
  it("formats compact prompt input with previous report context", () => {
    const input = formatHighlightPromptInput({
      topic_name: "Growth",
      signals,
      previous_report_markdown: "Last report emphasized Capture and SeaTalk.",
      topic_knowledge: ["Capture is strategic."]
    });

    expect(input).toContain("Topic: Growth");
    expect(input).toContain("Previous report");
    expect(input).toContain("thread-1");
  });

  it("normalizes valid LLM highlight JSON", () => {
    const run = applyHighlightResponseJson(
      signals,
      '{"highlights":[{"signal_id":"thread-2","rank":1,"note":"Matches current capture strategy."}]}',
      { provider: "custom", model: "gpt-test" }
    );

    expect(run.source).toBe("llm");
    expect(run.highlights[0]).toMatchObject({ signal_id: "thread-2", rank: 1 });
  });

  it("falls back when LLM JSON is invalid", () => {
    const run = applyHighlightResponseJson(signals, "not-json", { provider: "custom", model: "gpt-test" });

    expect(run.source).toBe("fallback");
    expect(run.highlights).toHaveLength(2);
    expect(run.reason).toBe("invalid_llm_json");
  });

  it("builds fallback highlights from newest signals", () => {
    const run = buildHighlightFallbackRun(signals, "provider_not_configured");

    expect(run.source).toBe("fallback");
    expect(run.highlights[0]?.signal_id).toBe("thread-1");
    expect(run.highlights[0]?.note.length).toBeGreaterThan(0);
  });
});
