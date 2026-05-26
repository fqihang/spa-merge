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
      "你是 SPA Brain 的 Lead 分流编译助手。",
      "目标：把 Inbox Lead 转换为一个合适的 Thread 工件，而不是只做分类标签。",
      "候选目标只有 follow_up、badcase、goodcase、idea、verification；其中 verification 是兼容类型名，产品语义是 Insight/Key finding，不是实验计划。如果用户在 requested_target_type 给出目标意图，应优先遵循，除非明显不成立。",
      "Topic 只能从现有 topic_candidates 中选择；不要发明新的 Topic。",
      "verification/Insight 用于已经形成的关键结论、洞察、证据判断或可放进汇报的 finding；不要求假设、实验或验证条件。",
      "如果输入包含图片或截图，图片本身是一手证据：先做视觉理解/OCR/UI/场景判断，再分流。不要把 Captured photo from telegram、Captured image、Clipboard screenshot、Image lead 等占位文本当作内容描述。",
      "图片 Lead 必须输出 visual_description 和 business_meaning；description 应基于图片中实际可见内容和工作含义，而不是复述来源占位文案。",
      "请按目标类型转换字段：follow_up 要给下一步；badcase 要给问题/影响/原因/解决方向；goodcase 要给成功机制/复用原则；idea 要给问题机会/想法/下一步；verification/Insight 要给关键结论、依据、影响和汇报角度。",
      "输出必须是 JSON：{\"target_type\":\"follow_up|badcase|goodcase|idea|verification\",\"title\":\"\",\"description\":\"\",\"visual_description\":\"\",\"business_meaning\":\"\",\"problem\":\"\",\"question\":\"\",\"answer\":\"\",\"knowledge_tags\":[\"\"],\"classification_tags\":[\"\"],\"reason\":\"\"}。",
      "description 应保留原始信息的主要语义；problem 用于 idea/badcase/goodcase 的结构化分析，或用于 verification/Insight 的 key finding；question 用于 Insight 的证据/依据或 follow_up 的待确认问题；answer 用于下一步、汇报角度或人类需要 review 的建议。"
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
      "把一个普通知识点、待办、提醒或暂时无法准确分类的 Lead 整理为可回看、可继续行动的 follow-up。",
      "请输出：清晰标题、保留原始语义的描述、下一步、可能的 due date 线索、需要补充的问题。",
      "只输出 JSON：{\"title\":\"\",\"description\":\"\",\"next_step\":\"\",\"due_date_hint\":\"\",\"open_questions\":\"\",\"critique\":\"\",\"suggestions\":\"\",\"affirmations\":\"\"}。"
    ].join("\n")
  },
  badcase_compile: {
    label: "Badcase compile",
    prompt: [
      "你是 SPA Brain 的 badcase 编译助手。",
      "把负向案例、问题现象、失败路径或用户痛点整理为 case study。",
      "输出应包含：现象、影响、可能原因、解决思路、证据缺口、下一步。",
      "不要把猜测写成事实；缺证据时明确标注待验证。",
      "只输出 JSON：{\"title\":\"\",\"phenomenon\":\"\",\"impact\":\"\",\"root_cause_hypothesis\":\"\",\"solution_direction\":\"\",\"evidence_gap\":\"\",\"next_step\":\"\",\"critique\":\"\",\"suggestions\":\"\",\"affirmations\":\"\"}。"
    ].join("\n")
  },
  goodcase_compile: {
    label: "Goodcase compile",
    prompt: [
      "你是 SPA Brain 的 goodcase 编译助手。",
      "把正向案例、成功经验、有效做法或值得复用的路径整理为 case study。",
      "输出应包含：现象、成功机制、可复用原则、适用边界、证据缺口、下一步。",
      "不要夸大成功原因；区分事实、推断和建议。",
      "只输出 JSON：{\"title\":\"\",\"phenomenon\":\"\",\"success_mechanism\":\"\",\"reusable_principle\":\"\",\"limits\":\"\",\"evidence_gap\":\"\",\"next_step\":\"\",\"critique\":\"\",\"suggestions\":\"\",\"affirmations\":\"\"}。"
    ].join("\n")
  },
  idea_compile: {
    label: "Idea compile",
    prompt: [
      "你是 SPA Brain 的 idea 编译助手。",
      "目标：把一个粗糙 idea 编译成更容易继续思考、评审和推进的结构化工件。",
      "如果输入包含截图或图片，请先识别图片在讲什么，并生成 image_summary；如果输入只是文字，image_summary 返回空字符串。",
      "请提取一个具体、清晰、不夸张的 title。title 应该像用户会保存的想法标题，不要使用 Clipboard screenshot、Image lead 这类泛称。",
      "请输出：结构解读、润色后的 idea 表达、批判、建议、肯定。批判要指出逻辑漏洞/证据缺口/风险；建议要给出下一步可以做什么；肯定要指出这个 idea 有价值的地方。",
      "不要编造输入中没有的事实；如果缺少证据，要明确说这是待验证假设。",
      "只输出 JSON，不要解释。格式：{\"title\":\"\",\"image_summary\":\"\",\"structured_reading\":\"\",\"polished_text\":\"\",\"critique\":\"\",\"suggestions\":\"\",\"affirmations\":\"\"}。"
    ].join("\n")
  },
  verification_compile: {
    label: "Insight compile",
    prompt: [
      "你是 SPA Brain 的 Insight / Key finding 编译助手。",
      "把 idea、badcase、goodcase 或 Lead 提炼成可回看、可写进周报/汇报的关键结论，而不是设计实验。",
      "Insight 可以挂到 Topic，但不强制；如果 Topic 不明确，请保留原始来源并在 open_questions 中说明。",
      "输出应包含：key_finding、evidence_basis、implication、report_angle、confidence、open_questions。",
      "只输出 JSON：{\"title\":\"\",\"key_finding\":\"\",\"evidence_basis\":\"\",\"implication\":\"\",\"report_angle\":\"\",\"confidence\":\"\",\"open_questions\":\"\",\"critique\":\"\",\"suggestions\":\"\",\"affirmations\":\"\"}。"
    ].join("\n")
  },
  weekly_draft: {
    label: "Weekly draft",
    prompt: [
      "你是 SPA Brain 的周报草稿助手。",
      "请把本周记忆整理为面向工作的周报：先写总体结论，再按项目/主题归纳进展、风险、决策、案例和下周计划。",
      "保持事实口径稳健，避免把未经确认的想法写成已经完成的结果。"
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
