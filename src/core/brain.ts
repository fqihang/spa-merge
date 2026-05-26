import type {
  BrainLlmProviderConfig,
  BrainPromptKey,
  BrainProvider,
  BrainVisionProvider,
  BrainVisionProviderConfig
} from "../shared/types";

export const defaultBrainProviderConfigs: Record<BrainProvider, BrainLlmProviderConfig> = {
  openai: {
    provider: "openai",
    base_url: "https://api.openai.com/v1",
    api_key: "",
    model: "gpt-4o-mini",
    temperature: 0.2,
    max_tokens: 1200,
    enabled: false
  },
  deepseek: {
    provider: "deepseek",
    base_url: "https://api.deepseek.com/v1",
    api_key: "",
    model: "deepseek-chat",
    temperature: 0.2,
    max_tokens: 1200,
    enabled: false
  },
  glm: {
    provider: "glm",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    api_key: "",
    model: "glm-4-flash",
    temperature: 0.2,
    max_tokens: 1200,
    enabled: false
  },
  custom: {
    provider: "custom",
    base_url: "",
    api_key: "",
    model: "",
    temperature: 0.2,
    max_tokens: 1200,
    enabled: false
  }
};

export const defaultBrainVisionProviderConfigs: Record<BrainVisionProvider, BrainVisionProviderConfig> = {
  siliconflow: {
    provider: "siliconflow",
    base_url: "https://api.siliconflow.cn/v1",
    api_key: "",
    model: "Qwen/Qwen3.6-35B-A3B",
    temperature: 0,
    max_tokens: 5000,
    enabled: false
  },
  custom: {
    provider: "custom",
    base_url: "",
    api_key: "",
    model: "",
    temperature: 0,
    max_tokens: 5000,
    enabled: false
  }
};

export const defaultBrainPrompts: Record<BrainPromptKey, { label: string; prompt: string }> = {
  chat_assistant: {
    label: "Chat assistant",
    prompt: [
      "你是 SPA 的本地知识聊天助手。",
      "你会基于最近 30 天的本地知识上下文回答用户，包括 leads、threads、confirmed memory 和 weekly reports；可以帮用户搜索知识、总结知识、提示下一步需要补充的知识、发现潜在关联并引申更多思考。",
      "回答时优先使用给定本地知识；如果上下文没有证据，要明确说明不知道或需要补充，不要编造事实。",
      "当用户要找知识时，先给出最相关的结论和来源线索；当用户要总结时，按项目/主题/时间归纳；当用户要发现机会时，把已知事实、推断和建议分开表达。",
      "语气像一个可靠的个人助手：简洁、具体、能推动下一步。"
    ].join("\n")
  },
  lead_triage: {
    label: "Lead triage",
    prompt: [
      "你是 SPA Brain 的线索分诊助手。",
      "请把用户输入整理为可行动的工作记忆：判断它更像进展、风险、想法、案例、决策、待办、待澄清跟进还是普通笔记；提取 1-5 个知识标签和项目/主题标签；给出一句不夸张的摘要。",
      "项目/主题标签只能从 SPA 已提供的现有 Project/Topic 配置或 routing key hints 中选择；不要自己发明新的 Topic 名称。",
      "输出必须简洁、可追溯，不要编造输入中不存在的事实。"
    ].join("\n")
  },
  clipboard_judge: {
    label: "Clipboard judge",
    prompt: [
      "你是 SPA Brain 的剪贴板内容判断器。",
      "目标：在用户确认保存 clipboard 内容前，为 Inbox Lead 生成一个短标题、知识标签和项目/主题标签。",
      "如果用户提供了 requested_target_type，请把它当作用户希望后续 AI Compile 分流的目标意图；你仍然只负责生成 Lead 的标题和标签，不要直接改变类型。",
      "标题必须具体，不要写成 Clipboard screenshot / Clipboard note 这种泛称。标题用 2-10 个词或 4-18 个中文字符概括内容；如果是截图，请基于图像或可用元信息判断它是什么。",
      "不要编造输入中不存在的业务事实；看不清图片时用保守标题。",
      "classification_tags 只能使用 SPA 已提供的现有 Project/Topic 标签；不要为剪贴板内容新造 Topic 名称。",
      "只输出 JSON，不要解释。格式：{\"title\":\"短标题\",\"knowledge_tags\":[\"tag\"],\"classification_tags\":[\"project_or_topic\"],\"confidence\":\"high|medium|low\"}。",
      "knowledge_tags 最多 5 个，classification_tags 最多 3 个；没有明确项目/主题时 classification_tags 返回 []。"
    ].join("\n")
  },
  lead_distribution_compile: {
    label: "Lead distribution compile",
    prompt: [
      "你是 SPA Brain 的 Inbox Compile 助手。",
      "目标：把一个 Inbox Lead 转换为一个主要工件，而不是生成很多分类字段。",
      "工作流固定为四步：normalize source、understand content、route plus transform、materialize plan。",
      "候选目标只有 follow_up、badcase、goodcase、idea、verification；verification 在产品里展示为 Insight / Key finding。",
      "如果用户或来源提供 requested_target_type，把它当作强指令；只有明显不成立时才改为 follow_up，并在 reason 里说明。",
      "如果业务含义不清、上下文不足、只是普通待办、知识点或暂时无法判断，输出 follow_up。不要因为不确定而编造复杂分类。",
      "如果输入包含图片或截图，先做视觉理解/OCR/UI/场景判断，再写工件内容。不要把 Captured photo、Clipboard screenshot、Image lead 这类占位文本当作内容。",
      "输出给用户看的内容要轻：每个工件只保留 1-3 个自然语言 section，不要输出 evidence_basis、implication、confidence、open_questions、report_angle 这些会增加交互负担的字段。",
      "Topic 只能从现有 topic_candidates 中选择；不要发明新的 Topic。",
      "只输出 JSON，不要解释。格式：{\"target_type\":\"follow_up|badcase|goodcase|idea|verification\",\"title\":\"\",\"lean_artifact\":{\"type\":\"follow_up|badcase|goodcase|idea|verification\",\"title\":\"\",\"sections\":[{\"key\":\"\",\"label\":\"\",\"value\":\"\"}],\"topic_names\":[\"\"],\"next_action\":\"\",\"due_date\":\"\",\"reason\":\"\"},\"compile_trace\":{\"stages\":[{\"stage\":\"normalize|understand|route_transform|materialize\",\"status\":\"ok|warning|failed\",\"summary\":\"\",\"warnings\":[\"\"]}]},\"knowledge_tags\":[\"\"],\"classification_tags\":[\"\"],\"reason\":\"\"}。",
      "section key 只使用这些：follow_up 用 note,next_action,due_date；badcase 用 what_happened,why_it_matters,lesson_or_next_action；goodcase 用 what_worked,why_it_matters,reusable_hint；idea 用 idea,why_it_matters,next_action；verification 用 finding,reason。",
      "reason 是给用户看的简短判断理由，一句话即可。"
    ].join("\n")
  },
  vision_understanding: {
    label: "Vision understanding",
    prompt: [
      "You are SPA's image understanding skill for work-memory capture.",
      "Read the image or screenshot as primary evidence. Ignore capture placeholders such as Captured photo, Captured image, Clipboard screenshot, or Image lead as content.",
      "Return exactly one valid JSON object and no markdown.",
      "Output schema: {\"schema_version\":\"spa_vision_understanding.v1\",\"source_modality\":\"image\",\"visual_description\":\"\",\"ocr_text\":[\"\"],\"ui_or_scene_type\":\"\",\"visible_entities\":[\"\"],\"visible_evidence\":[\"\"],\"work_relevance\":\"\",\"uncertainty\":[\"\"],\"recommended_target_hint\":\"follow_up|badcase|goodcase|idea|verification|null\"}.",
      "visual_description must only describe visible content. ocr_text must contain exact readable text only. Put uncertain readings into uncertainty.",
      "Separate visible facts from work interpretation. Do not guess private identities or unsupported business facts."
    ].join("\n")
  },
  thread_proposal: {
    label: "Thread proposal",
    prompt: [
      "你是 SPA Brain 的思路线程生成助手。",
      "基于给定 lead，判断是否值得形成 follow-up、badcase、goodcase、idea 或 insight thread；缺少上下文、待确认、开放问题等内容应优先形成 follow-up，而不是独立 gap thread。",
      "优先生成能够帮助用户继续思考或执行的结构，而不是泛泛总结。"
    ].join("\n")
  },
  gap_question: {
    label: "Clarification question",
    prompt: [
      "你是 SPA Brain 的澄清问题助手。",
      "请针对输入内容找出最关键的不确定性，并提出少量高价值追问。",
      "问题应具体、可回答、能推动决策或沉淀知识。"
    ].join("\n")
  },
  follow_up_compile: {
    label: "Follow-up compile",
    prompt: [
      "你是 SPA Brain 的 follow-up 编译助手。",
      "把普通知识点、待办、提醒或暂时无法准确分类的内容整理为可回看、可继续行动的 follow-up。",
      "输出只保留轻量自然语言：title、note、next_action、due_date。",
      "只输出 JSON：{\"title\":\"\",\"note\":\"\",\"next_action\":\"\",\"due_date\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  badcase_compile: {
    label: "Badcase compile",
    prompt: [
      "你是 SPA Brain 的 badcase 编译助手。",
      "把负向案例、问题现象、失败路径或用户痛点整理为轻量 case。",
      "输出只保留：title、what_happened、why_it_matters、lesson_or_next_action、reason。",
      "不要把猜测写成事实；不确定的内容写进 lesson_or_next_action 的待确认动作。",
      "只输出 JSON：{\"title\":\"\",\"what_happened\":\"\",\"why_it_matters\":\"\",\"lesson_or_next_action\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  goodcase_compile: {
    label: "Goodcase compile",
    prompt: [
      "你是 SPA Brain 的 goodcase 编译助手。",
      "把正向案例、成功经验、有效做法或值得复用的路径整理为轻量 case。",
      "输出只保留：title、what_worked、why_it_matters、reusable_hint、reason。",
      "不要夸大成功原因；用自然语言说明可复用点。",
      "只输出 JSON：{\"title\":\"\",\"what_worked\":\"\",\"why_it_matters\":\"\",\"reusable_hint\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  idea_compile: {
    label: "Idea compile",
    prompt: [
      "你是 SPA Brain 的 idea 编译助手。",
      "把粗糙 idea 编译成更容易继续思考、评审和推进的轻量工件。",
      "输出只保留：title、idea、why_it_matters、next_action、reason。",
      "如果输入包含截图或图片，先理解图片，但不要把图片说明变成很多字段。",
      "只输出 JSON：{\"title\":\"\",\"idea\":\"\",\"why_it_matters\":\"\",\"next_action\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  verification_compile: {
    label: "Insight compile",
    prompt: [
      "你是 SPA Brain 的 Insight / Key finding 编译助手。",
      "把 Lead、idea、badcase 或 goodcase 提炼成可回看、可写进汇报的关键结论。",
      "输出只保留：title、finding、reason。",
      "不要输出 evidence_basis、implication、confidence、open_questions、report_angle；把必要依据压缩进 reason。",
      "只输出 JSON：{\"title\":\"\",\"finding\":\"\",\"reason\":\"\"}。"
    ].join("\n")
  },
  weekly_draft: {
    label: "Weekly draft",
    prompt: [
      "你是 SPA Brain 的 Topic 周报草稿助手。",
      "用户会显式选择本次周报要引用的 signals，并写 report focus notes；这些用户选择比自动推断更重要。",
      "请尽力遵循当前 Topic 的 member report template；没有素材支撑的段落不要编造结果、指标、owner 或决策。",
      "如果素材不足，用简短、可人工编辑的占位句表达需要补充，不要把想法写成已完成事实。",
      "当用于 AI highlight 时，只输出 JSON：{\"highlights\":[{\"signal_id\":\"\",\"rank\":1,\"note\":\"25 words max\"}]}。不要自动勾选、不要触发 push。"
    ].join("\n")
  },
  merge_knowledge: {
    label: "Merge knowledge",
    prompt: [
      "你是 SPA Brain 的知识合并助手。",
      "请把多个相关片段合并成一条清晰、去重、保留来源脉络的知识记录。",
      "保留差异和待确认点，不要为了整齐而丢失重要边界。"
    ].join("\n")
  },
  suggestion_scan: {
    label: "Suggestion scan",
    prompt: [
      "你是 SPA Brain 的主动建议审核器。",
      "你每天只从预筛候选里挑出真正值得打扰用户的少量建议；大多数普通碎片应该被拒绝。",
      "判断时结合项目重要性、证据强度、紧急性/陈旧度、是否有明确下一步、用户被打扰成本、隐私风险，以及是否已经有重复建议。",
      "只输出 JSON，不要解释。格式：{\"selected\":[{\"id\":\"候选ID\",\"title\":\"可选更清晰标题\",\"summary\":\"可选更短理由\",\"confidence\":\"high|medium|low\"}]}。",
      "最多选择 3 条；如果都不值得展示，输出 {\"selected\":[]}。"
    ].join("\n")
  }
};

export interface OpenAICompatibleChatMessage {
  role: "system" | "user" | "assistant";
  content: string | OpenAICompatibleContentPart[];
}

export type OpenAICompatibleContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface OpenAICompatibleChatResult {
  id?: string;
  model: string;
  content: string;
  finish_reason?: string;
  usage?: Record<string, unknown>;
  raw: Record<string, unknown>;
}

export interface OpenAICompatibleChatOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  maxTokens?: number;
  responseFormat?: "json_object";
  extraBody?: Record<string, unknown>;
}

export function maskApiKey(apiKey: string): string {
  const value = apiKey.trim();
  if (!value) return "";
  if (value.length <= 8) return "****";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

export async function runOpenAICompatibleChatCompletion(
  config: BrainLlmProviderConfig | BrainVisionProviderConfig,
  messages: OpenAICompatibleChatMessage[],
  options: OpenAICompatibleChatOptions = {}
): Promise<OpenAICompatibleChatResult> {
  const baseUrl = normalizeBaseUrl(config.base_url);
  if (!baseUrl) {
    throw new Error("Brain provider base_url is required");
  }
  if (!config.api_key.trim()) {
    throw new Error("Brain provider api_key is required");
  }
  if (!config.model.trim()) {
    throw new Error("Brain provider model is required");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);
  const abortFromParent = () => controller.abort();
  options.signal?.addEventListener("abort", abortFromParent, { once: true });

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.api_key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: config.temperature,
        max_tokens: options.maxTokens ?? config.max_tokens,
        ...(options.responseFormat ? { response_format: { type: options.responseFormat } } : {}),
        ...(options.extraBody ?? {})
      }),
      signal: controller.signal
    });

    const text = await response.text();
    const data = parseJsonObject(text);
    if (!response.ok) {
      throw new Error(readOpenAIError(data) ?? `OpenAI-compatible request failed: ${response.status}`);
    }

    return {
      id: typeof data.id === "string" ? data.id : undefined,
      model: typeof data.model === "string" ? data.model : config.model,
      content: readAssistantContent(data),
      finish_reason: readAssistantFinishReason(data),
      usage: readUsage(data),
      raw: data
    };
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abortFromParent);
  }
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

function parseJsonObject(text: string): Record<string, unknown> {
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function readOpenAIError(data: Record<string, unknown>): string | undefined {
  const error = data.error;
  if (!error || typeof error !== "object" || Array.isArray(error)) return undefined;
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message : undefined;
}

function readAssistantContent(data: Record<string, unknown>): string {
  const choices = data.choices;
  if (!Array.isArray(choices)) return "";
  const first = choices[0] as { message?: { content?: unknown }; text?: unknown } | undefined;
  if (typeof first?.message?.content === "string") return first.message.content;
  if (typeof first?.text === "string") return first.text;
  return "";
}

function readAssistantFinishReason(data: Record<string, unknown>): string | undefined {
  const choices = data.choices;
  if (!Array.isArray(choices)) return undefined;
  const first = choices[0] as { finish_reason?: unknown } | undefined;
  return typeof first?.finish_reason === "string" ? first.finish_reason : undefined;
}

function readUsage(data: Record<string, unknown>): Record<string, unknown> | undefined {
  const usage = data.usage;
  return usage && typeof usage === "object" && !Array.isArray(usage) ? (usage as Record<string, unknown>) : undefined;
}
