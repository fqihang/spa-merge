import { randomUUID } from "node:crypto";
import type { TopicSignalCandidate, TopicSignalHighlightRun } from "../shared/topic-report-composer";
import { clampHighlightNote } from "../shared/topic-report-composer";

export interface HighlightPromptInput {
  topic_name: string;
  signals: TopicSignalCandidate[];
  previous_report_markdown?: string;
  topic_knowledge?: string[];
}

export function formatHighlightPromptInput(input: HighlightPromptInput): string {
  return [
    `Topic: ${input.topic_name}`,
    "",
    "Previous report:",
    input.previous_report_markdown?.trim() || "No previous report available.",
    "",
    "Topic knowledge:",
    ...(input.topic_knowledge?.length ? input.topic_knowledge.map((item) => `- ${item}`) : ["- No extra knowledge provided."]),
    "",
    "Signals:",
    ...input.signals.map(
      (signal) => `- id=${signal.id}; type=${signal.type}; updated_at=${signal.updated_at}; title=${signal.title}; summary=${signal.summary}`
    ),
    "",
    'Return JSON only: {"highlights":[{"signal_id":"thread id","rank":1,"note":"max 25 words"}]}.'
  ].join("\n");
}

export function applyHighlightResponseJson(
  signals: TopicSignalCandidate[],
  content: string,
  meta: { provider?: string; model?: string } = {}
): TopicSignalHighlightRun {
  try {
    const parsed = JSON.parse(content) as { highlights?: Array<{ signal_id?: unknown; rank?: unknown; note?: unknown }> };
    const validIds = new Set(signals.map((signal) => signal.id));
    const highlights = (parsed.highlights ?? [])
      .filter((item) => typeof item.signal_id === "string" && validIds.has(item.signal_id))
      .map((item, index) => ({
        signal_id: item.signal_id as string,
        rank: typeof item.rank === "number" && Number.isFinite(item.rank) ? Math.max(1, Math.trunc(item.rank)) : index + 1,
        note: clampHighlightNote(typeof item.note === "string" ? item.note : "Potentially relevant for this report.")
      }))
      .sort((a, b) => a.rank - b.rank);

    if (highlights.length === 0) {
      return buildHighlightFallbackRun(signals, "empty_llm_highlights", meta);
    }

    return {
      run_id: randomUUID(),
      created_at: new Date().toISOString(),
      source: "llm",
      provider: meta.provider,
      model: meta.model,
      highlights
    };
  } catch {
    return buildHighlightFallbackRun(signals, "invalid_llm_json", meta);
  }
}

export function buildHighlightFallbackRun(
  signals: TopicSignalCandidate[],
  reason: string,
  meta: { provider?: string; model?: string } = {}
): TopicSignalHighlightRun {
  return {
    run_id: randomUUID(),
    created_at: new Date().toISOString(),
    source: "fallback",
    provider: meta.provider,
    model: meta.model,
    reason,
    highlights: signals.slice(0, 50).map((signal, index) => ({
      signal_id: signal.id,
      rank: index + 1,
      note: clampHighlightNote(`${signal.type} signal to review for this report.`)
    }))
  };
}
