import type { EntryType, MemoryEntry, Thread, TopicReportComposerTrace, WeeklyDraft, WeeklyDraftInput, WeeklyTemplate } from "../shared/types";
import { addDays, fromDateInputValue, toDateInputValue } from "./date";
import { inferTemplateEntryTypes, normalizeWeeklyTemplateFormat, parseWeeklyTemplateImport } from "./weekly";

const typeHeadings: Record<EntryType, string> = {
  progress: "本周进展",
  decision: "关键决策",
  risk: "风险与阻塞",
  evidence: "证据素材",
  badcase: "反向证据",
  goodcase: "正向证据",
  idea: "Idea",
  gap: "待补充事项",
  todo: "下周计划",
  note: "补充记录"
};

export function buildWeeklyDraft(input: WeeklyDraftInput, entries: MemoryEntry[], template?: WeeklyTemplate, selectedThreads: Thread[] = []): WeeklyDraft {
  const start = fromDateInputValue(input.weekStart);
  const end = addDays(start, 6);
  const weekStart = toDateInputValue(start);
  const weekEnd = toDateInputValue(end);
  const sourceIds = entries.map((entry) => entry.id);
  const selectedThreadIds = selectedThreads.map((thread) => thread.id);
  const focusNotes = input.focus_notes?.trim() ?? "";
  const focusNotesPushSignal = input.focus_notes_push_signal ?? false;
  const composerTrace: TopicReportComposerTrace = {
    ...(input.composer_trace ?? {}),
    selected_signal_ids: selectedThreadIds,
    focus_notes_push_signal: focusNotesPushSignal
  };

  if (input.portalMemberTemplate?.markdown.trim()) {
    const parsed = parseWeeklyTemplateImport({
      source_type: "markdown",
      name: input.portalMemberTemplate.label,
      content: input.portalMemberTemplate.markdown
    });
    const spaFormat = normalizeWeeklyTemplateFormat(parsed.spa_format, input.portalMemberTemplate.label);
    return buildTemplatedWeeklyDraft(
      input,
      entries,
      {
        id: `portal-${input.portalMemberTemplate.role_key}`,
        created_at: new Date(0).toISOString(),
        updated_at: new Date(0).toISOString(),
        name: input.portalMemberTemplate.label,
        description: `Portal canonical member role template: ${input.portalMemberTemplate.role_key}`,
        source_type: "markdown",
        raw_content: input.portalMemberTemplate.markdown,
        spa_format: { ...spaFormat, title: input.portalMemberTemplate.label },
        parse_status: "parsed",
        parse_notes: "Resolved from Merge Portal route-key metadata.",
        status: "active"
      },
      weekStart,
      weekEnd,
      sourceIds,
      selectedThreads,
      focusNotes,
      focusNotesPushSignal,
      composerTrace
    );
  }

  if (template) {
    return buildTemplatedWeeklyDraft(input, entries, template, weekStart, weekEnd, sourceIds, selectedThreads, focusNotes, focusNotesPushSignal, composerTrace);
  }

  const projects = groupByProject(entries);
  const lines: string[] = [
    `# 周报初版 (${weekStart} - ${weekEnd})`,
    "",
    "## 本周重点",
    ...buildHighlights(entries),
    "",
    ...(focusNotes ? ["## Report focus notes", focusNotes, ""] : []),
    ...buildSelectedSignalSection(selectedThreads)
  ];

  for (const [project, projectEntries] of projects) {
    lines.push(`## ${project}`);
    lines.push("");

    for (const type of ["progress", "decision", "risk", "evidence", "badcase", "goodcase", "gap", "todo", "idea", "note"] as EntryType[]) {
      const typedEntries = projectEntries.filter((entry) => entry.type === type);
      if (typedEntries.length === 0) continue;

      lines.push(`### ${typeHeadings[type]}`);
      for (const entry of typedEntries) {
        lines.push(`- ${entry.summary}`);
      }
      lines.push("");
    }

    const missing = missingSignals(projectEntries);
    if (missing.length > 0) {
      lines.push("### 待补充");
      for (const item of missing) {
        lines.push(`- ${item}`);
      }
      lines.push("");
    }
  }

  lines.push("## 跨项目沉淀");
  lines.push(...buildKnowledgeSection(entries));
  lines.push("");
  lines.push("## 需要协同/决策");
  lines.push(...buildDecisionNeeds(entries));

  return {
    week_start: weekStart,
    week_end: weekEnd,
    title: `Weekly ${weekStart}`,
    draft_markdown: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n",
    status: "draft",
    source_entry_ids: sourceIds,
    source_thread_ids: selectedThreadIds,
    focus_notes: focusNotes,
    focus_notes_push_signal: focusNotesPushSignal,
    composer_trace: composerTrace
  };
}

function buildTemplatedWeeklyDraft(
  input: WeeklyDraftInput,
  entries: MemoryEntry[],
  template: WeeklyTemplate,
  weekStart: string,
  weekEnd: string,
  sourceIds: string[],
  selectedThreads: Thread[],
  focusNotes: string,
  focusNotesPushSignal: boolean,
  composerTrace: TopicReportComposerTrace
): WeeklyDraft {
  const templateTitle = template.spa_format.title || template.name;
  const lines: string[] = [`# ${templateTitle} (${weekStart} - ${weekEnd})`, ""];
  if (focusNotes) {
    lines.push("## Report focus notes", focusNotes, "");
  }
  lines.push(...buildSelectedSignalSection(selectedThreads));

  for (const section of template.spa_format.sections) {
    lines.push(`## ${section.title}`);
    const sectionTypes = inferTemplateEntryTypes(section);

    if (section.kind === "highlights") {
      lines.push(...buildHighlights(entries), "");
      continue;
    }

    const sectionEntries = sectionTypes.length > 0 ? entries.filter((entry) => sectionTypes.includes(entry.type)) : [];
    if (sectionEntries.length === 0) {
      lines.push(section.required ? "- 待补充。" : "- 暂无相关素材。", "");
      continue;
    }

    for (const [project, projectEntries] of groupByProject(sectionEntries)) {
      lines.push(`### ${project}`);
      for (const entry of projectEntries.slice(0, 12)) {
        lines.push(`- [${entry.type}] ${entry.summary}`);
      }
      lines.push("");
    }
  }

  lines.push("## AI Review 建议");
  lines.push("- 待生成。");

  return {
    week_start: weekStart,
    week_end: weekEnd,
    title: `${templateTitle} ${weekStart}`,
    draft_markdown: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n",
    status: "draft",
    source_entry_ids: sourceIds,
    source_thread_ids: selectedThreads.map((thread) => thread.id),
    focus_notes: focusNotes,
    focus_notes_push_signal: focusNotesPushSignal,
    composer_trace: composerTrace
  };
}

function buildSelectedSignalSection(threads: Thread[]): string[] {
  if (threads.length === 0) {
    return [];
  }
  return [
    "## Selected Topic signals",
    ...threads.map((thread) => `- [${thread.type}] ${thread.title}: ${formatThreadSummary(thread)}`),
    ""
  ];
}

function formatThreadSummary(thread: Thread): string {
  return [thread.description, thread.problem, thread.answer, thread.question]
    .map((value) => value.trim())
    .find(Boolean) ?? thread.title;
}

function groupByProject(entries: MemoryEntry[]): Map<string, MemoryEntry[]> {
  const groups = new Map<string, MemoryEntry[]>();
  for (const entry of entries) {
    const project = formatEntryProject(entry);
    groups.set(project, [...(groups.get(project) ?? []), entry]);
  }
  return groups;
}

function buildHighlights(entries: MemoryEntry[]): string[] {
  const importantTypes = new Set<EntryType>(["progress", "decision", "evidence", "goodcase", "risk"]);
  const highlights = entries
    .filter((entry) => importantTypes.has(entry.type))
    .slice(0, 6)
    .map((entry) => `- [${formatEntryProject(entry)}] ${entry.summary}`);

  return highlights.length > 0 ? highlights : ["- 本周素材不足，建议补充关键进展、结果和下周计划。"];
}

function missingSignals(entries: MemoryEntry[]): string[] {
  const types = new Set(entries.map((entry) => entry.type));
  const missing: string[] = [];

  if (!types.has("progress")) missing.push("补充本周可对外表达的进展或结果。");
  if (!types.has("risk")) missing.push("确认是否存在风险、阻塞或需要协同的事项。");
  if (!types.has("todo")) missing.push("补充下周计划或明确的 follow-up。");

  return missing;
}

function buildKnowledgeSection(entries: MemoryEntry[]): string[] {
  const evidence = entries.filter((entry) => entry.type === "evidence" || entry.type === "badcase" || entry.type === "goodcase" || entry.type === "gap");
  if (evidence.length === 0) {
    return ["- 暂无明确证据或待补充素材。"];
  }
  return evidence.slice(0, 8).map((entry) => `- [${entry.type}] ${entry.summary}`);
}

function buildDecisionNeeds(entries: MemoryEntry[]): string[] {
  const needs = entries.filter((entry) => entry.type === "risk" || entry.type === "gap");
  if (needs.length === 0) {
    return ["- 暂无明确需要协同或决策的事项。"];
  }
  return needs.slice(0, 8).map((entry) => `- [${formatEntryProject(entry)}] ${entry.summary}`);
}

function formatEntryProject(entry: MemoryEntry): string {
  return entry.project || "Unassigned";
}
