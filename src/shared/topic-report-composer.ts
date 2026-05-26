import { readArtifactReuseIntent, type ArtifactReuseIntent } from "./artifact-rich-body";
import type { Thread, ThreadType } from "./types";

export const TOPIC_SIGNAL_LIMIT = 50;
export const TOPIC_SIGNAL_PAGE_SIZE = 10;
export const HIGHLIGHT_NOTE_MAX_WORDS = 25;

export type TopicSignalSourceKind = "thread";

export interface TopicSignalCandidate {
  id: string;
  source_kind: TopicSignalSourceKind;
  source_id: string;
  type: ThreadType;
  title: string;
  summary: string;
  updated_at: string;
  status: string;
  source_ref?: {
    lead_id?: string;
  };
  reuse_intent?: ArtifactReuseIntent;
  highlight_note?: string;
  highlight_rank?: number;
}

export interface TopicSignalHighlight {
  signal_id: string;
  rank: number;
  note: string;
}

export interface TopicSignalHighlightRun {
  run_id: string;
  created_at: string;
  source: "llm" | "fallback";
  provider?: string;
  model?: string;
  reason?: string;
  highlights: TopicSignalHighlight[];
}

export interface TopicSignalPage {
  page: number;
  page_size: number;
  total: number;
  page_count: number;
  items: TopicSignalCandidate[];
}

export interface TopicReportHighlightInput {
  signal_ids: string[];
  previous_report_id?: string;
}

export interface TopicReportHighlightResponse {
  run: TopicSignalHighlightRun;
  signals: TopicSignalCandidate[];
}

export function buildLatestTopicSignals(
  threads: Thread[],
  topicName: string,
  limit = TOPIC_SIGNAL_LIMIT
): TopicSignalCandidate[] {
  const normalizedTopic = normalizeTag(topicName);
  return threads
    .filter((thread) => thread.status !== "archived")
    .filter((thread) => {
      if (!normalizedTopic) {
        return true;
      }
      return thread.classification_tags.map(normalizeTag).includes(normalizedTopic);
    })
    .map(threadToSignal)
    .sort(sortSignals)
    .slice(0, Math.max(0, limit));
}

export function paginateTopicSignals(
  signals: TopicSignalCandidate[],
  requestedPage: number,
  pageSize = TOPIC_SIGNAL_PAGE_SIZE
): TopicSignalPage {
  const safePageSize = Math.max(1, Math.trunc(pageSize) || TOPIC_SIGNAL_PAGE_SIZE);
  const pageCount = Math.max(1, Math.ceil(signals.length / safePageSize));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage) || 1), pageCount);
  const start = (page - 1) * safePageSize;
  return {
    page,
    page_size: safePageSize,
    total: signals.length,
    page_count: pageCount,
    items: signals.slice(start, start + safePageSize)
  };
}

export function applyTopicSignalHighlights(
  signals: TopicSignalCandidate[],
  run: TopicSignalHighlightRun
): TopicSignalCandidate[] {
  const highlightsBySignalId = new Map(run.highlights.map((highlight) => [highlight.signal_id, highlight]));
  return signals
    .map((signal) => {
      const highlight = highlightsBySignalId.get(signal.id);
      if (!highlight) {
        return { ...signal, highlight_note: undefined, highlight_rank: undefined };
      }
      return {
        ...signal,
        highlight_note: clampHighlightNote(highlight.note),
        highlight_rank: highlight.rank
      };
    })
    .sort((a, b) => {
      const rankA = a.highlight_rank ?? Number.MAX_SAFE_INTEGER;
      const rankB = b.highlight_rank ?? Number.MAX_SAFE_INTEGER;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    });
}

export function clampHighlightNote(note: string, maxWords = HIGHLIGHT_NOTE_MAX_WORDS): string {
  const words = note.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) {
    return words.join(" ");
  }
  return words.slice(0, maxWords).join(" ");
}

function threadToSignal(thread: Thread): TopicSignalCandidate {
  const reuseIntent = readArtifactReuseIntent(thread.meta);
  const signal: TopicSignalCandidate = {
    id: thread.id,
    source_kind: "thread",
    source_id: thread.id,
    type: thread.type,
    title: thread.title,
    summary: summarizeThread(thread),
    updated_at: thread.updated_at,
    status: thread.status
  };
  if (reuseIntent.use_in_report || reuseIntent.push_as_signal || reuseIntent.topic_name || reuseIntent.note) {
    signal.reuse_intent = reuseIntent;
  }
  if (thread.lead_id) {
    signal.source_ref = { lead_id: thread.lead_id };
  }
  return signal;
}

function sortSignals(a: TopicSignalCandidate, b: TopicSignalCandidate): number {
  const aScore = reuseIntentScore(a.reuse_intent);
  const bScore = reuseIntentScore(b.reuse_intent);
  if (aScore !== bScore) return bScore - aScore;
  return Date.parse(b.updated_at) - Date.parse(a.updated_at);
}

function reuseIntentScore(intent: ArtifactReuseIntent | undefined): number {
  return (intent?.use_in_report ? 2 : 0) + (intent?.push_as_signal ? 1 : 0);
}

function summarizeThread(thread: Thread): string {
  const leanSummary = summarizeLeanArtifact(thread.meta);
  return firstNonEmpty(leanSummary, thread.description, thread.problem, thread.answer, thread.question, thread.title);
}

function summarizeLeanArtifact(meta: Record<string, unknown>): string {
  const artifact = getRecord(meta.lean_artifact);
  const sections = Array.isArray(artifact?.sections) ? artifact.sections : [];
  const values = sections
    .map((section) => getRecord(section)?.value)
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0);
  return values.join(" ");
}

function firstNonEmpty(...values: Array<string | undefined>): string {
  return values.find((value) => value?.trim())?.trim() ?? "";
}

function normalizeTag(value: string): string {
  return value.trim().toLowerCase();
}

function getRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}
