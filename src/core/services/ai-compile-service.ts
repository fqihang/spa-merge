import fs from "node:fs";
import type { BrainPromptKey, BrainProvider, Lead, Thread, ThreadInput, ThreadType } from "../../shared/types";
import { brainProviderTypes, leadCompileTargetTypes } from "../../shared/types";
import { runOpenAICompatibleChatCompletion } from "../brain";
import type { OpenAICompatibleChatMessage } from "../brain";
import type { MemoryStore } from "../db";

interface SelectedBrainProvider {
  provider: BrainProvider;
  configured: boolean;
  reason?: string;
}

export interface CompileThreadOptions {
  updateTitle?: boolean;
  force?: boolean;
}

interface IdeaCompilePayload {
  title: string;
  image_summary: string;
  structured_reading: string;
  polished_text: string;
  critique: string;
  suggestions: string;
  affirmations: string;
  source: "llm" | "fallback";
  generated_at: string;
  provider?: BrainProvider;
  model?: string;
  reason?: string;
  raw_response?: string;
}

const threadCompilePromptByType: Partial<Record<ThreadType, BrainPromptKey>> = {
  follow_up: "follow_up_compile",
  badcase: "badcase_compile",
  goodcase: "goodcase_compile",
  idea: "idea_compile",
  verification: "verification_compile"
};

export class AiCompileService {
  constructor(private readonly store: MemoryStore) {}

  async prepareLeadDistributionCompile(leadId: string): Promise<Lead | undefined> {
    const lead = this.store.getLead(leadId);
    if (!lead) {
      throw new Error(`lead not found: ${leadId}`);
    }

    const existingTarget = readLeadRequestedTargetType(lead.meta);
    if (existingTarget && existingTarget !== "lead") {
      return lead;
    }

    const selected = this.selectChatProvider();
    if (!selected.configured) {
      return lead;
    }

    const config = this.store.getBrainProviderConfig(selected.provider);
    const prompts = this.store.getBrainPrompts();
    try {
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts.lead_distribution_compile.prompt },
          this.buildLeadDistributionCompileUserMessage(lead)
        ],
        { timeoutMs: 30_000 }
      );
      const compile = parseLeadDistributionCompileResult(result.content);
      if (!compile) {
        return this.store.updateLead(lead.id, {
          meta: {
            ...lead.meta,
            lead_distribution_compile: {
              source: "llm",
              provider: config.provider,
              model: result.model,
              reason: "invalid_llm_json",
              raw_response: result.content,
              generated_at: new Date().toISOString()
            }
          }
        });
      }

      return this.store.updateLead(lead.id, {
        summary: compile.title || lead.summary,
        knowledge_tags: normalizeCompileTags([...lead.knowledge_tags, ...compile.knowledge_tags, compile.target_type]),
        classification_tags: normalizeCompileTags([...lead.classification_tags, ...compile.classification_tags]),
        meta: {
          ...lead.meta,
          requested_target_type: compile.target_type,
          lead_distribution_compile: {
            ...compile,
            source: "llm",
            provider: config.provider,
            model: result.model,
            raw_response: result.content,
            generated_at: new Date().toISOString()
          }
        }
      });
    } catch (error) {
      return this.store.updateLead(lead.id, {
        meta: {
          ...lead.meta,
          lead_distribution_compile: {
            source: "fallback",
            provider: selected.provider,
            reason: error instanceof Error ? error.message : "lead_distribution_compile_failed",
            generated_at: new Date().toISOString()
          }
        }
      });
    }
  }

  async buildThreadConversionDraft(threadId: string, targetType: ThreadType, instruction: string): Promise<ThreadInput> {
    const thread = this.store.getThread(threadId);
    if (!thread) {
      throw new Error(`thread not found: ${threadId}`);
    }
    const sourceLead = thread.lead_id ? this.store.getLead(thread.lead_id) : undefined;
    const fallback = buildThreadConversionFallback(thread, sourceLead, targetType, instruction);
    const selected = this.selectChatProvider();
    if (!selected.configured) return fallback;

    const config = this.store.getBrainProviderConfig(selected.provider);
    const prompts = this.store.getBrainPrompts();
    try {
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts.lead_distribution_compile.prompt },
          this.buildThreadConversionUserMessage(thread, sourceLead, targetType, instruction)
        ],
        { timeoutMs: 30_000 }
      );
      return applyThreadConversionDraftResult(thread, sourceLead, targetType, instruction, result.content);
    } catch {
      return fallback;
    }
  }

  async compileThreadForType(threadId: string, options: CompileThreadOptions = {}): Promise<Thread> {
    const thread = this.store.getThread(threadId);
    if (!thread) {
      throw new Error(`thread not found: ${threadId}`);
    }
    if (thread.type === "idea") {
      return this.compileIdeaThread(thread.id, options);
    }

    const promptKey = threadCompilePromptByType[thread.type];
    if (!promptKey) {
      return thread;
    }

    const metaKey = `${thread.type}_compile`;
    if (!options.force && readMetaObject(thread.meta, metaKey)) {
      return thread;
    }

    const sourceLead = thread.lead_id ? this.store.getLead(thread.lead_id) : undefined;
    const selected = this.selectChatProvider();
    let compile = buildArtifactCompileFallback(thread, sourceLead, selected.provider, selected.reason);

    if (selected.configured) {
      const config = this.store.getBrainProviderConfig(selected.provider);
      const prompts = this.store.getBrainPrompts();
      try {
        const result = await runOpenAICompatibleChatCompletion(
          config,
          [
            { role: "system", content: prompts.prompts[promptKey].prompt },
            buildArtifactCompileUserMessage(thread, sourceLead)
          ],
          { timeoutMs: 35_000 }
        );
        compile = applyArtifactCompileResult(thread, sourceLead, result.content, config.provider, result.model);
      } catch (error) {
        compile = buildArtifactCompileFallback(
          thread,
          sourceLead,
          selected.provider,
          error instanceof Error ? error.message : `${thread.type}_compile_failed`
        );
      }
    }

    const nextTitle = options.updateTitle && typeof compile.title === "string" && compile.title.trim() ? compile.title : thread.title;
    return this.store.updateThread(thread.id, {
      title: nextTitle,
      meta: {
        ...thread.meta,
        [metaKey]: compile
      }
    });
  }

  isImageLead(lead?: Lead): boolean {
    return isImageLead(lead);
  }

  isGenericThreadTitle(title: string): boolean {
    return isGenericThreadTitle(title);
  }

  private async compileIdeaThread(threadId: string, options: CompileThreadOptions = {}): Promise<Thread> {
    const thread = this.store.getThread(threadId);
    if (!thread) {
      throw new Error(`thread not found: ${threadId}`);
    }
    if (thread.type !== "idea") {
      return thread;
    }
    if (!options.force && readMetaObject(thread.meta, "idea_compile")) {
      return thread;
    }

    const sourceLead = thread.lead_id ? this.store.getLead(thread.lead_id) : undefined;
    const selected = this.selectChatProvider();
    let compile = buildIdeaCompileFallback(thread, sourceLead, selected.provider, selected.reason);

    if (selected.configured) {
      const config = this.store.getBrainProviderConfig(selected.provider);
      const prompts = this.store.getBrainPrompts();
      try {
        const result = await runOpenAICompatibleChatCompletion(
          config,
          [
            { role: "system", content: prompts.prompts.idea_compile.prompt },
            buildIdeaCompileUserMessage(thread, sourceLead)
          ],
          { timeoutMs: 35_000 }
        );
        compile = applyIdeaCompileResult(thread, sourceLead, result.content, config.provider, result.model);
      } catch (error) {
        compile = buildIdeaCompileFallback(
          thread,
          sourceLead,
          selected.provider,
          error instanceof Error ? error.message : "idea_compile_failed"
        );
      }
    }

    const nextTitle = options.updateTitle && compile.title ? compile.title : thread.title;
    return this.store.updateThread(thread.id, {
      title: nextTitle,
      meta: {
        ...thread.meta,
        idea_compile: compile
      }
    });
  }

  private buildLeadDistributionCompileUserMessage(lead: Lead): OpenAICompatibleChatMessage {
    const topicCandidates = this.store.listProjects().map((project) => project.name).filter(Boolean);
    const text = [
      "请把这个 Inbox Lead 分流为一个目标 Thread 工件，并转换出初始化字段。请严格输出 JSON。",
      `requested_target_type: ${readLeadRequestedTargetType(lead.meta) ?? "lead"}`,
      `topic_candidates: ${topicCandidates.join(", ") || "none"}`,
      `source: ${lead.source}`,
      `summary: ${lead.summary}`,
      `knowledge_tags: ${lead.knowledge_tags.join(", ")}`,
      `classification_tags: ${lead.classification_tags.join(", ")}`,
      `content: ${truncateForPrompt(lead.raw_content, 3_000)}`
    ].join("\n");

    const imageDataUrl = readLeadImageDataUrl(lead);
    if (!imageDataUrl) {
      return { role: "user", content: text };
    }
    return {
      role: "user",
      content: [
        { type: "text", text },
        { type: "image_url", image_url: { url: imageDataUrl } }
      ]
    };
  }

  private buildThreadConversionUserMessage(
    thread: Thread,
    sourceLead: Lead | undefined,
    targetType: ThreadType,
    instruction: string
  ): OpenAICompatibleChatMessage {
    const topicCandidates = this.store.listProjects().map((project) => project.name).filter(Boolean);
    const sourceText = sourceLead?.raw_content || thread.description;
    const text = [
      "用户认为当前 artifact 类型识别或编译有误。请基于原始 Lead raw data、当前 artifact 和用户纠错指令，初始化一个新的目标类型 create 表单。",
      "只输出 JSON：{\"target_type\":\"follow_up|badcase|goodcase|idea|verification|gap\",\"title\":\"\",\"description\":\"\",\"problem\":\"\",\"question\":\"\",\"answer\":\"\",\"knowledge_tags\":[\"\"],\"classification_tags\":[\"\"]}。",
      `target_type: ${targetType}`,
      `instruction: ${instruction || "none"}`,
      `topic_candidates: ${topicCandidates.join(", ") || "none"}`,
      `current_type: ${thread.type}`,
      `current_title: ${thread.title}`,
      `current_description: ${thread.description}`,
      `current_problem: ${thread.problem}`,
      `current_question: ${thread.question}`,
      `source_lead_summary: ${sourceLead?.summary ?? ""}`,
      `source_lead_raw_data: ${truncateForPrompt(sourceText, 3_500)}`
    ].join("\n");

    const imageDataUrl = sourceLead ? readLeadImageDataUrl(sourceLead) : undefined;
    if (!imageDataUrl) return { role: "user", content: text };
    return {
      role: "user",
      content: [
        { type: "text", text },
        { type: "image_url", image_url: { url: imageDataUrl } }
      ]
    };
  }

  private selectChatProvider(): SelectedBrainProvider {
    const publicConfig = this.store.getBrainConfig();
    const provider =
      brainProviderTypes.find((item) => publicConfig.providers[item].enabled) ??
      brainProviderTypes.find((item) => publicConfig.providers[item].configured) ??
      "openai";
    const config = this.store.getBrainProviderConfig(provider);
    if (!config.api_key.trim()) {
      return { provider, configured: false, reason: "missing_api_key" };
    }
    if (!config.base_url.trim()) {
      return { provider, configured: false, reason: "missing_base_url" };
    }
    if (!config.model.trim()) {
      return { provider, configured: false, reason: "missing_model" };
    }
    return { provider, configured: true };
  }
}

function parseLeadDistributionCompileResult(content: string):
  | {
      target_type: ThreadType;
      title: string;
      description: string;
      problem: string;
      question: string;
      answer: string;
      knowledge_tags: string[];
      classification_tags: string[];
      reason: string;
    }
  | undefined {
  const jsonText = extractFirstJsonObject(content);
  if (!jsonText) return undefined;
  try {
    const value = JSON.parse(jsonText) as Record<string, unknown>;
    const target = typeof value.target_type === "string" && value.target_type !== "lead" ? value.target_type : undefined;
    if (!target || !leadCompileTargetTypes.includes(target as (typeof leadCompileTargetTypes)[number])) return undefined;
    return {
      target_type: target as ThreadType,
      title: typeof value.title === "string" ? truncateForPrompt(value.title.trim(), 120) : "",
      description: typeof value.description === "string" ? truncateForPrompt(value.description.trim(), 4_000) : "",
      problem: typeof value.problem === "string" ? truncateForPrompt(value.problem.trim(), 1_600) : "",
      question: typeof value.question === "string" ? truncateForPrompt(value.question.trim(), 1_000) : "",
      answer: typeof value.answer === "string" ? truncateForPrompt(value.answer.trim(), 1_000) : "",
      knowledge_tags: normalizeCompileTags(value.knowledge_tags),
      classification_tags: normalizeCompileTags(value.classification_tags),
      reason: typeof value.reason === "string" ? truncateForPrompt(value.reason.trim(), 400) : ""
    };
  } catch {
    return undefined;
  }
}

function readLeadRequestedTargetType(meta: Record<string, unknown>): string | undefined {
  const value = meta.requested_target_type;
  return typeof value === "string" && leadCompileTargetTypes.includes(value as (typeof leadCompileTargetTypes)[number]) ? value : undefined;
}

function normalizeCompileTags(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [];
  return [
    ...new Set(
      values
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean)
        .map((item) => truncateForPrompt(item, 48))
    )
  ];
}

function applyThreadConversionDraftResult(
  thread: Thread,
  sourceLead: Lead | undefined,
  targetType: ThreadType,
  instruction: string,
  content: string
): ThreadInput {
  const parsed = parseArtifactCompileResult(content);
  const fallback = buildThreadConversionFallback(thread, sourceLead, targetType, instruction);
  if (!parsed) return fallback;

  return {
    ...fallback,
    type: targetType,
    title: sanitizeIdeaCompileText(parsed.title, 120) || fallback.title,
    description: sanitizeIdeaCompileText(parsed.description, 4_000) || fallback.description,
    problem: sanitizeIdeaCompileText(parsed.problem, 1_600) || fallback.problem,
    question: sanitizeIdeaCompileText(parsed.question, 1_000) || fallback.question,
    answer: sanitizeIdeaCompileText(parsed.answer, 1_000) || fallback.answer,
    knowledge_tags: normalizeCompileTags(parsed.knowledge_tags).length ? normalizeCompileTags(parsed.knowledge_tags) : fallback.knowledge_tags,
    classification_tags: normalizeCompileTags(parsed.classification_tags).length ? normalizeCompileTags(parsed.classification_tags) : fallback.classification_tags,
    meta: {
      ...fallback.meta,
      conversion_draft_source: "llm",
      raw_response: content
    }
  };
}

function buildThreadConversionFallback(thread: Thread, sourceLead: Lead | undefined, targetType: ThreadType, instruction: string): ThreadInput {
  const sourceText = sourceLead?.raw_content || thread.description;
  return {
    type: targetType,
    lead_id: thread.lead_id,
    title: thread.title,
    description: sourceText,
    problem: thread.problem,
    question: thread.question,
    answer: thread.answer,
    knowledge_tags: normalizeCompileTags([targetType, ...thread.knowledge_tags]),
    classification_tags: thread.classification_tags,
    meta: {
      generated_from: "artifact_type_correction",
      correction_from_thread_id: thread.id,
      correction_from_type: thread.type,
      correction_instruction: instruction
    }
  };
}

function buildArtifactCompileUserMessage(thread: Thread, sourceLead?: Lead): OpenAICompatibleChatMessage {
  const sourceText = sourceLead?.raw_content || thread.description;
  const text = [
    `请编译这个 ${thread.type} thread。请严格输出 JSON。`,
    `target_type: ${thread.type}`,
    `current_title: ${thread.title}`,
    `topic_candidates: ${thread.classification_tags.join(", ") || "unassigned"}`,
    `description: ${thread.description || ""}`,
    `problem: ${thread.problem || ""}`,
    `question: ${thread.question || ""}`,
    `answer: ${thread.answer || ""}`,
    sourceLead ? `source: ${sourceLead.source}` : "",
    sourceLead ? `source_summary: ${sourceLead.summary}` : "",
    `source_content: ${truncateForPrompt(sourceText, 3_000)}`
  ]
    .filter(Boolean)
    .join("\n");

  const imageDataUrl = sourceLead ? readLeadImageDataUrl(sourceLead) : undefined;
  if (!imageDataUrl) {
    return { role: "user", content: text };
  }

  return {
    role: "user",
    content: [
      { type: "text", text },
      { type: "image_url", image_url: { url: imageDataUrl } }
    ]
  };
}

function applyArtifactCompileResult(
  thread: Thread,
  sourceLead: Lead | undefined,
  content: string,
  provider: BrainProvider,
  model: string
): Record<string, unknown> {
  const parsed = parseArtifactCompileResult(content);
  if (!parsed) {
    return buildArtifactCompileFallback(thread, sourceLead, provider, "invalid_llm_json", content);
  }

  const fallback = buildArtifactCompileFallback(thread, sourceLead, provider);
  const compile: Record<string, unknown> = {
    ...fallback,
    title: sanitizeIdeaCompileText(parsed.title, 120) || fallback.title,
    source: "llm",
    generated_at: new Date().toISOString(),
    provider,
    model,
    raw_response: content
  };

  for (const [key, value] of Object.entries(parsed)) {
    if (key === "title") continue;
    if (typeof value === "string") {
      compile[key] = sanitizeIdeaCompileText(value, 1_600);
    } else if (Array.isArray(value)) {
      compile[key] = value.filter((item): item is string => typeof item === "string").map((item) => truncateForPrompt(item.trim(), 300));
    }
  }

  return compile;
}

function parseArtifactCompileResult(content: string): Record<string, unknown> | undefined {
  const jsonText = extractFirstJsonObject(content);
  if (!jsonText) return undefined;
  try {
    const value = JSON.parse(jsonText) as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

function buildArtifactCompileFallback(
  thread: Thread,
  sourceLead?: Lead,
  provider?: BrainProvider,
  reason?: string,
  rawResponse?: string
): Record<string, unknown> {
  const sourceText = sourceLead?.raw_content || thread.description || thread.problem || thread.question || thread.title;
  return {
    title: sanitizeGeneratedIdeaTitle(thread.title || sourceLead?.summary || summarizeForTitle(sourceText)),
    summary: truncateForPrompt(sourceText, 900),
    critique: "Evidence and topic fit still need human review before this artifact is pushed or reported.",
    suggestions: "Clarify the target Topic, evidence, next action, and whether this should become report material.",
    affirmations: "This artifact is worth preserving because it captures a signal that can support later knowledge browsing or reporting.",
    source: "fallback",
    generated_at: new Date().toISOString(),
    provider,
    reason,
    raw_response: rawResponse
  };
}

function buildIdeaCompileUserMessage(thread: Thread, sourceLead?: Lead): OpenAICompatibleChatMessage {
  const sourceText = sourceLead?.raw_content || thread.description;
  const text = [
    "请编译这个 idea。请严格输出 JSON。",
    `current_title: ${thread.title}`,
    `topic_candidates: ${thread.classification_tags.join(", ") || "unassigned"}`,
    `problem: ${thread.problem || ""}`,
    `description: ${thread.description || ""}`,
    sourceLead ? `source: ${sourceLead.source}` : "",
    sourceLead ? `source_summary: ${sourceLead.summary}` : "",
    `source_content: ${truncateForPrompt(sourceText, 3_000)}`
  ]
    .filter(Boolean)
    .join("\n");

  const imageDataUrl = sourceLead ? readLeadImageDataUrl(sourceLead) : undefined;
  if (!imageDataUrl) {
    return { role: "user", content: text };
  }

  return {
    role: "user",
    content: [
      { type: "text", text },
      { type: "image_url", image_url: { url: imageDataUrl } }
    ]
  };
}

function applyIdeaCompileResult(
  thread: Thread,
  sourceLead: Lead | undefined,
  content: string,
  provider: BrainProvider,
  model: string
): IdeaCompilePayload {
  const parsed = parseIdeaCompileResult(content);
  if (!parsed) {
    return buildIdeaCompileFallback(thread, sourceLead, provider, "invalid_llm_json", content);
  }

  const fallback = buildIdeaCompileFallback(thread, sourceLead, provider);
  return {
    title: sanitizeIdeaCompileText(parsed.title, 120) || fallback.title,
    image_summary: sanitizeIdeaCompileText(parsed.image_summary, 900),
    structured_reading: sanitizeIdeaCompileText(parsed.structured_reading, 1_400) || fallback.structured_reading,
    polished_text: sanitizeIdeaCompileText(parsed.polished_text, 1_400) || fallback.polished_text,
    critique: sanitizeIdeaCompileText(parsed.critique, 1_200) || fallback.critique,
    suggestions: sanitizeIdeaCompileText(parsed.suggestions, 1_200) || fallback.suggestions,
    affirmations: sanitizeIdeaCompileText(parsed.affirmations, 1_200) || fallback.affirmations,
    source: "llm",
    generated_at: new Date().toISOString(),
    provider,
    model,
    raw_response: content
  };
}

function buildIdeaCompileFallback(
  thread: Thread,
  sourceLead: Lead | undefined,
  provider?: BrainProvider,
  reason?: string,
  rawResponse?: string
): IdeaCompilePayload {
  const sourceText = sourceLead?.raw_content || thread.description || thread.problem || thread.title;
  const imageSummary = isImageLead(sourceLead) ? sourceLead?.summary || "Image content needs an enabled vision-capable Brain provider to summarize." : "";
  return {
    title: sanitizeGeneratedIdeaTitle(thread.title || sourceLead?.summary || summarizeForTitle(sourceText)),
    image_summary: imageSummary,
    structured_reading: `This idea is based on: ${truncateForPrompt(sourceText, 520)}`,
    polished_text: thread.description || sourceText,
    critique: "Evidence and impact still need human review before this becomes a decision.",
    suggestions: "Clarify target user, expected impact, evidence needed, and the smallest next validation step.",
    affirmations: "The idea is worth preserving because it captures a concrete observation that can be refined into a testable direction.",
    source: "fallback",
    generated_at: new Date().toISOString(),
    provider,
    reason,
    raw_response: rawResponse
  };
}

function parseIdeaCompileResult(content: string):
  | {
      title?: unknown;
      image_summary?: unknown;
      structured_reading?: unknown;
      polished_text?: unknown;
      critique?: unknown;
      suggestions?: unknown;
      affirmations?: unknown;
    }
  | undefined {
  const jsonText = extractFirstJsonObject(content);
  if (!jsonText) return undefined;
  try {
    const value = JSON.parse(jsonText) as unknown;
    return value && typeof value === "object"
      ? (value as {
          title?: unknown;
          image_summary?: unknown;
          structured_reading?: unknown;
          polished_text?: unknown;
          critique?: unknown;
          suggestions?: unknown;
          affirmations?: unknown;
        })
      : undefined;
  } catch {
    return undefined;
  }
}

function sanitizeIdeaCompileText(value: unknown, maxLength: number): string {
  return typeof value === "string" && value.trim() ? truncateForPrompt(value, maxLength) : "";
}

function sanitizeGeneratedIdeaTitle(value: string): string {
  const title = value
    .replace(/^clipboard:/i, "")
    .replace(/\(from AI\)$/i, "")
    .replace(/^Image lead:\s*/i, "")
    .trim();
  if (!title || /^(Clipboard screenshot|Image lead)$/i.test(title)) return "Untitled idea";
  return truncateForPrompt(title, 120);
}

function readMetaObject(meta: Record<string, unknown>, key: string): Record<string, unknown> | undefined {
  const value = meta[key];
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function isGenericThreadTitle(title: string): boolean {
  return /^(clipboard:)?(Clipboard screenshot|Image lead|Untitled idea)/i.test(title.trim());
}

function isImageLead(lead?: Lead): boolean {
  return readLeadAsset(lead)?.kind === "image" || lead?.meta.modality === "image";
}

function readLeadAsset(lead?: Lead): Record<string, unknown> | undefined {
  const asset = lead?.meta.asset;
  return asset && typeof asset === "object" && !Array.isArray(asset) ? (asset as Record<string, unknown>) : undefined;
}

function readLeadImageDataUrl(lead: Lead): string | undefined {
  const asset = readLeadAsset(lead);
  if (!asset || asset.kind !== "image" || typeof asset.path !== "string") return undefined;
  const mimeType = typeof asset.mime_type === "string" ? asset.mime_type : "image/png";
  try {
    const bytes = fs.readFileSync(asset.path);
    return `data:${mimeType};base64,${bytes.toString("base64")}`;
  } catch {
    return undefined;
  }
}

function extractFirstJsonObject(content: string): string | undefined {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  return content.slice(start, end + 1);
}

function summarizeForTitle(value: string): string {
  const firstLine = value.split(/\r?\n/).find((line) => line.trim())?.trim() ?? "Untitled";
  return firstLine.length <= 96 ? firstLine : `${firstLine.slice(0, 93)}...`;
}

function truncateForPrompt(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length <= maxLength ? normalized : `${normalized.slice(0, maxLength - 3)}...`;
}
