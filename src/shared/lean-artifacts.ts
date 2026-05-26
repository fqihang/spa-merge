import type { LeadCompileTargetType, Thread, ThreadInput, ThreadType } from "./types";

export type LeanArtifactType = Exclude<LeadCompileTargetType, "lead">;

export interface LeanArtifactSection {
  key: string;
  label: string;
  value: string;
}

export interface LeanArtifactCard {
  type: LeanArtifactType;
  title: string;
  sections: LeanArtifactSection[];
  topic_names: string[];
  next_action?: string;
  due_date?: string;
  reason?: string;
}

export interface CompileStageTrace {
  stage: "normalize" | "understand" | "route_transform" | "materialize";
  status: "ok" | "warning" | "failed";
  summary: string;
  warnings?: string[];
}

export interface CompileWorkflowTrace {
  version: "inbox-compile-v1";
  generated_at: string;
  stages: CompileStageTrace[];
  provider?: string;
  model?: string;
  prompt_key?: string;
  prompt_version?: string;
}

export interface CompileFailureSummary {
  stage?: string;
  reason?: string;
  raw_response?: string;
}

const sectionLabels: Record<LeanArtifactType, Record<string, string>> = {
  follow_up: {
    note: "Note",
    next_action: "Next action",
    due_date: "Due date"
  },
  badcase: {
    what_happened: "What happened",
    why_it_matters: "Why it matters",
    lesson_or_next_action: "Lesson or next action"
  },
  goodcase: {
    what_worked: "What worked",
    why_it_matters: "Why it matters",
    reusable_hint: "Reusable hint"
  },
  idea: {
    idea: "Idea",
    why_it_matters: "Why it matters",
    next_action: "Next action"
  },
  verification: {
    finding: "Finding",
    reason: "Reason"
  }
};

const primaryKeys: Record<LeanArtifactType, [string, string, string]> = {
  follow_up: ["note", "next_action", "due_date"],
  badcase: ["what_happened", "why_it_matters", "lesson_or_next_action"],
  goodcase: ["what_worked", "why_it_matters", "reusable_hint"],
  idea: ["idea", "why_it_matters", "next_action"],
  verification: ["finding", "reason", "next_action"]
};

export function isLeanArtifactType(value: unknown): value is LeanArtifactType {
  return value === "follow_up" || value === "badcase" || value === "goodcase" || value === "idea" || value === "verification";
}

export function normalizeLeanArtifactCard(input: unknown, fallbackType: ThreadType = "follow_up"): LeanArtifactCard | undefined {
  if (!input || typeof input !== "object") return undefined;
  const record = input as Record<string, unknown>;
  const type = isLeanArtifactType(record.type) ? record.type : isLeanArtifactType(fallbackType) ? fallbackType : "follow_up";
  const title = typeof record.title === "string" && record.title.trim() ? record.title.trim() : `${type} artifact`;
  const sections = Array.isArray(record.sections)
    ? record.sections.map((section) => normalizeSection(section)).filter((section): section is LeanArtifactSection => Boolean(section))
    : [];
  const topicNames = Array.isArray(record.topic_names)
    ? record.topic_names.filter((topic): topic is string => typeof topic === "string" && Boolean(topic.trim())).map((topic) => topic.trim())
    : [];

  return {
    type,
    title,
    sections,
    topic_names: topicNames,
    next_action: typeof record.next_action === "string" ? record.next_action.trim() : undefined,
    due_date: typeof record.due_date === "string" ? record.due_date.trim() : undefined,
    reason: typeof record.reason === "string" ? record.reason.trim() : undefined
  };
}

export function buildLeanArtifactFromThread(thread: Thread): LeanArtifactCard {
  const stored = readLeanArtifactFromThread(thread);
  if (stored) return stored;

  const type = isLeanArtifactType(thread.type) ? thread.type : "follow_up";
  const keys = primaryKeys[type];
  const values = [thread.description, thread.problem, thread.answer];
  const labels = sectionLabels[type];
  const sections = keys
    .map((key, index) => ({
      key,
      label: labels[key] ?? key,
      value: values[index]?.trim() ?? ""
    }))
    .filter((section) => section.value);

  return {
    type,
    title: thread.title,
    sections,
    topic_names: thread.classification_tags
  };
}

export function readLeanArtifactFromThread(thread: Thread): LeanArtifactCard | undefined {
  return normalizeLeanArtifactCard(thread.meta?.lean_artifact, thread.type);
}

export function buildThreadInputFromLeanArtifact(card: LeanArtifactCard, leadId?: string): ThreadInput {
  const keys = primaryKeys[card.type];
  const values = keys.map((key) => readSection(card, key));
  return {
    lead_id: leadId,
    type: card.type,
    title: card.title,
    description: values[0] ?? "",
    problem: values[1] ?? "",
    question: "",
    answer: values[2] ?? card.next_action ?? "",
    knowledge_tags: [card.type],
    classification_tags: card.topic_names,
    meta: {
      lean_artifact: card
    }
  };
}

export function readSection(card: LeanArtifactCard, key: string): string {
  return card.sections.find((section) => section.key === key)?.value?.trim() ?? "";
}

export function summarizeCompileFailure(failure: CompileFailureSummary): string {
  const stage = failure.stage?.trim() || "compile";
  const reason = failure.reason?.trim() || "unknown_error";
  return `${stage} failed: ${reason}`;
}

function normalizeSection(input: unknown): LeanArtifactSection | undefined {
  if (!input || typeof input !== "object") return undefined;
  const record = input as Record<string, unknown>;
  if (typeof record.key !== "string" || typeof record.value !== "string") return undefined;
  const key = record.key.trim();
  const value = record.value.trim();
  if (!key || !value) return undefined;
  return {
    key,
    label: typeof record.label === "string" && record.label.trim() ? record.label.trim() : key,
    value
  };
}
