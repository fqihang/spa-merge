import type { ProactiveSuggestion } from "../shared/types";

// ─── Navigation / View types ──────────────────────────────────────────────────

export type ViewKey =
  | "inbox"
  | "evidence"
  | "ideas"
  | "gaps"
  | "archive"
  | "whiteboard"
  | "projects"
  | "agent";

export type AgentWorkspaceTab =
  | "chat"
  | "brain"
  | "rules"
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

export type KnowledgeDetailView = Extract<ViewKey, "evidence" | "ideas" | "gaps">;

export type SuggestionKind = ProactiveSuggestion["kind"];
export type SuggestionTarget = ProactiveSuggestion["target"];

// ─── Local-only types ──────────────────────────────────────────────────────────

export type SuggestionScanCache = {
  date: string;
  signature: string;
  suggestions: ProactiveSuggestion[];
};
