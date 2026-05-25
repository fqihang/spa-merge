import type { ProactiveSuggestion } from "../shared/types";

// ─── Navigation / View types ──────────────────────────────────────────────────

export type ViewKey =
  | "inbox"
  | "evidence"
  | "followUps"
  | "badcases"
  | "goodcases"
  | "ideas"
  | "verifications"
  | "archive"
  | "whiteboard"
  | "metrics"
  | "projects"
  | "agent";

export type AgentWorkspaceTab =
  | "chat"
  | "brain"
  | "rules"
  | "capture"
  | "integrations"
  | "agent-api"
  | "suggestions"
  | "agent";

export type ProjectWorkspaceTab =
  | "overview"
  | "leads"
  | "knowledge"
  | "threads"
  | "reports"
  | "agent-runs"
  | "access";

export type KnowledgeDetailView = Extract<ViewKey, "evidence" | "followUps" | "badcases" | "goodcases" | "ideas" | "verifications">;

export type SuggestionKind = ProactiveSuggestion["kind"];
export type SuggestionTarget = ProactiveSuggestion["target"];

// ─── Local-only types ──────────────────────────────────────────────────────────

export type SuggestionScanCache = {
  date: string;
  signature: string;
  suggestions: ProactiveSuggestion[];
};
