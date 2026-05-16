import type {
  EntryType,
  WeeklyTemplateImportInput,
  WeeklyTemplateSection,
  WeeklyTemplateSpaFormat
} from "../shared/types";
import { entryTypes } from "../shared/types";

interface ParsedTemplateImport {
  name: string;
  description: string;
  source_filename?: string;
  raw_content: string;
  spa_format: WeeklyTemplateSpaFormat;
  parse_status: "parsed" | "needs_ai_parse" | "failed";
  parse_notes: string;
}

export function parseWeeklyTemplateImport(input: WeeklyTemplateImportInput): ParsedTemplateImport {
  const sourceFilename = input.filename?.trim() || undefined;
  const rawContent = (input.content ?? input.extracted_text ?? "").trim();
  const fallbackName = input.name?.trim() || nameFromFilename(sourceFilename) || "Weekly template";

  if (input.ai_parsed_format) {
    return {
      name: fallbackName,
      description: input.description?.trim() ?? "",
      source_filename: sourceFilename,
      raw_content: rawContent,
      spa_format: normalizeWeeklyTemplateFormat(input.ai_parsed_format, fallbackName),
      parse_status: "parsed",
      parse_notes: "Imported with caller-provided AI parsed SPA format."
    };
  }

  if (input.source_type === "docx" && !rawContent) {
    return {
      name: fallbackName,
      description: input.description?.trim() ?? "",
      source_filename: sourceFilename,
      raw_content: "",
      spa_format: createDefaultWeeklyTemplateFormat(fallbackName),
      parse_status: "needs_ai_parse",
      parse_notes: "DOCX binary parsing is not available in the core API. Provide extracted_text or ai_parsed_format."
    };
  }

  if (!rawContent) {
    return {
      name: fallbackName,
      description: input.description?.trim() ?? "",
      source_filename: sourceFilename,
      raw_content: "",
      spa_format: createDefaultWeeklyTemplateFormat(fallbackName),
      parse_status: "failed",
      parse_notes: "Template import content is empty."
    };
  }

  const parsed = parseMarkdownTemplate(rawContent, fallbackName);
  return {
    name: input.name?.trim() || parsed.title,
    description: input.description?.trim() ?? "",
    source_filename: sourceFilename,
    raw_content: rawContent,
    spa_format: parsed,
    parse_status: "parsed",
    parse_notes: input.source_type === "docx" ? "Parsed from caller-provided DOCX extracted_text." : "Parsed from Markdown headings."
  };
}

export function normalizeWeeklyTemplateFormat(format: WeeklyTemplateSpaFormat, fallbackTitle: string): WeeklyTemplateSpaFormat {
  const title = format.title?.trim() || fallbackTitle;
  const sections = (format.sections ?? [])
    .map((section, index) => normalizeTemplateSection(section, index))
    .filter((section): section is WeeklyTemplateSection => Boolean(section));

  return {
    format_version: 1,
    title,
    sections: sections.length > 0 ? sections : createDefaultWeeklyTemplateFormat(title).sections
  };
}

export function createDefaultWeeklyTemplateFormat(title = "Weekly template"): WeeklyTemplateSpaFormat {
  return {
    format_version: 1,
    title,
    sections: [
      createTemplateSection("highlights", "本周重点", "highlights", "Summarize the most important progress, risks, and decisions.", true),
      createTemplateSection("progress", "项目进展", "progress", "Group progress by selected project.", true, ["progress", "decision"]),
      createTemplateSection("risks", "风险与阻塞", "risk", "List risks, blockers, and decisions needed.", false, ["risk", "gap"]),
      createTemplateSection("next", "下周计划", "todo", "List next steps and follow-ups.", true, ["todo"])
    ]
  };
}

export function inferTemplateEntryTypes(section: WeeklyTemplateSection): EntryType[] {
  if (section.entry_types?.length) {
    return section.entry_types.filter((type): type is EntryType => entryTypes.includes(type));
  }

  const text = `${section.kind} ${section.title} ${section.prompt}`.toLocaleLowerCase();
  const inferred: EntryType[] = [];
  const add = (...types: EntryType[]) => {
    for (const type of types) {
      if (!inferred.includes(type)) inferred.push(type);
    }
  };

  if (/risk|block|阻塞|风险|协同|决策/.test(text)) add("risk", "gap", "decision");
  if (/progress|done|进展|结果|产出|重点/.test(text)) add("progress", "evidence", "goodcase", "decision");
  if (/evidence|source|素材|证据|case|案例|复盘|lesson|沉淀/.test(text)) add("evidence", "goodcase", "badcase", "gap");
  if (/next|todo|plan|下周|计划|follow/.test(text)) add("todo");
  if (/idea|机会|想法|建议/.test(text)) add("idea");
  if (/note|补充|其他/.test(text)) add("note");

  return inferred;
}

function parseMarkdownTemplate(markdown: string, fallbackTitle: string): WeeklyTemplateSpaFormat {
  const lines = markdown.split(/\r?\n/);
  const firstTitle = lines.map((line) => line.match(/^#\s+(.+)$/)?.[1]?.trim()).find(Boolean);
  const title = firstTitle || fallbackTitle;
  const sections: WeeklyTemplateSection[] = [];
  let current: { title: string; body: string[] } | undefined;

  for (const line of lines) {
    const heading = line.match(/^(#{2,3})\s+(.+)$/);
    if (heading) {
      if (current) sections.push(sectionFromMarkdown(current.title, current.body, sections.length));
      current = { title: heading[2].trim(), body: [] };
      continue;
    }
    if (current) current.body.push(line);
  }

  if (current) sections.push(sectionFromMarkdown(current.title, current.body, sections.length));

  return {
    format_version: 1,
    title,
    sections: sections.length > 0 ? sections : createDefaultWeeklyTemplateFormat(title).sections
  };
}

function sectionFromMarkdown(title: string, body: string[], index: number): WeeklyTemplateSection {
  const prompt = body.join("\n").trim();
  const section = createTemplateSection(slugify(`${title}-${index + 1}`), title, inferKind(title), prompt, true);
  const entryTypes = inferTemplateEntryTypes(section);
  return entryTypes.length > 0 ? { ...section, entry_types: entryTypes } : section;
}

function normalizeTemplateSection(section: WeeklyTemplateSection, index: number): WeeklyTemplateSection | undefined {
  const title = section.title?.trim();
  if (!title) return undefined;
  const normalized = createTemplateSection(
    section.id?.trim() || slugify(`${title}-${index + 1}`),
    title,
    section.kind?.trim() || inferKind(title),
    section.prompt?.trim() ?? "",
    section.required ?? true,
    section.entry_types
  );
  return normalized;
}

function createTemplateSection(
  id: string,
  title: string,
  kind: string,
  prompt: string,
  required: boolean,
  sectionEntryTypes?: EntryType[]
): WeeklyTemplateSection {
  return {
    id: slugify(id),
    title,
    kind,
    prompt,
    required,
    entry_types: sectionEntryTypes?.filter((type): type is EntryType => entryTypes.includes(type))
  };
}

function inferKind(value: string): string {
  const text = value.toLocaleLowerCase();
  if (/risk|阻塞|风险/.test(text)) return "risk";
  if (/todo|plan|下周|计划/.test(text)) return "todo";
  if (/case|案例|复盘|沉淀/.test(text)) return "learning";
  if (/decision|决策/.test(text)) return "decision";
  if (/progress|进展|结果|重点/.test(text)) return "progress";
  return "custom";
}

function nameFromFilename(filename?: string): string | undefined {
  return filename?.replace(/\.[^.]+$/, "").trim() || undefined;
}

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "section";
}
