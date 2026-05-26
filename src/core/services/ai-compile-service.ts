import { normalizeLeanArtifactCard, type CompileStageTrace, type CompileWorkflowTrace, type LeanArtifactCard } from "../../shared/lean-artifacts";
import type { BrainPromptKey, BrainProvider, Lead, Thread, ThreadInput, ThreadType } from "../../shared/types";
import { brainProviderTypes, leadCompileTargetTypes } from "../../shared/types";
import { runOpenAICompatibleChatCompletion } from "../brain";
import type { OpenAICompatibleChatMessage, OpenAICompatibleChatResult } from "../brain";
import type { MemoryStore } from "../db";
import { coreLogger, timedFields } from "../diagnostics";
import { ActionRunService } from "./action-run-service";
import { describeLeadAssetForPrompt, isImageLead, readLeadImageDataUrl } from "./lead-image-data";
import { VisionUnderstandingService } from "./vision-understanding-service";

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

interface LeadDistributionCompileResult {
  target_type: ThreadType;
  title: string;
  description?: string;
  visual_description?: string;
  business_meaning?: string;
  problem?: string;
  question?: string;
  answer?: string;
  lean_artifact?: LeanArtifactCard;
  compile_trace?: Partial<CompileWorkflowTrace>;
  knowledge_tags: string[];
  classification_tags: string[];
  reason: string;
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
    const startedAt = Date.now();
    coreLogger.info("ai_compile", "lead_distribution.start", { lead_id: leadId });
    const lead = this.store.getLead(leadId);
    if (!lead) {
      throw new Error(`lead not found: ${leadId}`);
    }

    const existingTarget = readLeadRequestedTargetType(lead.meta);
    if (existingTarget && existingTarget !== "lead" && hasUsableLeadDistributionCompile(lead)) {
      coreLogger.info(
        "ai_compile",
        "lead_distribution.skipped",
        timedFields(startedAt, { lead_id: leadId, reason: "existing_compile", target_type: existingTarget })
      );
      return lead;
    }

    const actionRuns = new ActionRunService(this.store);
    const actionRun = actionRuns.start({
      action_key: "lead.compile",
      target_ref: `lead:${leadId}`,
      agent_id: "inbox-compile-agent",
      runtime_id: "model-api-provider",
      skill_ids: ["source-normalize", "modality-understand", "route-transform", "materialize-trace"],
      input_summary: lead.summary || lead.raw_content || "Lead compile"
    });
    let leadForCompile = lead;
    if (isImageLead(lead)) {
      const vision = await new VisionUnderstandingService(this.store).understandLeadImage(lead);
      if (!vision.ok) {
        coreLogger.warn(
          "ai_compile",
          "lead_distribution.vision_failed",
          timedFields(startedAt, { lead_id: leadId, provider: vision.provider, model: vision.model, reason: vision.reason })
        );
        actionRuns.fail(actionRun.id, vision.reason, {
          compact_trace: ["Normalize: lead source preserved", "Understand: image understanding failed", "Result: kept as retryable Lead"],
          advanced_diagnostics: {
            provider: vision.provider,
            model: vision.model,
            error: vision.error
          }
        });
        return this.store.updateLead(lead.id, {
          meta: {
            ...lead.meta,
            compile_failed: buildCompileFailure("understand", vision.reason, {
              provider: vision.provider,
              model: vision.model,
              error: vision.error
            })
          }
        });
      }

      const nextMeta = {
        ...lead.meta,
        vision_understanding: vision.understanding
      };
      leadForCompile = this.store.updateLead(lead.id, {
        meta: nextMeta
      });
      leadForCompile = {
        ...leadForCompile,
        meta: {
          ...leadForCompile.meta,
          ...nextMeta
        }
      };
    }

    const selected = this.selectChatProvider();
    if (!selected.configured) {
      coreLogger.warn(
        "ai_compile",
        "lead_distribution.skipped",
        timedFields(startedAt, { lead_id: leadId, provider: selected.provider, reason: selected.reason ?? "provider_not_configured" })
      );
      actionRuns.fail(actionRun.id, selected.reason ?? "provider_not_configured", {
        compact_trace: ["Normalize: lead source preserved", "Understand: technical failure", "Result: kept as retryable Lead"],
        advanced_diagnostics: {
          provider: selected.provider,
          provider_reason: selected.reason ?? "provider_not_configured"
        }
      });
      return this.store.updateLead(leadForCompile.id, {
        meta: {
          ...leadForCompile.meta,
          compile_failed: buildCompileFailure("route_transform", "provider_not_configured", {
            provider: selected.provider,
            provider_reason: selected.reason ?? "provider_not_configured"
          })
        }
      });
    }

    const config = this.store.getBrainProviderConfig(selected.provider);
    const prompts = this.store.getBrainPrompts();
    try {
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts.lead_distribution_compile.prompt },
          this.buildLeadDistributionCompileUserMessage(leadForCompile)
        ],
        {
          timeoutMs: 45_000,
          responseFormat: "json_object",
          maxTokens: Math.max(config.max_tokens, 2048)
        }
      );
      const compile = parseLeadDistributionCompileResult(result.content);
      if (!compile) {
        const diagnostics = buildJsonFailureDiagnostics(result);
        coreLogger.warn(
          "ai_compile",
          "lead_distribution.invalid_json",
          timedFields(startedAt, {
            lead_id: leadId,
            provider: config.provider,
            model: result.model,
            reason: diagnostics.reason,
            finish_reason: diagnostics.finish_reason,
            output_content_length: diagnostics.output_content_length,
            reasoning_tokens: diagnostics.reasoning_tokens
          })
        );
        actionRuns.fail(actionRun.id, diagnostics.reason, {
          compact_trace: ["Normalize: lead source preserved", "Understand: source content analyzed", "Route+Transform: invalid model JSON", "Result: kept as retryable Lead"],
          advanced_diagnostics: {
            provider: config.provider,
            model: result.model,
            ...diagnostics
          }
        });
        const { reason, ...failureDiagnostics } = diagnostics;
        return this.store.updateLead(leadForCompile.id, {
          meta: {
            ...leadForCompile.meta,
            compile_failed: buildCompileFailure("route_transform", reason, {
              provider: config.provider,
              model: result.model,
              ...failureDiagnostics
            }),
            lead_distribution_compile: {
              source: "llm",
              provider: config.provider,
              model: result.model,
              reason,
              raw_response: result.content,
              ...failureDiagnostics,
              generated_at: new Date().toISOString()
            }
          }
        });
      }

      const normalizedCompile = normalizeLeadDistributionCompile(leadForCompile, compile);

      coreLogger.info(
        "ai_compile",
        "lead_distribution.complete",
        timedFields(startedAt, {
          lead_id: leadId,
          provider: config.provider,
          model: result.model,
          target_type: normalizedCompile.target_type
        })
      );
      actionRuns.succeed(actionRun.id, {
        result_ref: `lead:${leadId}`,
        compact_trace: [
          "Normalize: lead source preserved",
          "Understand: source content analyzed",
          "Route+Transform: target decision stored",
          "Materialize: artifact creation prepared"
        ],
        advanced_diagnostics: {
          provider: config.provider,
          model: result.model,
          target_type: normalizedCompile.target_type
        }
      });
      return this.store.updateLead(leadForCompile.id, {
        summary: normalizedCompile.title || leadForCompile.summary,
        knowledge_tags: normalizeCompileTags([...leadForCompile.knowledge_tags, ...normalizedCompile.knowledge_tags, normalizedCompile.target_type]),
        classification_tags: normalizeCompileTags([...leadForCompile.classification_tags, ...normalizedCompile.classification_tags]),
        meta: {
          ...leadForCompile.meta,
          requested_target_type: normalizedCompile.target_type,
          lead_distribution_compile: {
            ...normalizedCompile,
            source: "llm",
            provider: config.provider,
            model: result.model,
            compile_trace: normalizeCompileTrace(normalizedCompile.compile_trace, config.provider, result.model),
            raw_response: result.content,
            generated_at: new Date().toISOString()
          }
        }
      });
    } catch (error) {
      coreLogger.error(
        "ai_compile",
        "lead_distribution.failed",
        timedFields(startedAt, { lead_id: leadId, provider: selected.provider }),
        error
      );
      actionRuns.fail(actionRun.id, error instanceof Error ? error.message : "lead_distribution_compile_failed", {
        compact_trace: ["Normalize: lead source preserved", "Understand: technical failure", "Result: kept as retryable Lead"],
        advanced_diagnostics: {
          provider: selected.provider
        }
      });
      return this.store.updateLead(leadForCompile.id, {
        meta: {
          ...leadForCompile.meta,
          compile_failed: buildCompileFailure("route_transform", error instanceof Error ? error.message : "lead_distribution_compile_failed", {
            provider: selected.provider
          }),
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
    const startedAt = Date.now();
    coreLogger.info("ai_compile", "conversion_draft.start", {
      thread_id: threadId,
      target_type: targetType,
      instruction_length: instruction.length
    });
    const thread = this.store.getThread(threadId);
    if (!thread) {
      throw new Error(`thread not found: ${threadId}`);
    }
    const sourceLead = thread.lead_id ? this.store.getLead(thread.lead_id) : undefined;
    const fallback = buildThreadConversionFallback(thread, sourceLead, targetType, instruction);
    const selected = this.selectChatProvider();
    if (!selected.configured) {
      coreLogger.warn(
        "ai_compile",
        "conversion_draft.fallback",
        timedFields(startedAt, { thread_id: threadId, target_type: targetType, provider: selected.provider, reason: selected.reason ?? "provider_not_configured" })
      );
      return fallback;
    }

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
      const draft = applyThreadConversionDraftResult(thread, sourceLead, targetType, instruction, result.content);
      coreLogger.info(
        "ai_compile",
        "conversion_draft.complete",
        timedFields(startedAt, { thread_id: threadId, target_type: targetType, provider: config.provider, model: result.model })
      );
      return draft;
    } catch (error) {
      coreLogger.error("ai_compile", "conversion_draft.failed", timedFields(startedAt, { thread_id: threadId, target_type: targetType }), error);
      return fallback;
    }
  }

  async compileThreadForType(threadId: string, options: CompileThreadOptions = {}): Promise<Thread> {
    const startedAt = Date.now();
    const thread = this.store.getThread(threadId);
    if (!thread) {
      throw new Error(`thread not found: ${threadId}`);
    }
    if (thread.type === "idea") {
      return this.compileIdeaThread(thread.id, options);
    }

    const promptKey = threadCompilePromptByType[thread.type];
    if (!promptKey) {
      coreLogger.info("ai_compile", "thread_compile.skipped", {
        thread_id: threadId,
        thread_type: thread.type,
        reason: "unsupported_type"
      });
      return thread;
    }

    const metaKey = `${thread.type}_compile`;
    if (!options.force && readMetaObject(thread.meta, metaKey)) {
      coreLogger.info("ai_compile", "thread_compile.skipped", {
        thread_id: threadId,
        thread_type: thread.type,
        reason: "existing_compile"
      });
      return thread;
    }

    coreLogger.info("ai_compile", "thread_compile.start", {
      thread_id: threadId,
      thread_type: thread.type,
      force: options.force === true,
      update_title: options.updateTitle === true
    });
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
    const updated = this.store.updateThread(thread.id, {
      title: nextTitle,
      meta: {
        ...thread.meta,
        [metaKey]: compile
      }
    });
    const compileMeta = diagnosticCompileFields(compile);
    coreLogger.info(
      "ai_compile",
      "thread_compile.complete",
      timedFields(startedAt, {
        thread_id: threadId,
        thread_type: thread.type,
        source: compileMeta.source,
        provider: compileMeta.provider,
        model: compileMeta.model
      })
    );
    return updated;
  }

  isImageLead(lead?: Lead): boolean {
    return isImageLead(lead);
  }

  isGenericThreadTitle(title: string): boolean {
    return isGenericThreadTitle(title);
  }

  private async compileIdeaThread(threadId: string, options: CompileThreadOptions = {}): Promise<Thread> {
    const startedAt = Date.now();
    const thread = this.store.getThread(threadId);
    if (!thread) {
      throw new Error(`thread not found: ${threadId}`);
    }
    if (thread.type !== "idea") {
      return thread;
    }
    if (!options.force && readMetaObject(thread.meta, "idea_compile")) {
      coreLogger.info("ai_compile", "idea_compile.skipped", {
        thread_id: threadId,
        reason: "existing_compile"
      });
      return thread;
    }

    coreLogger.info("ai_compile", "idea_compile.start", {
      thread_id: threadId,
      force: options.force === true,
      update_title: options.updateTitle === true
    });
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
    const updated = this.store.updateThread(thread.id, {
      title: nextTitle,
      meta: {
        ...thread.meta,
        idea_compile: compile
      }
    });
    const compileMeta = diagnosticCompileFields(compile);
    coreLogger.info(
      "ai_compile",
      "idea_compile.complete",
      timedFields(startedAt, {
        thread_id: threadId,
        source: compileMeta.source,
        provider: compileMeta.provider,
        model: compileMeta.model
      })
    );
    return updated;
  }

  private buildLeadDistributionCompileUserMessage(lead: Lead): OpenAICompatibleChatMessage {
    const topicCandidates = this.store.listProjects().map((project) => project.name).filter(Boolean);
    const visionUnderstanding = readMetaObject(lead.meta, "vision_understanding");
    const imageDataUrl = visionUnderstanding ? undefined : readLeadImageDataUrl(lead);
    const imageInstruction = isImageLead(lead)
      ? [
          "image_lead_instruction:",
          "- 这是图片/截图 Lead；图片本身是一手证据，必须先做视觉理解/OCR/UI/场景判断，再决定 target_type。",
          "- 不要把 Captured photo from telegram、Captured image、Clipboard screenshot、Image lead 这类占位文本当成内容描述。",
          "- description 必须描述图片里具体可见的内容以及它对工作/知识管理的意义。",
          "- visual_description 必须只写你从图片中看到/读到的内容；business_meaning 写基于图片内容的工作含义或下一步。",
          "- 如果 vision_understanding_packet 已提供，请只基于该结构化视觉理解包和 Lead 文本做分流，不要要求再次看图。",
          "- 如果图片显示问题/错误/异常，优先 badcase；显示成功路径/正向结果，优先 goodcase；显示改进想法/方案，优先 idea；只是待处理资料/知识点/普通 todo，优先 follow_up；如果已经能提炼出关键结论、证据判断或汇报 finding，使用 verification（产品语义为 Insight）。"
        ].join("\n")
      : "";
    const text = [
      "请把这个 Inbox Lead 分流为一个目标 Thread 工件，并转换出初始化字段。请严格输出 JSON。",
      "注意：target_type=verification 是兼容类型名，产品语义是 Insight/Key finding；它用于关键结论、证据依据、影响和汇报角度，不是实验/验证计划。",
      "输出 JSON schema: {\"target_type\":\"follow_up|badcase|goodcase|idea|verification\",\"title\":\"\",\"description\":\"\",\"visual_description\":\"\",\"business_meaning\":\"\",\"problem\":\"\",\"question\":\"\",\"answer\":\"\",\"knowledge_tags\":[\"\"],\"classification_tags\":[\"\"],\"reason\":\"\"}。",
      `requested_target_type: ${readLeadRequestedTargetType(lead.meta) ?? "lead"}`,
      `topic_candidates: ${topicCandidates.join(", ") || "none"}`,
      `source: ${lead.source}`,
      `modality: ${isImageLead(lead) ? "image" : "text"}`,
      `image_asset: ${isImageLead(lead) ? describeLeadAssetForPrompt(lead) : "none"}`,
      visionUnderstanding ? `vision_understanding_packet: ${JSON.stringify(visionUnderstanding)}` : "",
      imageInstruction,
      `summary: ${lead.summary}`,
      `knowledge_tags: ${lead.knowledge_tags.join(", ")}`,
      `classification_tags: ${lead.classification_tags.join(", ")}`,
      `content: ${truncateForPrompt(lead.raw_content, 3_000)}`
    ]
      .filter(Boolean)
      .join("\n");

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
    const sourceText = sourceLead ? sourceTextForFallback(sourceLead, thread.description) : thread.description;
    const imageDataUrl = sourceLead ? readLeadImageDataUrl(sourceLead) : undefined;
    const imageInstruction = imageDataUrl
      ? [
          "image_conversion_instruction:",
          "- 源 Lead 带有图片。请基于图片视觉内容和用户纠错指令初始化目标类型。",
          "- 不要把 Captured photo from telegram、Captured image、Clipboard screenshot、Image lead 这类占位文本当成图片描述。"
        ].join("\n")
      : "";
    const text = [
      "用户认为当前 artifact 类型识别或编译有误。请基于原始 Lead raw data、当前 artifact 和用户纠错指令，初始化一个新的目标类型 create 表单。",
      "注意：target_type=verification 在产品中表示 Insight/Key finding，不是实验计划。字段应围绕关键结论、依据、影响和汇报角度。",
      "只输出 JSON：{\"target_type\":\"follow_up|badcase|goodcase|idea|verification\",\"title\":\"\",\"description\":\"\",\"problem\":\"\",\"question\":\"\",\"answer\":\"\",\"knowledge_tags\":[\"\"],\"classification_tags\":[\"\"]}。",
      `target_type: ${targetType}`,
      `instruction: ${instruction || "none"}`,
      `topic_candidates: ${topicCandidates.join(", ") || "none"}`,
      `current_type: ${thread.type}`,
      `current_title: ${thread.title}`,
      `current_description: ${thread.description}`,
      `current_problem: ${thread.problem}`,
      `current_question: ${thread.question}`,
      `source_lead_summary: ${sourceLead?.summary ?? ""}`,
      imageInstruction,
      `source_lead_raw_data: ${truncateForPrompt(sourceText, 3_500)}`
    ]
      .filter(Boolean)
      .join("\n");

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

function parseLeadDistributionCompileResult(content: string): LeadDistributionCompileResult | undefined {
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
      visual_description: typeof value.visual_description === "string" ? truncateForPrompt(value.visual_description.trim(), 4_000) : "",
      business_meaning: typeof value.business_meaning === "string" ? truncateForPrompt(value.business_meaning.trim(), 2_000) : "",
      problem: typeof value.problem === "string" ? truncateForPrompt(value.problem.trim(), 1_600) : "",
      question: typeof value.question === "string" ? truncateForPrompt(value.question.trim(), 1_000) : "",
      answer: typeof value.answer === "string" ? truncateForPrompt(value.answer.trim(), 1_000) : "",
      lean_artifact: normalizeLeanArtifactCard(value.lean_artifact, target as ThreadType),
      compile_trace: normalizeCompileTraceInput(value.compile_trace),
      knowledge_tags: normalizeCompileTags(value.knowledge_tags),
      classification_tags: normalizeCompileTags(value.classification_tags),
      reason: typeof value.reason === "string" ? truncateForPrompt(value.reason.trim(), 400) : ""
    };
  } catch {
    return undefined;
  }
}

function normalizeLeadDistributionCompile(lead: Lead, compile: LeadDistributionCompileResult): LeadDistributionCompileResult {
  const description =
    firstSpecificText(compile.description, compile.visual_description, compile.business_meaning) ||
    (isImageLead(lead)
      ? "Image content needs a vision-capable Brain provider and a local image asset before SPA can summarize it."
      : lead.raw_content);
  const title = firstSpecificText(compile.title, summarizeForTitle(description), lead.summary) || lead.summary;
  const leanArtifact =
    normalizeLeanArtifactCard(compile.lean_artifact, compile.target_type) ??
    normalizeLeanArtifactCard(
      {
        type: compile.target_type,
        title,
        sections: legacyCompileSections(compile.target_type, { ...compile, description }),
        topic_names: compile.classification_tags ?? [],
        reason: compile.reason
      },
      compile.target_type
    );
  return {
    ...compile,
    title: truncateForPrompt(title, 120),
    description: truncateForPrompt(description, 4_000),
    lean_artifact: leanArtifact,
    compile_trace: normalizeCompileTrace(compile.compile_trace)
  };
}

function legacyCompileSections(type: ThreadType, compile: LeadDistributionCompileResult) {
  if (type === "badcase") {
    return [
      { key: "what_happened", label: "What happened", value: compile.description ?? "" },
      { key: "why_it_matters", label: "Why it matters", value: compile.problem ?? compile.business_meaning ?? "" },
      { key: "lesson_or_next_action", label: "Lesson or next action", value: compile.answer ?? "" }
    ];
  }
  if (type === "goodcase") {
    return [
      { key: "what_worked", label: "What worked", value: compile.description ?? "" },
      { key: "why_it_matters", label: "Why it matters", value: compile.problem ?? compile.business_meaning ?? "" },
      { key: "reusable_hint", label: "Reusable hint", value: compile.answer ?? "" }
    ];
  }
  if (type === "idea") {
    return [
      { key: "idea", label: "Idea", value: compile.description ?? "" },
      { key: "why_it_matters", label: "Why it matters", value: compile.problem ?? compile.business_meaning ?? "" },
      { key: "next_action", label: "Next action", value: compile.answer ?? "" }
    ];
  }
  if (type === "verification") {
    return [
      { key: "finding", label: "Finding", value: compile.problem ?? compile.description ?? "" },
      { key: "reason", label: "Reason", value: compile.answer ?? compile.business_meaning ?? compile.reason ?? "" }
    ];
  }
  return [
    { key: "note", label: "Note", value: compile.description ?? compile.business_meaning ?? "" },
    { key: "next_action", label: "Next action", value: compile.answer ?? "" },
    { key: "due_date", label: "Due date", value: "" }
  ];
}

function buildCompileFailure(stage: string, reason: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    retryable: true,
    stage,
    reason,
    failed_at: new Date().toISOString(),
    ...extra
  };
}

function buildJsonFailureDiagnostics(result: OpenAICompatibleChatResult): {
  reason: "llm_output_truncated" | "empty_llm_response" | "invalid_llm_json";
  finish_reason?: string;
  output_content_length: number;
  completion_tokens?: number;
  reasoning_tokens?: number;
} {
  const outputContentLength = result.content.length;
  const completionTokens = readUsageNumber(result.usage, "completion_tokens");
  const reasoningTokens = readNestedUsageNumber(result.usage, "completion_tokens_details", "reasoning_tokens");
  const reason =
    result.finish_reason === "length"
      ? "llm_output_truncated"
      : result.content.trim()
        ? "invalid_llm_json"
        : "empty_llm_response";
  return {
    reason,
    finish_reason: result.finish_reason,
    output_content_length: outputContentLength,
    completion_tokens: completionTokens,
    reasoning_tokens: reasoningTokens
  };
}

function readUsageNumber(usage: Record<string, unknown> | undefined, key: string): number | undefined {
  const value = usage?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function readNestedUsageNumber(usage: Record<string, unknown> | undefined, objectKey: string, key: string): number | undefined {
  const objectValue = usage?.[objectKey];
  if (!objectValue || typeof objectValue !== "object" || Array.isArray(objectValue)) return undefined;
  const value = (objectValue as Record<string, unknown>)[key];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function normalizeCompileTrace(
  input: Partial<CompileWorkflowTrace> | undefined,
  provider?: string,
  model?: string
): CompileWorkflowTrace {
  const inputStages = Array.isArray(input?.stages) ? input.stages : [];
  const stages = inputStages
    .map((stage) => normalizeCompileStage(stage))
    .filter((stage): stage is CompileStageTrace => Boolean(stage));
  return {
    version: "inbox-compile-v1",
    generated_at: typeof input?.generated_at === "string" ? input.generated_at : new Date().toISOString(),
    stages: stages.length
      ? stages
      : [
          { stage: "normalize", status: "ok", summary: "Lead source and metadata normalized." },
          { stage: "understand", status: "ok", summary: "Lead content interpreted." },
          { stage: "route_transform", status: "ok", summary: "Lead routed and transformed into one artifact." },
          { stage: "materialize", status: "ok", summary: "Artifact ready for materialization." }
        ],
    provider,
    model,
    prompt_key: "lead_distribution_compile",
    prompt_version: typeof input?.prompt_version === "string" ? input.prompt_version : undefined
  };
}

function normalizeCompileTraceInput(input: unknown): Partial<CompileWorkflowTrace> | undefined {
  return input && typeof input === "object" ? (input as Partial<CompileWorkflowTrace>) : undefined;
}

function normalizeCompileStage(input: unknown): CompileStageTrace | undefined {
  if (!input || typeof input !== "object") return undefined;
  const record = input as Record<string, unknown>;
  const stage = record.stage;
  const status = record.status;
  if (stage !== "normalize" && stage !== "understand" && stage !== "route_transform" && stage !== "materialize") return undefined;
  if (status !== "ok" && status !== "warning" && status !== "failed") return undefined;
  return {
    stage,
    status,
    summary: typeof record.summary === "string" ? truncateForPrompt(record.summary.trim(), 500) : "",
    warnings: Array.isArray(record.warnings)
      ? record.warnings.filter((warning): warning is string => typeof warning === "string" && Boolean(warning.trim())).map((warning) => truncateForPrompt(warning.trim(), 300))
      : undefined
  };
}

function readLeadRequestedTargetType(meta: Record<string, unknown>): string | undefined {
  const value = meta.requested_target_type;
  return typeof value === "string" && leadCompileTargetTypes.includes(value as (typeof leadCompileTargetTypes)[number]) ? value : undefined;
}

function hasUsableLeadDistributionCompile(lead: Lead): boolean {
  const compile = readMetaObject(lead.meta, "lead_distribution_compile");
  if (!compile) return false;
  if (!isImageLead(lead)) return true;
  return Boolean(
    firstSpecificText(
      typeof compile.description === "string" ? compile.description : undefined,
      typeof compile.visual_description === "string" ? compile.visual_description : undefined,
      typeof compile.business_meaning === "string" ? compile.business_meaning : undefined
    )
  );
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
  const sourceText = sourceLead ? sourceTextForFallback(sourceLead, thread.description) : thread.description;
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
  const imageDataUrl = sourceLead ? readLeadImageDataUrl(sourceLead) : undefined;
  const imageInstruction = imageDataUrl
    ? [
        "image_compile_instruction:",
        "- 源 Lead 带有图片。必须先阅读图片内容，再编译 artifact。",
        "- 不要把 Captured photo from telegram、Captured image、Clipboard screenshot、Image lead 这类占位文本当成图片描述。",
        "- summary/description/structured fields 必须体现图片中实际可见的信息、文字、界面、问题或结论。"
      ].join("\n")
    : "";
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
    imageInstruction,
    `source_content: ${truncateForPrompt(sourceText, 3_000)}`
  ]
    .filter(Boolean)
    .join("\n");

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
  const sourceText = sourceLead
    ? sourceTextForFallback(sourceLead, thread.description || thread.problem || thread.question || thread.title)
    : thread.description || thread.problem || thread.question || thread.title;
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
  const imageDataUrl = sourceLead ? readLeadImageDataUrl(sourceLead) : undefined;
  const imageInstruction = imageDataUrl
    ? [
        "image_compile_instruction:",
        "- 源 Lead 带有图片。必须先阅读图片内容，再输出 image_summary。",
        "- image_summary 要说明图片中实际可见的内容、可读文字、界面/流程和可能的业务含义。",
        "- 不要用 Captured photo from telegram、Captured image、Clipboard screenshot、Image lead 这类占位文本替代视觉理解。"
      ].join("\n")
    : "";
  const text = [
    "请编译这个 idea。请严格输出 JSON。",
    `current_title: ${thread.title}`,
    `topic_candidates: ${thread.classification_tags.join(", ") || "unassigned"}`,
    `problem: ${thread.problem || ""}`,
    `description: ${thread.description || ""}`,
    sourceLead ? `source: ${sourceLead.source}` : "",
    sourceLead ? `source_summary: ${sourceLead.summary}` : "",
    imageInstruction,
    `source_content: ${truncateForPrompt(sourceText, 3_000)}`
  ]
    .filter(Boolean)
    .join("\n");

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
  const sourceText = sourceLead ? sourceTextForFallback(sourceLead, thread.description || thread.problem || thread.title) : thread.description || thread.problem || thread.title;
  const imageSummary = isImageLead(sourceLead) ? "Image content needs an enabled vision-capable Brain provider and local image asset to summarize." : "";
  return {
    title: sanitizeGeneratedIdeaTitle(thread.title || sourceLead?.summary || summarizeForTitle(sourceText)),
    image_summary: imageSummary,
    structured_reading: `This idea is based on: ${truncateForPrompt(sourceText, 520)}`,
    polished_text: thread.description || sourceText,
    critique: "Evidence and impact still need human review before this becomes a decision.",
    suggestions: "Clarify target user, expected impact, evidence needed, and the smallest next refinement step.",
    affirmations: "The idea is worth preserving because it captures a concrete observation that can be refined into a testable direction.",
    source: "fallback",
    generated_at: new Date().toISOString(),
    provider,
    reason,
    raw_response: rawResponse
  };
}

function diagnosticCompileFields(value: Record<string, unknown> | IdeaCompilePayload): {
  source?: string;
  provider?: string;
  model?: string;
} {
  return {
    source: typeof value.source === "string" ? value.source : undefined,
    provider: typeof value.provider === "string" ? value.provider : undefined,
    model: typeof value.model === "string" ? value.model : undefined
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
  if (!title || isGenericImageCaptureText(title)) return "Untitled idea";
  return truncateForPrompt(title, 120);
}

function readMetaObject(meta: Record<string, unknown>, key: string): Record<string, unknown> | undefined {
  const value = meta[key];
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function isGenericThreadTitle(title: string): boolean {
  return /^(clipboard:)?(Clipboard screenshot|Image lead|Untitled idea)/i.test(title.trim()) || isGenericImageCaptureText(title);
}

function firstSpecificText(...values: Array<string | undefined>): string {
  for (const value of values) {
    const normalized = value?.trim();
    if (normalized && !isGenericImageCaptureText(normalized)) return normalized;
  }
  return "";
}

function sourceTextForFallback(sourceLead: Lead, fallback: string): string {
  if (!isImageLead(sourceLead)) return sourceLead.raw_content || fallback;
  return firstSpecificText(sourceLead.summary, sourceLead.raw_content, fallback) || "Image content needs vision understanding before it can be summarized.";
}

function isGenericImageCaptureText(value: string): boolean {
  const normalized = value.replace(/\s+/g, " ").trim();
  return (
    /^(clipboard:)?\s*(clipboard screenshot|image lead|untitled idea)$/i.test(normalized) ||
    /^captured\s+(photo|image|picture|screenshot)(\s+from\s+[\w:-]+)?$/i.test(normalized) ||
    /^image\s+content\s+needs\s+.*(?:vision|visual|image asset|summariz)/i.test(normalized)
  );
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
