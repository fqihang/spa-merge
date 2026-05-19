import type {
  BrainConfigResponse,
  BrainProvider,
  Lead,
  MemoryEntry,
  Project,
  ProjectTopicKey,
  ProactiveSuggestion,
  Thread,
  WeeklyReport
} from "../../shared/types";
import { truncateText, formatDisplayTags } from "./display";
import { isEvidenceEntry, findRelatedEvidenceGroup, hoursSince } from "./lead-utils";
import { suggestionScanCacheKey } from "../app-constants";
import type { SuggestionScanCache } from "../app-types";

// ─── Brain provider selection ──────────────────────────────────────────────────

export function selectInitialBrainProvider(config: BrainConfigResponse): BrainProvider {
  return (
    Object.values(config.providers).find((item) => item.enabled)?.provider ??
    Object.values(config.providers).find((item) => item.configured)?.provider ??
    "openai"
  );
}

// ─── Local proactive suggestions ──────────────────────────────────────────────

export function buildProactiveSuggestions({
  entries,
  leads,
  threads,
  projects
}: {
  entries: MemoryEntry[];
  leads: Lead[];
  threads: Thread[];
  projects: Project[];
}): ProactiveSuggestion[] {
  const suggestions: ProactiveSuggestion[] = [];

  const openLead = leads.find(
    (lead) =>
      (lead.status === "inbox" || lead.status === "triaged") &&
      lead.raw_content.trim().length > 40 &&
      hoursSince(lead.updated_at || lead.created_at) >= 12
  );
  if (openLead) {
    suggestions.push({
      id: `follow-up-${openLead.id}`,
      kind: "follow_up",
      title: `Process "${openLead.summary || "new lead"}"`,
      summary:
        "This lead is still waiting for routing. Decide whether it should become a note, an idea, a gap, or a follow-up task.",
      evidence: [
        `Lead status: ${openLead.status}`,
        truncateText(openLead.raw_content || openLead.summary, 120),
        openLead.knowledge_tags.length
          ? `Knowledge tags: ${formatDisplayTags(openLead.knowledge_tags.slice(0, 3))}`
          : "No reviewed knowledge tag yet"
      ],
      prompt: `Process this Lead into the right artifact. Preserve source truth, identify whether it is a note, idea, gap, decision, todo, or follow-up, and recommend the next user-visible action:\n\n${openLead.raw_content}`,
      confidence: "high",
      approval: "local",
      target: { kind: "lead", id: openLead.id }
    });
  }

  const openGap = threads.find(
    (thread) =>
      thread.type === "gap" &&
      thread.status === "open" &&
      [thread.question, thread.description, thread.title].join(" ").trim().length > 12
  );
  if (openGap) {
    suggestions.push({
      id: `gap-${openGap.id}`,
      kind: "knowledge_gap",
      title: `Clarify "${openGap.title}"`,
      summary:
        "An unresolved gap is blocking cleaner knowledge compilation. Turn it into one precise question or a small evidence request.",
      evidence: [
        openGap.question || openGap.description || "Open gap without a clear question",
        openGap.classification_tags[0]
          ? `Project/topic: ${openGap.classification_tags[0]}`
          : "No project/topic classification",
        `Status: ${openGap.status}`
      ],
      prompt: `Help me resolve this knowledge gap. Ask the smallest useful clarification question and suggest what evidence would close it:\n\n${openGap.question || openGap.description || openGap.title}`,
      confidence: "medium",
      approval: "local",
      target: { kind: "thread", id: openGap.id, threadType: openGap.type }
    });
  }

  const activeProject = projects.find((project) => {
    if (project.status !== "active" || project.name === "Inbox") return false;
    const projectEvidenceCount = entries.filter(
      (entry) => entry.project === project.name && entry.status !== "archived"
    ).length;
    const projectLeadCount = leads.filter((lead) => lead.classification_tags.includes(project.name)).length;
    return projectEvidenceCount + projectLeadCount >= 3;
  });
  if (activeProject) {
    const projectEvidence = entries
      .filter((entry) => entry.project === activeProject.name && entry.status !== "archived")
      .slice(0, 4);
    suggestions.push({
      id: `report-${activeProject.id}`,
      kind: "report_review",
      title: `Check report readiness for ${activeProject.name}`,
      summary:
        "A Project workspace should be able to produce a source-backed report. Review whether the recent notes are enough before drafting.",
      evidence: [
        `${projectEvidence.length} confirmed knowledge items in ${activeProject.name}`,
        ...projectEvidence.slice(0, 2).map((entry) => truncateText(entry.summary || entry.raw_content, 80))
      ],
      prompt: `Review whether ${activeProject.name} has enough confirmed knowledge to generate a weekly report. List section readiness, identify gaps, and recommend the next action.`,
      confidence: "medium",
      approval: "local",
      target: { kind: "project", id: activeProject.id, name: activeProject.name }
    });
  }

  const evidenceGroup = findRelatedEvidenceGroup(entries);
  const evidenceEntry = evidenceGroup[0];
  if (evidenceEntry && evidenceGroup.length >= 2) {
    suggestions.push({
      id: `map-${evidenceEntry.id}`,
      kind: "knowledge_map",
      title: "Map a cluster of related notes",
      summary:
        "Multiple related notes may be easier to reason about spatially with questions and relationships around them.",
      evidence: [
        `${entryTypeLabel(evidenceEntry.type)}: ${truncateText(evidenceEntry.summary || evidenceEntry.raw_content, 110)}`,
        `${evidenceGroup.length} related notes`,
        evidenceEntry.topics.length
          ? `Topics: ${formatDisplayTags(evidenceEntry.topics.slice(0, 3))}`
          : "No topic tags"
      ],
      prompt: `Create a whiteboard thinking map around these related notes. Include known facts, open questions, relationships, missing context, and recommended next cards:\n\n${evidenceGroup.map((entry) => `- ${entry.summary || entry.raw_content}`).join("\n")}`,
      confidence: "medium",
      approval: "local",
      target: { kind: "whiteboard" }
    });
  }

  const toolSource = [...leads, ...entries].find((item) =>
    [item.summary, item.raw_content].join(" ").match(/code|bug|404|api|开发|编程|报错|实现|测试/i)
  );
  if (toolSource) {
    suggestions.push({
      id: `tool-${toolSource.id}`,
      kind: "tool",
      title: "Delegate technical investigation to Codex",
      summary:
        "This looks like code inspection, reproduction, or local implementation work, so SPA should package it as a tool prompt instead of only chatting.",
      evidence: [
        truncateText(toolSource.summary || toolSource.raw_content, 120),
        "Suggested tool: Codex/local code workspace",
        "Requires user approval before invoking external or workspace-changing action"
      ],
      prompt: `Codex task prompt:\n\nInspect the local SPA codebase for the issue described below. Reproduce if possible, make the smallest safe fix, update PRD/change log if the behavior changes, and run typecheck/build.\n\nContext:\n${toolSource.raw_content}`,
      confidence: "medium",
      approval: "approval_required",
      target: { kind: "agent", tab: "chat" }
    });
  }

  const reviewedIdea = threads.find((thread) => {
    if (thread.type !== "idea" || thread.status === "archived") return false;
    const text = [thread.title, thread.description, thread.problem, thread.classification_tags.join(" ")]
      .join(" ")
      .toLocaleLowerCase();
    return /group|merge|share|cloud|portal|pic|团队|协作|共享|合并/.test(text);
  });
  if (reviewedIdea) {
    suggestions.push({
      id: `merge-${reviewedIdea.id}`,
      kind: "merge_candidate",
      title: "Prepare a shareable merge candidate",
      summary:
        "Some local thinking may later be promoted into a group portal, but it needs privacy review and a clean summary first.",
      evidence: [
        `Idea: ${reviewedIdea.title}`,
        "Destination: future group/cloud portal",
        "External sharing requires explicit approval"
      ],
      prompt:
        "Prepare this as a possible group merge candidate. Separate private context from shareable facts, list source evidence, open questions, suggested group action, and privacy risks.",
      confidence: "low",
      approval: "external_approval",
      target: { kind: "thread", id: reviewedIdea.id, threadType: reviewedIdea.type }
    });
  }

  return suggestions.slice(0, 3);
}

// ─── Suggestion scan signature ─────────────────────────────────────────────────

export function buildSuggestionScanSignature({
  entries,
  leads,
  threads,
  projects
}: {
  entries: MemoryEntry[];
  leads: Lead[];
  threads: Thread[];
  projects: Project[];
}): string {
  const latest = [...entries, ...leads, ...threads, ...projects].reduce((current, item) => {
    const updatedAt = new Date(item.updated_at).getTime();
    return Number.isFinite(updatedAt) && updatedAt > current ? updatedAt : current;
  }, 0);
  return [entries.length, leads.length, threads.length, projects.length, latest].join(":");
}

export function localDateKey(): string {
  const date = new Date();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function readSuggestionScanCache(): SuggestionScanCache | undefined {
  try {
    const raw = window.localStorage.getItem(suggestionScanCacheKey);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<SuggestionScanCache>;
    if (!parsed.date || !parsed.signature || !Array.isArray(parsed.suggestions)) return undefined;
    return parsed as SuggestionScanCache;
  } catch {
    return undefined;
  }
}

export function writeSuggestionScanCache(cache: SuggestionScanCache): void {
  try {
    window.localStorage.setItem(suggestionScanCacheKey, JSON.stringify(cache));
  } catch {
    // Local cache is an optimization; Suggestions still render from in-memory state.
  }
}

// ─── Report readiness ──────────────────────────────────────────────────────────

export function buildMemberPushReadiness(
  sourceEntries: MemoryEntry[],
  weekReports: WeeklyReport[],
  topicKeys: ProjectTopicKey[]
): {
  title: string;
  ready: boolean;
  nextAction: string;
  route?: { topicGroupKey: string; memberKey: string };
  checks: Array<{ label: string; detail: string; state: "ready" | "blocked" }>;
} {
  const routeKey = topicKeys.find((key) => key.enabled && key.merge_trigger && parsePushRouteKey(key.push_route_key));
  const route = parsePushRouteKey(routeKey?.push_route_key);
  const readyReport = weekReports.find((report) => report.status === "ready");
  const draftReport = weekReports.find((report) => report.status === "draft");
  const materialReady = sourceEntries.length >= 3;
  const reportReady = Boolean(readyReport);
  const routeReady = Boolean(route);
  const ready = materialReady && reportReady && routeReady;

  let nextAction = "Ready for explicit push approval.";
  if (!routeReady) nextAction = "Save the Portal push route key in Project / topic keys.";
  else if (!materialReady) nextAction = "Capture or confirm more weekly source material before push.";
  else if (!readyReport && !draftReport) nextAction = "Generate this project's weekly report draft.";
  else if (!readyReport) nextAction = "Review the draft and mark the weekly report ready.";

  return {
    title: ready ? "Project is ready for weekly push" : "Prepare this project before weekly push",
    ready,
    nextAction,
    route,
    checks: [
      {
        label: "Material",
        detail: `${sourceEntries.length} source items in this report window`,
        state: materialReady ? "ready" : "blocked"
      },
      {
        label: "Report",
        detail: readyReport
          ? `Weekly report "${readyReport.title}" is ready`
          : draftReport
            ? `Draft report "${draftReport.title}" needs review`
            : "No weekly report generated",
        state: reportReady ? "ready" : "blocked"
      },
      {
        label: "Route",
        detail: route
          ? `Push route: ${route.topicGroupKey} / ${route.memberKey}`
          : "No push route key configured",
        state: routeReady ? "ready" : "blocked"
      }
    ]
  };
}

export function parsePushRouteKey(route?: string): { topicGroupKey: string; memberKey: string } | undefined {
  const trimmed = route?.trim();
  if (!trimmed) return undefined;
  const [topicGroupKey, memberKey, extra] = trimmed.split("/");
  if (!topicGroupKey || !memberKey || extra) return undefined;
  if (!topicGroupKey.includes(".") && topicGroupKey.length < 2) return undefined;
  return { topicGroupKey, memberKey };
}

// ─── Misc report utils ─────────────────────────────────────────────────────────

export function upsertWeeklyReport(reports: WeeklyReport[], report: WeeklyReport): WeeklyReport[] {
  return [report, ...reports.filter((item) => item.id !== report.id)].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at)
  );
}

export function isEntryInsideDateWindow(entry: MemoryEntry, from: string, to: string): boolean {
  const occurredAt = entry.occurred_at || entry.created_at;
  return occurredAt.slice(0, 10) >= from && occurredAt.slice(0, 10) <= to;
}

// ─── Internal: imported by buildProactiveSuggestions ──────────────────────────

function entryTypeLabel(type: MemoryEntry["type"]): string {
  const map: Record<string, string> = {
    progress: "Progress",
    risk: "Risk",
    idea: "Idea",
    evidence: "Note",
    badcase: "Negative note",
    goodcase: "Positive note",
    decision: "Decision",
    todo: "Todo",
    gap: "Gap",
    note: "Note"
  };
  return map[type] ?? type;
}
