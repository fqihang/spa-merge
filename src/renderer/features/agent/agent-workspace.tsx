import { BookOpen, BrainCircuit, ClipboardList, Copy, KeyRound, Loader2, MessageSquare, RefreshCw, Save, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  createTelegramPairingCode,
  loadBrainConfig,
  loadBrainPrompts,
  loadInboundMessages,
  loadProductSettings,
  loadSeaTalkLaterConfig,
  loadSeaTalkLaterStatus,
  loadTelegramConfig,
  loadTelegramStatus,
  sendChatMessage,
  syncSeaTalkLaterNow,
  syncTelegramNow,
  testBrain,
  testTelegramConfig,
  updateBrainConfigs,
  updateBrainPrompt,
  updateProductSettings,
  updateSeaTalkLaterConfig,
  updateTelegramConfig
} from "../../api";
import type { AgentWorkspaceTab, SuggestionTarget } from "../../app-types";
import { brainFunctions, brainProviderLabels, chatModeLabelKeys, chatSuggestions, suggestionKindCopy } from "../../app-constants";
import type { Translator } from "../../i18n";
import { brainProviderTypes, chatModes } from "../../../shared/types";
import type {
  BrainConfigResponse,
  BrainLlmProviderPublicConfig,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  ChatMessageInput,
  ChatMode,
  InboundMessage,
  Lead,
  MemoryEntry,
  ProductSettings,
  Project,
  ProactiveSuggestion,
  SeaTalkLaterIntegrationPublicConfig,
  SeaTalkLaterIntegrationStatus,
  TelegramIntegrationPublicConfig,
  TelegramIntegrationStatus,
  TelegramPairingCode,
  Thread
} from "../../types";
import { chatModeIcon, createLocalId, formatShortDate } from "../../utils/display";
import { selectInitialBrainProvider } from "../../utils/suggestions";
import { BrainWorkspace } from "./brain-workspace";

interface ChatPanelMessage extends ChatMessageInput {
  id: string;
  createdAt: string;
  sourceCount?: number;
}

const agentChatHistoryKey = "spa.agent.chat.history.v1";
const agentChatHistoryLimit = 200;
const chatContextMessageLimit = 20;

function trimAgentChatHistory(messages: ChatPanelMessage[]): ChatPanelMessage[] {
  return messages.slice(-agentChatHistoryLimit);
}

function readStoredAgentChatHistory(): ChatPanelMessage[] {
  if (typeof window === "undefined") return [];

  try {
    const rawHistory = window.localStorage.getItem(agentChatHistoryKey);
    if (!rawHistory) return [];

    const parsed = JSON.parse(rawHistory) as unknown;
    if (!Array.isArray(parsed)) return [];

    return trimAgentChatHistory(
      parsed
        .filter((item): item is Partial<ChatPanelMessage> => Boolean(item) && typeof item === "object")
        .filter((item) => (item.role === "user" || item.role === "assistant") && typeof item.content === "string" && item.content.trim())
        .map((item) => ({
          id: typeof item.id === "string" ? item.id : createLocalId(),
          role: item.role as ChatPanelMessage["role"],
          content: item.content ?? "",
          createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
          sourceCount: typeof item.sourceCount === "number" ? item.sourceCount : undefined
        }))
    );
  } catch {
    return [];
  }
}

function writeStoredAgentChatHistory(messages: ChatPanelMessage[]) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(agentChatHistoryKey, JSON.stringify(trimAgentChatHistory(messages)));
  } catch {
    // Chat should remain usable even if localStorage is unavailable or full.
  }
}

export function AgentWorkspace({
  activeTab,
  entries,
  leads,
  projects,
  suggestions,
  threads,
  onOpenTarget,
  onSelectTab,
  t
}: {
  activeTab: AgentWorkspaceTab;
  entries: MemoryEntry[];
  leads: Lead[];
  projects: Project[];
  suggestions: ProactiveSuggestion[];
  threads: Thread[];
  onOpenTarget: (target: SuggestionTarget) => void;
  onSelectTab: (tab: AgentWorkspaceTab) => void;
  t: Translator;
}) {
  return (
    <section className="agent-workspace">
      <div className="agent-tab-body">
        {activeTab === "chat" ? (
          <ChatPanel t={t} />
        ) : activeTab === "brain" ? (
          <BrainWorkspace promptPacks={<BrainPanel t={t} />} />
        ) : activeTab === "rules" ? (
          <AgentPlaceholderPanel
            icon={ClipboardList}
            eyebrow={t("agent.rules.title")}
            title={t("agent.rules.panelTitle")}
            description={t("agent.rules.panelDescription")}
          />
        ) : activeTab === "integrations" ? (
          <IntegrationsPanel />
        ) : activeTab === "agent-api" ? (
          <AgentPlaceholderPanel
            icon={KeyRound}
            eyebrow={t("agent.agentApi.title")}
            title={t("agent.agentApi.title")}
            description={t("agent.api.panelDescription")}
          />
        ) : activeTab === "suggestions" ? (
          <SuggestionsPanel
            suggestions={suggestions}
            onOpenTarget={onOpenTarget}
            onSelectTab={onSelectTab}
            t={t}
          />
        ) : (
          <AgentPlaceholderPanel
            icon={BrainCircuit}
            eyebrow={t("agent.workbench.title")}
            title={t("agent.workbench.panelTitle")}
            description={t("agent.workbench.panelDescription")}
          />
        )}
      </div>
    </section>
  );
}

function SuggestionsPanel({
  suggestions,
  onOpenTarget,
  onSelectTab,
  t
}: {
  suggestions: ProactiveSuggestion[];
  onOpenTarget: (target: SuggestionTarget) => void;
  onSelectTab: (tab: AgentWorkspaceTab) => void;
  t: Translator;
}) {
  const [copiedId, setCopiedId] = useState<string | undefined>();

  async function copyPrompt(suggestion: ProactiveSuggestion) {
    await navigator.clipboard?.writeText(suggestion.prompt);
    setCopiedId(suggestion.id);
    window.setTimeout(() => setCopiedId((current) => (current === suggestion.id ? undefined : current)), 1400);
  }

  return (
    <section className="suggestions-panel">
      <div className="suggestion-board compact-list">
        {suggestions.map((suggestion) => {
          const copy = suggestionKindCopy[suggestion.kind];
          const Icon = copy.icon;
          const primaryCopiesPrompt = suggestion.kind === "tool" || suggestion.kind === "merge_candidate";
          return (
            <article className={`suggestion-card compact suggestion-${suggestion.kind}`} key={suggestion.id}>
              <div className="suggestion-card-head">
                <div>
                  <span className="suggestion-kind-label">
                    <Icon size={15} />
                    {t(copy.labelKey)}
                  </span>
                  <h3>{suggestion.title}</h3>
                </div>
                <span className={`suggestion-approval ${suggestion.approval}`}>{suggestionApprovalLabel(suggestion.approval, t)}</span>
              </div>
              <p>{suggestion.summary}</p>

              <div className="suggestion-evidence compact">
                {suggestion.evidence.slice(0, 2).map((item) => (
                  <span key={item}>{item}</span>
                ))}
                {suggestion.evidence.length > 2 ? <span>{t("suggestion.moreSignals", { count: suggestion.evidence.length - 2 })}</span> : null}
              </div>

              <div className="suggestion-actions compact">
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => (primaryCopiesPrompt ? void copyPrompt(suggestion) : onOpenTarget(suggestion.target))}
                >
                  <span>{primaryCopiesPrompt && copiedId === suggestion.id ? t("common.copied") : t(copy.actionKey)}</span>
                </button>
                {primaryCopiesPrompt ? (
                  <button
                    className="mini-button"
                    type="button"
                    onClick={() => (suggestion.kind === "tool" ? onSelectTab("chat") : onOpenTarget(suggestion.target))}
                  >
                    {suggestion.kind === "tool" ? <MessageSquare size={14} /> : null}
                    <span>{suggestion.kind === "tool" ? t("common.openChat") : t("common.openSource")}</span>
                  </button>
                ) : (
                  <button className="mini-button" type="button" onClick={() => void copyPrompt(suggestion)}>
                    <Copy size={14} />
                    <span>{copiedId === suggestion.id ? t("common.copied") : t("common.copyPrompt")}</span>
                  </button>
                )}
                <span className="suggestion-confidence">{t("suggestion.confidence", { level: suggestion.confidence })}</span>
              </div>
            </article>
          );
        })}
      </div>

      {suggestions.length === 0 ? (
        <div className="empty-detail suggestion-empty">
          <Sparkles size={28} />
          <span>{t("common.noHighValueSuggestions")}</span>
        </div>
      ) : null}
    </section>
  );
}

function AgentPlaceholderPanel({
  icon: Icon,
  eyebrow,
  title,
  description
}: {
  icon: typeof MessageSquare;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="brain-section agent-placeholder-panel">
      <div>
        <span className="type-pill type-note">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <Icon size={26} />
    </section>
  );
}

function suggestionApprovalLabel(approval: ProactiveSuggestion["approval"], t: Translator): string {
  switch (approval) {
    case "approval_required":
      return t("suggestion.approval.required");
    case "external_approval":
      return t("suggestion.approval.external");
    case "local":
    default:
      return t("suggestion.approval.local");
  }
}

function ChatPanel({ t }: { t: Translator }) {
  const [messages, setMessages] = useState<ChatPanelMessage[]>(() => readStoredAgentChatHistory());
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("ask");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: "end" });
  }, [loading, messages.length]);

  useEffect(() => {
    writeStoredAgentChatHistory(messages);
  }, [messages]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const content = input.trim();
    if (!content || loading) return;

    const history = messages.slice(-chatContextMessageLimit).map(({ role, content: messageContent }) => ({ role, content: messageContent }));
    const userMessage: ChatPanelMessage = {
      id: createLocalId(),
      role: "user",
      content,
      createdAt: new Date().toISOString()
    };

    setMessages((current) => trimAgentChatHistory([...current, userMessage]));
    setInput("");
    setError(undefined);
    setLoading(true);

    try {
      const response = await sendChatMessage({ message: content, mode, messages: history });
      const assistantMessage: ChatPanelMessage = {
        id: createLocalId(),
        role: "assistant",
        content: response.reply || t("chat.emptyResponse"),
        createdAt: new Date().toISOString(),
        sourceCount: response.context.source_count
      };
      setMessages((current) => trimAgentChatHistory([...current, assistantMessage]));
    } catch (chatError) {
      const message = chatError instanceof Error ? chatError.message : "Chat request failed.";
      setError(message);
      setMessages((current) =>
        trimAgentChatHistory([
          ...current,
          {
            id: createLocalId(),
            role: "assistant",
            content: message,
            createdAt: new Date().toISOString()
          }
        ])
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="chat-panel">
      <div className="chat-main">
        <div className="chat-transcript">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <Sparkles size={28} />
              <strong>{t("chat.empty.title")}</strong>
              <span>{t("chat.empty.subtitle")}</span>
              <div className="chat-suggestions">
                {chatSuggestions.map((suggestion) => (
                  <button
                    key={suggestion.text}
                    type="button"
                    onClick={() => {
                      setMode(suggestion.mode);
                      setInput(suggestion.text);
                    }}
                  >
                    <span>{t(chatModeLabelKeys[suggestion.mode])}</span>
                    {suggestion.text}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <article className={`chat-message ${message.role}`} key={message.id}>
                <div className="chat-message-meta">
                  <span>{message.role === "user" ? t("chat.you") : "SPA"}</span>
                  <time>{formatShortDate(message.createdAt)}</time>
                </div>
                <p>{message.content}</p>
                {message.role === "assistant" && message.sourceCount !== undefined ? (
                  <div className="chat-message-sources">
                    <BookOpen size={14} />
                    <span>{t("chat.sources", { count: message.sourceCount })}</span>
                  </div>
                ) : null}
              </article>
            ))
          )}
          {loading ? (
            <article className="chat-message assistant pending">
              <Loader2 size={16} className="spin" />
              <span>{t("chat.thinking")}</span>
            </article>
          ) : null}
          <div ref={transcriptEndRef} />
        </div>

        {error ? <div className="error-banner chat-error">{error}</div> : null}

        <div className="chat-mode-bar" role="group" aria-label="Chat mode">
          {chatModes.map((item) => {
            const Icon = chatModeIcon(item);
            return (
              <button
                className={mode === item ? "chat-mode-button active" : "chat-mode-button"}
                key={item}
                type="button"
                onClick={() => setMode(item)}
                title={t(chatModeLabelKeys[item])}
              >
                <Icon size={15} />
                <span>{t(chatModeLabelKeys[item])}</span>
              </button>
            );
          })}
        </div>

        <form className="chat-composer" onSubmit={submit}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t("chat.placeholder")}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button className="primary-button" disabled={loading || !input.trim()} type="submit">
            {loading ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
            <span>{t("chat.send")}</span>
          </button>
        </form>
      </div>

    </section>
  );
}

function BrainPanel({ t }: { t: Translator }) {
  const [config, setConfig] = useState<BrainConfigResponse | undefined>();
  const [productSettings, setProductSettings] = useState<ProductSettings | undefined>();
  const [provider, setProvider] = useState<BrainProvider>("openai");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiKeyEditing, setApiKeyEditing] = useState(false);
  const [prompts, setPrompts] = useState<Record<BrainPromptKey, BrainPromptConfig> | undefined>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [nextConfig, nextPrompts, nextProductSettings] = await Promise.all([loadBrainConfig(), loadBrainPrompts(), loadProductSettings()]);
        if (!mounted) return;
        setConfig(nextConfig);
        setPrompts(nextPrompts);
        setProductSettings(nextProductSettings);
        setProvider(selectInitialBrainProvider(nextConfig));
        setApiKeyInput("");
        setApiKeyEditing(false);
      } catch (error) {
        if (!mounted) return;
        setMessage(error instanceof Error ? error.message : "Failed to load brain settings.");
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const providerConfig = config?.providers[provider];

  function patchProviderConfig(patch: Partial<BrainLlmProviderPublicConfig>) {
    setConfig((current) => {
      const currentProviderConfig = current?.providers[provider];
      if (!current || !currentProviderConfig) return current;

      return {
        providers: {
          ...current.providers,
          [provider]: {
            ...currentProviderConfig,
            ...patch
          }
        }
      };
    });
  }

  async function saveConfig() {
    const currentProviderConfig = config?.providers[provider];
    if (!config || !currentProviderConfig) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const providerPatch = {
        base_url: currentProviderConfig.base_url,
        model: currentProviderConfig.model,
        temperature: currentProviderConfig.temperature,
        max_tokens: currentProviderConfig.max_tokens,
        enabled: true,
        ...(apiKeyEditing && apiKeyInput.trim() ? { api_key: apiKeyInput } : {})
      };
      const providerPatches = Object.fromEntries(
        brainProviderTypes.map((item) => [
          item,
          item === provider ? providerPatch : { enabled: false }
        ])
      );
      const updated = await updateBrainConfigs(providerPatches);
      const savedProvider = updated.providers[provider];
      setConfig(updated);
      setProvider(savedProvider.provider);
      setApiKeyInput("");
      setApiKeyEditing(false);
      setMessage(`${brainProviderLabels[provider]} config saved and active.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  function changeApiKeyInput(value: string) {
    const maskedApiKey = providerConfig?.api_key ?? "";
    setApiKeyEditing(true);

    if (maskedApiKey && value.startsWith(maskedApiKey)) {
      setApiKeyInput(value.slice(maskedApiKey.length));
      return;
    }
    if (maskedApiKey && maskedApiKey.startsWith(value)) {
      setApiKeyInput("");
      return;
    }
    setApiKeyInput(value);
  }

  function patchPrompt(key: BrainPromptKey, prompt: string) {
    setPrompts((current) =>
      current
        ? {
            ...current,
            [key]: {
              ...current[key],
              prompt
            }
          }
        : current
    );
  }

  async function savePrompt(key: BrainPromptKey) {
    const prompt = prompts?.[key];
    if (!prompt) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const updated = await updateBrainPrompt(key, prompt.prompt);
      setPrompts(updated);
      setMessage(`${prompt.label} prompt saved.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Prompt save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function runTest() {
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await testBrain(provider);
      setMessage(result.ok ? "Brain provider is configured." : `Brain is not ready: ${result.reason ?? result.error ?? "unknown"}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Brain test failed.");
    } finally {
      setSaving(false);
    }
  }

  async function patchProductSettings(patch: Partial<ProductSettings>) {
    setSaving(true);
    setMessage(undefined);
    try {
      const updated = await updateProductSettings(patch);
      setProductSettings(updated);
      setMessage("Product settings saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Product settings save failed.");
    } finally {
      setSaving(false);
    }
  }

  if (!config || !providerConfig || !productSettings) {
    return (
      <div className="empty-detail">
        <BrainCircuit size={28} />
        <span>{message ?? t("brain.loading")}</span>
      </div>
    );
  }

  return (
    <div className="brain-panel">
      {message ? <div className="info-banner">{message}</div> : null}

      <section className="brain-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-gap">{t("common.model")}</span>
            <h2>{t("brain.modelConfig")}</h2>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={saving} type="button" onClick={() => void runTest()}>
              <BrainCircuit size={16} />
              <span>{t("common.test")}</span>
            </button>
            <button className="primary-button" disabled={saving} type="button" onClick={() => void saveConfig()}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              <span>{t("common.saveConfig")}</span>
            </button>
          </div>
        </div>

        <div className="field-grid model-config-grid">
          <label>
            <span>{t("common.provider")}</span>
            <select
              value={provider}
              onChange={(event) => {
                setProvider(event.target.value as BrainProvider);
                setApiKeyInput("");
                setApiKeyEditing(false);
              }}
            >
              {brainProviderTypes.map((item) => (
                <option key={item} value={item}>
                  {brainProviderLabels[item]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t("common.baseUrl")}</span>
            <input value={providerConfig.base_url} onChange={(event) => patchProviderConfig({ base_url: event.target.value })} />
          </label>
          <label>
            <span>{t("common.model")}</span>
            <input value={providerConfig.model} onChange={(event) => patchProviderConfig({ model: event.target.value })} />
          </label>
          <label>
            <span>{t("common.apiKey")}</span>
            <input
              className={providerConfig.configured && !apiKeyEditing ? "api-key-masked" : undefined}
              type={apiKeyEditing ? "password" : "text"}
              value={apiKeyEditing ? apiKeyInput : providerConfig.api_key}
              onFocus={(event) => {
                if (!apiKeyEditing && providerConfig.api_key) event.currentTarget.select();
              }}
              onBlur={() => {
                if (apiKeyEditing && !apiKeyInput.trim()) setApiKeyEditing(false);
              }}
              onChange={(event) => changeApiKeyInput(event.target.value)}
              placeholder={providerConfig.configured ? t("brain.savedApiKey") : t("brain.pasteApiKey")}
            />
          </label>
          <div className="provider-save-state">
            <span>{providerConfig.enabled ? t("brain.activeProvider") : t("brain.selectedProvider")}</span>
            <span>{providerConfig.configured || apiKeyInput.trim() ? t("brain.apiKeyConfigured") : t("brain.apiKeyMissing")}</span>
          </div>
          <label>
            <span>{t("common.temperature")}</span>
            <input
              type="number"
              min="0"
              max="2"
              step="0.1"
              value={providerConfig.temperature}
              onChange={(event) => patchProviderConfig({ temperature: Number(event.target.value) })}
            />
          </label>
          <label>
            <span>{t("common.maxTokens")}</span>
            <input
              type="number"
              min="256"
              step="256"
              value={providerConfig.max_tokens}
              onChange={(event) => patchProviderConfig({ max_tokens: Number(event.target.value) })}
            />
          </label>
        </div>
      </section>

      <section className="brain-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-verification">AI Compile</span>
            <h2>Lead pipeline defaults</h2>
          </div>
        </div>
        <label className="settings-toggle-row">
          <input
            type="checkbox"
            checked={productSettings.auto_compile_new_leads}
            disabled={saving}
            onChange={(event) => void patchProductSettings({ auto_compile_new_leads: event.target.checked })}
          />
          <span>
            <strong>Auto AI Compile new Leads</strong>
            <small>Default is off. When enabled, new Inbox Leads are immediately distributed into follow-up, badcase, goodcase, idea, or verification artifacts.</small>
          </span>
        </label>
      </section>

      <section className="brain-section prompt-skill-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-decision">{t("brain.skills")}</span>
            <h2>{t("brain.promptSkills")}</h2>
          </div>
        </div>

        <div className="prompt-skill-list">
          {brainFunctions.map((item) => (
            <div className="prompt-skill-row" key={item.key}>
              <div className="prompt-skill-summary">
                <span className="type-pill type-decision">Skill</span>
                <h3>{prompts?.[item.key]?.label ?? item.title}</h3>
                <p>{item.description}</p>
              </div>
              <div className="prompt-skill-editor">
                <div className="prompt-skill-actions">
                  <span>{item.key.replace(/_/g, " ")}</span>
                  <button className="primary-button" disabled={saving || !prompts?.[item.key]} type="button" onClick={() => void savePrompt(item.key)}>
                    <Save size={16} />
                    <span>{t("common.savePrompt")}</span>
                  </button>
                </div>
                <textarea
                  className="prompt-textarea"
                  value={prompts?.[item.key]?.prompt ?? ""}
                  onChange={(event) => patchPrompt(item.key, event.target.value)}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function IntegrationsPanel() {
  type IntegrationAction = "telegram-save" | "telegram-test" | "telegram-pair" | "telegram-sync" | "seatalk-save" | "seatalk-sync" | "inbound-refresh";
  const [telegramConfig, setTelegramConfig] = useState<TelegramIntegrationPublicConfig | undefined>();
  const [telegramStatus, setTelegramStatus] = useState<TelegramIntegrationStatus | undefined>();
  const [seatalkLaterConfig, setSeaTalkLaterConfig] = useState<SeaTalkLaterIntegrationPublicConfig | undefined>();
  const [seatalkLaterStatus, setSeaTalkLaterStatus] = useState<SeaTalkLaterIntegrationStatus | undefined>();
  const [telegramTokenInput, setTelegramTokenInput] = useState("");
  const [telegramTokenEditing, setTelegramTokenEditing] = useState(false);
  const [pairingCode, setPairingCode] = useState<TelegramPairingCode | undefined>();
  const [inboundMessages, setInboundMessages] = useState<InboundMessage[]>([]);
  const [pendingActions, setPendingActions] = useState<IntegrationAction[]>([]);
  const [message, setMessage] = useState<string | undefined>();
  const isPending = (action: IntegrationAction) => pendingActions.includes(action);
  const beginAction = (action: IntegrationAction) => setPendingActions((current) => (current.includes(action) ? current : [...current, action]));
  const endAction = (action: IntegrationAction) => setPendingActions((current) => current.filter((item) => item !== action));

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [nextConfig, nextStatus, nextSeaTalkLaterConfig, nextSeaTalkLaterStatus, nextInboundMessages] = await Promise.all([
          loadTelegramConfig(),
          loadTelegramStatus(),
          loadSeaTalkLaterConfig(),
          loadSeaTalkLaterStatus(),
          loadInboundMessages({ limit: 8 })
        ]);
        if (!mounted) return;
        setTelegramConfig(nextConfig);
        setTelegramStatus(nextStatus);
        setSeaTalkLaterConfig(nextSeaTalkLaterConfig);
        setSeaTalkLaterStatus(nextSeaTalkLaterStatus);
        setInboundMessages(nextInboundMessages);
        setTelegramTokenInput("");
        setTelegramTokenEditing(false);
      } catch (error) {
        if (!mounted) return;
        setMessage(error instanceof Error ? error.message : "Failed to load integrations.");
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  function patchTelegramConfig(patch: Partial<TelegramIntegrationPublicConfig>) {
    setTelegramConfig((current) => (current ? { ...current, ...patch } : current));
  }

  function patchSeaTalkLaterConfig(patch: Partial<SeaTalkLaterIntegrationPublicConfig>) {
    setSeaTalkLaterConfig((current) => (current ? { ...current, ...patch } : current));
  }

  function changeTelegramTokenInput(value: string) {
    const maskedToken = telegramConfig?.bot_token ?? "";
    setTelegramTokenEditing(true);

    if (maskedToken && value.startsWith(maskedToken)) {
      setTelegramTokenInput(value.slice(maskedToken.length));
      return;
    }
    if (maskedToken && maskedToken.startsWith(value)) {
      setTelegramTokenInput("");
      return;
    }
    setTelegramTokenInput(value);
  }

  async function saveTelegram() {
    if (!telegramConfig) return;
    beginAction("telegram-save");
    setMessage(undefined);
    try {
      const updated = await updateTelegramConfig({
        enabled: telegramConfig.enabled,
        poll_interval_ms: telegramConfig.poll_interval_ms,
        long_poll_timeout_sec: telegramConfig.long_poll_timeout_sec,
        auto_ack: telegramConfig.auto_ack,
        ...(telegramTokenEditing && telegramTokenInput.trim() ? { bot_token: telegramTokenInput } : {})
      });
      const [status, nextInboundMessages] = await Promise.all([loadTelegramStatus(), loadInboundMessages({ limit: 8 })]);
      setTelegramConfig(updated);
      setTelegramStatus(status);
      setInboundMessages(nextInboundMessages);
      setTelegramTokenInput("");
      setTelegramTokenEditing(false);
      setMessage(updated.enabled ? "Telegram integration saved and polling." : "Telegram integration saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Telegram save failed.");
    } finally {
      endAction("telegram-save");
    }
  }

  async function testTelegram() {
    beginAction("telegram-test");
    setMessage(undefined);
    try {
      const result = await testTelegramConfig(telegramTokenEditing && telegramTokenInput.trim() ? telegramTokenInput : undefined);
      const [nextConfig, nextStatus, nextInboundMessages] = await Promise.all([
        loadTelegramConfig(),
        loadTelegramStatus(),
        loadInboundMessages({ limit: 8 })
      ]);
      setTelegramConfig(nextConfig);
      setTelegramStatus(nextStatus);
      setInboundMessages(nextInboundMessages);
      setMessage(
        result.ok
          ? result.webhook_conflict
            ? "Telegram token works, but webhook mode is active for this bot."
            : `Telegram token works${result.bot?.username ? ` for @${result.bot.username}` : ""}.`
          : `Telegram is not ready: ${result.error ?? "unknown"}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Telegram test failed.");
    } finally {
      endAction("telegram-test");
    }
  }

  async function createPairing() {
    beginAction("telegram-pair");
    setMessage(undefined);
    try {
      const code = await createTelegramPairingCode();
      setPairingCode(code);
      await navigator.clipboard?.writeText(code.code);
      setMessage("Telegram pairing code generated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Pairing code failed.");
    } finally {
      endAction("telegram-pair");
    }
  }

  async function syncTelegram() {
    beginAction("telegram-sync");
    setMessage(undefined);
    try {
      const result = await syncTelegramNow();
      const [nextConfig, nextStatus, nextInboundMessages] = await Promise.all([
        loadTelegramConfig(),
        loadTelegramStatus(),
        loadInboundMessages({ limit: 8 })
      ]);
      setTelegramConfig(nextConfig);
      setTelegramStatus(nextStatus);
      setInboundMessages(nextInboundMessages);
      const webhookRecoveryPrefix = result.webhook_cleared ? "Telegram webhook cleared. " : "";
      setMessage(
        result.ok
          ? `${webhookRecoveryPrefix}Telegram sync complete: ${result.updates_seen} updates, ${result.leads_created} Leads.`
          : result.error === "telegram_webhook_conflict"
            ? "Telegram sync blocked: this bot still has a webhook. Use another bot token or try Sync again after Telegram accepts webhook removal."
            : `Telegram sync failed: ${result.error ?? "unknown"}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Telegram sync failed.");
    } finally {
      endAction("telegram-sync");
    }
  }

  async function saveSeaTalkLater() {
    if (!seatalkLaterConfig) return;
    beginAction("seatalk-save");
    setMessage(undefined);
    try {
      const updated = await updateSeaTalkLaterConfig({
        enabled: seatalkLaterConfig.enabled,
        seatalk_dir: seatalkLaterConfig.seatalk_dir,
        seatalk_app: seatalkLaterConfig.seatalk_app,
        chrome_path: seatalkLaterConfig.chrome_path,
        sqlite_helper_path: seatalkLaterConfig.sqlite_helper_path,
        poll_interval_ms: seatalkLaterConfig.poll_interval_ms,
        import_existing: seatalkLaterConfig.import_existing,
        allow_ref_only_leads: seatalkLaterConfig.allow_ref_only_leads
      });
      const [status, nextInboundMessages] = await Promise.all([loadSeaTalkLaterStatus(), loadInboundMessages({ limit: 8 })]);
      setSeaTalkLaterConfig(updated);
      setSeaTalkLaterStatus(status);
      setInboundMessages(nextInboundMessages);
      setMessage(updated.enabled ? "SeaTalk Later sync saved and polling hourly." : "SeaTalk Later sync saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "SeaTalk Later save failed.");
    } finally {
      endAction("seatalk-save");
    }
  }

  async function syncSeaTalkLater() {
    beginAction("seatalk-sync");
    setMessage(undefined);
    try {
      const result = await syncSeaTalkLaterNow(seatalkLaterConfig?.import_existing);
      const [nextConfig, nextStatus, nextInboundMessages] = await Promise.all([
        loadSeaTalkLaterConfig(),
        loadSeaTalkLaterStatus(),
        loadInboundMessages({ limit: 8 })
      ]);
      setSeaTalkLaterConfig(nextConfig);
      setSeaTalkLaterStatus(nextStatus);
      setInboundMessages(nextInboundMessages);
      const updatedSuffix = result.leads_updated ? `, ${result.leads_updated} updated` : "";
      setMessage(
        result.ok
          ? `SeaTalk Later sync complete: ${result.refs_seen} refs, ${result.leads_created} Leads${updatedSuffix}${result.warning ? ` (${result.warning})` : ""}.`
          : `SeaTalk Later sync failed: ${result.error ?? "unknown"}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "SeaTalk Later sync failed.");
    } finally {
      endAction("seatalk-sync");
    }
  }

  return (
    <div className="brain-panel integrations-panel">
      {message ? <div className="info-banner">{message}</div> : null}

      <section className="brain-section integration-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-note">Connector</span>
            <h2>Telegram</h2>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={isPending("telegram-test")} type="button" onClick={() => void testTelegram()}>
              {isPending("telegram-test") ? <Loader2 size={16} className="spin" /> : <KeyRound size={16} />}
              <span>Test</span>
            </button>
            <button className="mini-button" disabled={isPending("telegram-pair")} type="button" onClick={() => void createPairing()}>
              {isPending("telegram-pair") ? <Loader2 size={16} className="spin" /> : <Copy size={16} />}
              <span>Pair Code</span>
            </button>
            <button className="mini-button" disabled={isPending("telegram-sync")} type="button" onClick={() => void syncTelegram()}>
              {isPending("telegram-sync") ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
              <span>Sync</span>
            </button>
            <button className="primary-button" disabled={isPending("telegram-save") || !telegramConfig} type="button" onClick={() => void saveTelegram()}>
              {isPending("telegram-save") ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              <span>Save Telegram</span>
            </button>
          </div>
        </div>

        {telegramConfig ? (
          <>
            <div className="field-grid telegram-config-grid">
              <label>
                <span>Bot Token</span>
                <input
                  className={telegramConfig.configured && !telegramTokenEditing ? "api-key-masked" : undefined}
                  type={telegramTokenEditing ? "password" : "text"}
                  value={telegramTokenEditing ? telegramTokenInput : telegramConfig.bot_token}
                  onFocus={(event) => {
                    if (!telegramTokenEditing && telegramConfig.bot_token) event.currentTarget.select();
                  }}
                  onBlur={() => {
                    if (telegramTokenEditing && !telegramTokenInput.trim()) setTelegramTokenEditing(false);
                  }}
                  onChange={(event) => changeTelegramTokenInput(event.target.value)}
                  placeholder={telegramConfig.configured ? "Saved bot token" : "Paste BotFather token"}
                />
              </label>
              <label>
                <span>Poll Interval</span>
                <input
                  type="number"
                  min="1000"
                  step="500"
                  value={telegramConfig.poll_interval_ms}
                  onChange={(event) => patchTelegramConfig({ poll_interval_ms: Number(event.target.value) })}
                />
              </label>
              <label>
                <span>Long Poll Timeout</span>
                <input
                  type="number"
                  min="1"
                  max="50"
                  step="1"
                  value={telegramConfig.long_poll_timeout_sec}
                  onChange={(event) => patchTelegramConfig({ long_poll_timeout_sec: Number(event.target.value) })}
                />
              </label>
              <div className="telegram-toggle-row">
                <label className="checkbox-field">
                  <input type="checkbox" checked={telegramConfig.enabled} onChange={(event) => patchTelegramConfig({ enabled: event.target.checked })} />
                  <span>Enabled</span>
                </label>
                <label className="checkbox-field">
                  <input type="checkbox" checked={telegramConfig.auto_ack} onChange={(event) => patchTelegramConfig({ auto_ack: event.target.checked })} />
                  <span>Auto Ack</span>
                </label>
              </div>
            </div>

            <div className="telegram-status-grid">
              <span>{telegramStatus?.running ? "Polling" : "Stopped"}</span>
              <span>{telegramConfig.configured || telegramTokenInput.trim() ? "Token configured" : "Token missing"}</span>
              <span>{telegramConfig.bot_username ? `@${telegramConfig.bot_username}` : "Bot untested"}</span>
              <span>{telegramStatus?.paired_chat_count ?? telegramConfig.paired_chats.length} paired chats</span>
              <span>{telegramStatus?.last_sync_at ? `Last sync ${formatShortDate(telegramStatus.last_sync_at)}` : "No sync yet"}</span>
              {telegramStatus?.last_error ? <span className="status-warning">{telegramStatus.last_error}</span> : null}
              {telegramStatus?.webhook_url ? <span className="status-warning">Webhook active; Sync will clear it</span> : null}
            </div>

            <div className="telegram-setup-guide">
              <div>
                <strong>Connect Telegram</strong>
                <span>Create a bot with BotFather, paste the token, save and test it, then generate a pair code.</span>
              </div>
              <div>
                <strong>Pair private chat</strong>
                <span>
                  Send{" "}
                  <code>{pairingCode ? `/start ${pairingCode.code}` : "/start <pairing_code>"}</code>
                  {" "}to the bot in Telegram. Only paired private chats can write into SPA.
                </span>
              </div>
              <div>
                <strong>Capture to Inbox</strong>
                <span>
                  Send text directly, or use <code>/idea</code>, <code>/badcase</code>, <code>/goodcase</code>, <code>/followup</code>, or{" "}
                  <code>/verification</code> before the text to give AI Compile a target.
                </span>
              </div>
              {telegramStatus?.webhook_url ? (
                <div className="setup-warning">
                  <strong>Webhook conflict</strong>
                  <span>
                    This bot already has a webhook. Manual Sync will clear it without dropping pending updates, then SPA can use long polling. Use another bot
                    token if that webhook belongs to another service.
                  </span>
                </div>
              ) : null}
            </div>

            {pairingCode ? (
              <div className="pairing-code-panel">
                <span>Pairing Code</span>
                <strong>{pairingCode.code}</strong>
                <small>Expires {formatShortDate(pairingCode.expires_at)}</small>
              </div>
            ) : null}

            <div className="paired-chat-list">
              {telegramConfig.paired_chats.length > 0 ? (
                telegramConfig.paired_chats.map((chat) => (
                  <div className="paired-chat-row" key={chat.chat_id}>
                    <MessageSquare size={16} />
                    <strong>{chat.display_name || chat.username || chat.chat_id}</strong>
                    <span>{chat.chat_type}</span>
                    <span>{chat.enabled ? "Enabled" : "Disabled"}</span>
                  </div>
                ))
              ) : (
                <div className="empty-inline">No paired Telegram chats</div>
              )}
            </div>
          </>
        ) : (
          <div className="empty-inline">Loading Telegram integration</div>
        )}
      </section>

      <section className="brain-section integration-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-evidence">Local Sync</span>
            <h2>SeaTalk Later</h2>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={isPending("seatalk-sync") || !seatalkLaterConfig} type="button" onClick={() => void syncSeaTalkLater()}>
              {isPending("seatalk-sync") ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
              <span>Sync</span>
            </button>
            <button className="primary-button" disabled={isPending("seatalk-save") || !seatalkLaterConfig} type="button" onClick={() => void saveSeaTalkLater()}>
              {isPending("seatalk-save") ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              <span>Save SeaTalk</span>
            </button>
          </div>
        </div>

        {seatalkLaterConfig ? (
          <>
            <p className="section-subtitle">
              Reads SeaTalk&apos;s local Later index on this Mac, dedupes by message identity, and routes new saved-for-later messages into Inbox.
            </p>
            <div className="field-grid telegram-config-grid">
              <label>
                <span>SeaTalk Data Directory</span>
                <input
                  value={seatalkLaterConfig.seatalk_dir}
                  onChange={(event) => patchSeaTalkLaterConfig({ seatalk_dir: event.target.value })}
                  placeholder="~/Library/Application Support/SeaTalk"
                />
              </label>
              <label>
                <span>Chrome Binary</span>
                <input
                  value={seatalkLaterConfig.chrome_path}
                  onChange={(event) => patchSeaTalkLaterConfig({ chrome_path: event.target.value })}
                  placeholder="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
                />
              </label>
              <label>
                <span>SeaTalk App</span>
                <input
                  value={seatalkLaterConfig.seatalk_app}
                  onChange={(event) => patchSeaTalkLaterConfig({ seatalk_app: event.target.value })}
                  placeholder="/Applications/SeaTalk.app"
                />
              </label>
              <label>
                <span>SQLite Helper</span>
                <input
                  value={seatalkLaterConfig.sqlite_helper_path}
                  onChange={(event) => patchSeaTalkLaterConfig({ sqlite_helper_path: event.target.value })}
                  placeholder="scripts/seatalk/query-seatalk-sqlite.js"
                />
              </label>
              <label>
                <span>Poll Interval</span>
                <input
                  type="number"
                  min={15 * 60_000}
                  step={15 * 60_000}
                  value={seatalkLaterConfig.poll_interval_ms}
                  onChange={(event) => patchSeaTalkLaterConfig({ poll_interval_ms: Number(event.target.value) })}
                />
              </label>
              <div className="telegram-toggle-row">
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={seatalkLaterConfig.enabled}
                    onChange={(event) => patchSeaTalkLaterConfig({ enabled: event.target.checked })}
                  />
                  <span>Enabled</span>
                </label>
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={seatalkLaterConfig.import_existing}
                    onChange={(event) => patchSeaTalkLaterConfig({ import_existing: event.target.checked })}
                  />
                  <span>Import Existing</span>
                </label>
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={seatalkLaterConfig.allow_ref_only_leads}
                    onChange={(event) => patchSeaTalkLaterConfig({ allow_ref_only_leads: event.target.checked })}
                  />
                  <span>Allow Ref-only Leads</span>
                </label>
              </div>
            </div>

            <div className="telegram-status-grid">
              <span>{seatalkLaterStatus?.running ? "Polling" : "Stopped"}</span>
              <span>{seatalkLaterStatus?.detected ? "SeaTalk index found" : "SeaTalk index missing"}</span>
              <span>{seatalkLaterStatus?.chrome_detected ? "Chrome found" : "Chrome missing"}</span>
              <span>{seatalkLaterStatus?.helper_detected ? "Helper found" : "Helper missing"}</span>
              <span>{seatalkLaterStatus?.last_refs_count ?? 0} refs last scan</span>
              <span>{seatalkLaterStatus?.last_created_count ?? 0} Leads last scan</span>
              <span>
                {seatalkLaterStatus?.last_duration_ms !== undefined ? `${seatalkLaterStatus.last_duration_ms}ms last sync` : "No duration yet"}
              </span>
              <span>{seatalkLaterStatus?.last_sync_at ? `Last sync ${formatShortDate(seatalkLaterStatus.last_sync_at)}` : "No sync yet"}</span>
              {seatalkLaterStatus?.stale ? <span className="status-warning">Stale sync</span> : null}
              {seatalkLaterStatus?.last_warning ? <span className="status-warning">{seatalkLaterStatus.last_warning}</span> : null}
              {seatalkLaterStatus?.last_error ? <span className="status-warning">{seatalkLaterStatus.last_error}</span> : null}
            </div>
          </>
        ) : (
          <div className="empty-inline">Loading SeaTalk Later integration</div>
        )}
      </section>

      <section className="brain-section integration-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-evidence">Routes</span>
            <h2>Recent inbound messages</h2>
          </div>
          <button
            className="mini-button"
            disabled={isPending("inbound-refresh")}
            type="button"
            onClick={async () => {
              beginAction("inbound-refresh");
              try {
                setInboundMessages(await loadInboundMessages({ limit: 8 }));
              } finally {
                endAction("inbound-refresh");
              }
            }}
          >
            {isPending("inbound-refresh") ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
            <span>Refresh</span>
          </button>
        </div>

        <div className="inbound-message-list">
          {inboundMessages.length > 0 ? (
            inboundMessages.map((item) => (
              <div className="inbound-message-row" key={item.id}>
                <MessageSquare size={16} />
                <div>
                  <strong>{item.body || item.source_id || "Inbound event"}</strong>
                  <span>{[item.source_type, item.sender, formatShortDate(item.received_at)].filter(Boolean).join(" · ")}</span>
                </div>
                <span>{item.route_mode}</span>
                <span>{item.route_outcome ?? item.status}</span>
              </div>
            ))
          ) : (
            <div className="empty-inline">No inbound messages yet</div>
          )}
        </div>
      </section>
    </div>
  );
}
