import {
  BookOpen,
  Bot,
  BrainCircuit,
  ClipboardList,
  Code2,
  Copy,
  FileText,
  GitBranch,
  KeyRound,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  acceptMergePortalPair,
  createSeaTalkSubscription,
  createQQBotPairingCode,
  createTelegramPairingCode,
  deleteSeaTalkSubscription,
  loadBrainConfig,
  loadBrainPrompts,
  loadObsidianConfig,
  loadObsidianStatus,
  loadProductSettings,
  loadQQBotConfig,
  loadQQBotStatus,
  loadSeaTalkLaterConfig,
  loadSeaTalkLaterStatus,
  loadSeaTalkSubscriptions,
  loadTelegramConfig,
  loadTelegramStatus,
  previewMergePortalPair,
  sendChatMessage,
  syncObsidianNow,
  syncQQBotRelayNow,
  syncSeaTalkGroupNow,
  syncSeaTalkLaterNow,
  syncTelegramNow,
  testBrain,
  testQQBotConfig,
  testTelegramConfig,
  updateBrainConfigs,
  updateBrainPrompt,
  updateObsidianConfig,
  updateProductSettings,
  updateQQBotConfig,
  updateSeaTalkSubscription,
  updateSeaTalkLaterConfig,
  updateTelegramConfig
} from "../../api";
import type { AgentWorkspaceTab, SuggestionTarget } from "../../app-types";
import { brainFunctions, brainProviderLabels, chatModeLabelKeys, chatSuggestions, suggestionKindCopy } from "../../app-constants";
import type { Translator } from "../../i18n";
import { PetSettingsPanel } from "../pet/pet-settings";
import { CaptureCenter } from "./capture-center";
import { BrainWorkspace } from "./brain-workspace";
import { brainProviderTypes, chatModes } from "../../../shared/types";
import type {
  BrainConfigResponse,
  BrainLlmProviderPublicConfig,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  ChatMessageInput,
  ChatMode,
  Lead,
  MemoryEntry,
  MergePortalPairAcceptResult,
  MergePortalPairPreviewResult,
  ObsidianIntegrationPublicConfig,
  ObsidianIntegrationStatus,
  ProductSettings,
  Project,
  ProactiveSuggestion,
  QQBotIntegrationPublicConfig,
  QQBotIntegrationStatus,
  QQBotPairingCode,
  SeaTalkLaterIntegrationPublicConfig,
  SeaTalkLaterIntegrationStatus,
  SeaTalkSubscription,
  SeaTalkSubscriptionCaptureMode,
  TelegramIntegrationPublicConfig,
  TelegramIntegrationStatus,
  TelegramPairingCode,
  Thread
} from "../../types";
import { chatModeIcon, createLocalId, formatShortDate } from "../../utils/display";
import { selectInitialBrainProvider } from "../../utils/suggestions";

interface ChatPanelMessage extends ChatMessageInput {
  id: string;
  createdAt: string;
  sourceCount?: number;
}

const agentChatHistoryKey = "spa.agent.chat.history.v1";
const agentChatHistoryLimit = 200;
const chatContextMessageLimit = 20;
type IntegrationTabKey = "obsidian" | "telegram" | "seatalk" | "qq-bot" | "codex" | "claude-code" | "merge-portal" | "admin-portal";
type SeaTalkMode = "later" | "groups" | "bots";

interface SeaTalkSubscriptionDraft {
  enabled: boolean;
  name: string;
  workspace_id: string;
  conversation_id: string;
  conversation_name: string;
  bot_id: string;
  bot_name: string;
  secret: string;
  capture_mode: SeaTalkSubscriptionCaptureMode;
  keywords: string;
}

const emptySeaTalkGroupDraft: SeaTalkSubscriptionDraft = {
  enabled: true,
  name: "",
  workspace_id: "",
  conversation_id: "",
  conversation_name: "",
  bot_id: "",
  bot_name: "",
  secret: "",
  capture_mode: "all_messages",
  keywords: ""
};

const emptySeaTalkBotDraft: SeaTalkSubscriptionDraft = {
  ...emptySeaTalkGroupDraft,
  capture_mode: "all_messages"
};

const integrationTabs: {
  key: IntegrationTabKey;
  label: string;
  eyebrow: string;
  icon: typeof MessageSquare;
}[] = [
  { key: "obsidian", label: "Obsidian", eyebrow: "Local Vault", icon: FileText },
  { key: "telegram", label: "Telegram", eyebrow: "Mobile IM", icon: Send },
  { key: "seatalk", label: "SeaTalk", eyebrow: "Office IM", icon: MessageSquare },
  { key: "qq-bot", label: "QQ Bot", eyebrow: "Mobile IM", icon: MessageSquare },
  { key: "codex", label: "Codex", eyebrow: "Code Agent", icon: Bot },
  { key: "claude-code", label: "Claude Code", eyebrow: "Code Agent", icon: Code2 },
  { key: "merge-portal", label: "Merge Portal", eyebrow: "Team Portal", icon: GitBranch },
  { key: "admin-portal", label: "Admin Portal", eyebrow: "Ops Portal", icon: ShieldCheck }
];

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
  mergePortalRouteHandoff,
  projects,
  suggestions,
  threads,
  onOpenTarget,
  onRefresh,
  onSelectTab,
  t
}: {
  activeTab: AgentWorkspaceTab;
  entries: MemoryEntry[];
  leads: Lead[];
  mergePortalRouteHandoff?: { id: string; routeKey: string; source: "inbox-paste" };
  projects: Project[];
  suggestions: ProactiveSuggestion[];
  threads: Thread[];
  onOpenTarget: (target: SuggestionTarget) => void;
  onRefresh?: () => Promise<void> | void;
  onSelectTab: (tab: AgentWorkspaceTab) => void;
  t: Translator;
}) {
  return (
    <section className="agent-workspace">
      <div className="agent-tab-body">
        {activeTab === "chat" ? (
          <ChatPanel t={t} />
        ) : activeTab === "brain" ? (
          <BrainWorkspace t={t} />
        ) : activeTab === "rules" ? (
          <AgentPlaceholderPanel
            icon={ClipboardList}
            eyebrow={t("agent.rules.title")}
            title={t("agent.rules.panelTitle")}
            description={t("agent.rules.panelDescription")}
          />
        ) : activeTab === "integrations" ? (
          <IntegrationsPanel mergePortalRouteHandoff={mergePortalRouteHandoff} projects={projects} onRefresh={onRefresh} />
        ) : activeTab === "capture" ? (
          <CaptureCenter />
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
            <small>Default is off. When enabled, new Inbox Leads are immediately distributed into follow-up, badcase, goodcase, idea, or insight artifacts.</small>
          </span>
        </label>
      </section>

      <PetSettingsPanel
        settings={productSettings}
        saving={saving}
        onPatch={(patch) => void patchProductSettings(patch)}
        onShowPet={() => void window.poa?.showPet?.()}
        onHidePet={() => void window.poa?.hidePet?.()}
      />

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

function IntegrationsPanel({
  mergePortalRouteHandoff,
  projects,
  onRefresh
}: {
  mergePortalRouteHandoff?: { id: string; routeKey: string; source: "inbox-paste" };
  projects: Project[];
  onRefresh?: () => Promise<void> | void;
}) {
  type IntegrationAction =
    | "merge-preview"
    | "merge-save"
    | "obsidian-save"
    | "obsidian-sync"
    | "telegram-save"
    | "telegram-test"
    | "telegram-pair"
    | "telegram-sync"
    | "qq-save"
    | "qq-test"
    | "qq-pair"
    | "qq-relay-sync"
    | "seatalk-save"
    | "seatalk-group-sync"
    | "seatalk-sync"
    | "seatalk-subscription-save"
    | "seatalk-subscription-update"
    | "seatalk-subscription-delete";
  const [activeIntegration, setActiveIntegration] = useState<IntegrationTabKey>("obsidian");
  const [seatalkMode, setSeaTalkMode] = useState<SeaTalkMode>("later");
  const [obsidianConfig, setObsidianConfig] = useState<ObsidianIntegrationPublicConfig | undefined>();
  const [obsidianStatus, setObsidianStatus] = useState<ObsidianIntegrationStatus | undefined>();
  const [telegramConfig, setTelegramConfig] = useState<TelegramIntegrationPublicConfig | undefined>();
  const [telegramStatus, setTelegramStatus] = useState<TelegramIntegrationStatus | undefined>();
  const [qqBotConfig, setQQBotConfig] = useState<QQBotIntegrationPublicConfig | undefined>();
  const [qqBotStatus, setQQBotStatus] = useState<QQBotIntegrationStatus | undefined>();
  const [seatalkLaterConfig, setSeaTalkLaterConfig] = useState<SeaTalkLaterIntegrationPublicConfig | undefined>();
  const [seatalkLaterStatus, setSeaTalkLaterStatus] = useState<SeaTalkLaterIntegrationStatus | undefined>();
  const [seatalkSubscriptions, setSeaTalkSubscriptions] = useState<SeaTalkSubscription[]>([]);
  const [seatalkGroupDraft, setSeaTalkGroupDraft] = useState<SeaTalkSubscriptionDraft>(emptySeaTalkGroupDraft);
  const [seatalkBotDraft, setSeaTalkBotDraft] = useState<SeaTalkSubscriptionDraft>(emptySeaTalkBotDraft);
  const [telegramTokenInput, setTelegramTokenInput] = useState("");
  const [telegramTokenEditing, setTelegramTokenEditing] = useState(false);
  const [pairingCode, setPairingCode] = useState<TelegramPairingCode | undefined>();
  const [qqAppSecretInput, setQQAppSecretInput] = useState("");
  const [qqAppSecretEditing, setQQAppSecretEditing] = useState(false);
  const [qqEventSecretInput, setQQEventSecretInput] = useState("");
  const [qqEventSecretEditing, setQQEventSecretEditing] = useState(false);
  const [qqRelayPullSecretInput, setQQRelayPullSecretInput] = useState("");
  const [qqRelayPullSecretEditing, setQQRelayPullSecretEditing] = useState(false);
  const [qqPairingCode, setQQPairingCode] = useState<QQBotPairingCode | undefined>();
  const [mergePortalRouteKey, setMergePortalRouteKey] = useState("");
  const [mergePortalPreview, setMergePortalPreview] = useState<MergePortalPairPreviewResult | undefined>();
  const [mergePortalPair, setMergePortalPair] = useState<MergePortalPairAcceptResult | undefined>();
  const [pendingActions, setPendingActions] = useState<IntegrationAction[]>([]);
  const [message, setMessage] = useState<string | undefined>();
  const lastMergePortalHandoffId = useRef<string | undefined>(undefined);
  const isPending = (action: IntegrationAction) => pendingActions.includes(action);
  const beginAction = (action: IntegrationAction) => setPendingActions((current) => (current.includes(action) ? current : [...current, action]));
  const endAction = (action: IntegrationAction) => setPendingActions((current) => current.filter((item) => item !== action));

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [
          nextObsidianConfig,
          nextObsidianStatus,
          nextConfig,
          nextStatus,
          nextQQBotConfig,
          nextQQBotStatus,
          nextSeaTalkLaterConfig,
          nextSeaTalkLaterStatus,
          nextSeaTalkSubscriptions
        ] = await Promise.all([
          loadObsidianConfig(),
          loadObsidianStatus(),
          loadTelegramConfig(),
          loadTelegramStatus(),
          loadQQBotConfig(),
          loadQQBotStatus(),
          loadSeaTalkLaterConfig(),
          loadSeaTalkLaterStatus(),
          loadSeaTalkSubscriptions()
        ]);
        if (!mounted) return;
        setObsidianConfig(nextObsidianConfig);
        setObsidianStatus(nextObsidianStatus);
        setTelegramConfig(nextConfig);
        setTelegramStatus(nextStatus);
        setQQBotConfig(nextQQBotConfig);
        setQQBotStatus(nextQQBotStatus);
        setSeaTalkLaterConfig(nextSeaTalkLaterConfig);
        setSeaTalkLaterStatus(nextSeaTalkLaterStatus);
        setSeaTalkSubscriptions(nextSeaTalkSubscriptions);
        setTelegramTokenInput("");
        setTelegramTokenEditing(false);
        setQQAppSecretInput("");
        setQQAppSecretEditing(false);
        setQQEventSecretInput("");
        setQQEventSecretEditing(false);
        setQQRelayPullSecretInput("");
        setQQRelayPullSecretEditing(false);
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

  useEffect(() => {
    if (!mergePortalRouteHandoff || lastMergePortalHandoffId.current === mergePortalRouteHandoff.id) return;
    lastMergePortalHandoffId.current = mergePortalRouteHandoff.id;
    setActiveIntegration("merge-portal");
    setMergePortalRouteKey(mergePortalRouteHandoff.routeKey);
    setMergePortalPreview(undefined);
    setMergePortalPair(undefined);
    setMessage("Route key pasted from Inbox. Check the Portal metadata, then Save to accept the pair.");
    void fetchMergePortalPairPreview(mergePortalRouteHandoff.routeKey, "inbox-paste");
  }, [mergePortalRouteHandoff]);

  function patchTelegramConfig(patch: Partial<TelegramIntegrationPublicConfig>) {
    setTelegramConfig((current) => (current ? { ...current, ...patch } : current));
  }

  function patchQQBotConfig(patch: Partial<QQBotIntegrationPublicConfig>) {
    setQQBotConfig((current) => (current ? { ...current, ...patch } : current));
  }

  function patchObsidianConfig(patch: Partial<ObsidianIntegrationPublicConfig>) {
    setObsidianConfig((current) => (current ? { ...current, ...patch } : current));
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

  function changeMaskedSecretInput(value: string, maskedValue: string, setEditing: (editing: boolean) => void, setInput: (value: string) => void) {
    setEditing(true);
    if (maskedValue && value.startsWith(maskedValue)) {
      setInput(value.slice(maskedValue.length));
      return;
    }
    if (maskedValue && maskedValue.startsWith(value)) {
      setInput("");
      return;
    }
    setInput(value);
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
      const status = await loadTelegramStatus();
      setTelegramConfig(updated);
      setTelegramStatus(status);
      setTelegramTokenInput("");
      setTelegramTokenEditing(false);
      setMessage(updated.enabled ? "Telegram integration saved and polling." : "Telegram integration saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Telegram save failed.");
    } finally {
      endAction("telegram-save");
    }
  }

  async function saveQQBot() {
    if (!qqBotConfig) return;
    beginAction("qq-save");
    setMessage(undefined);
    try {
      const updated = await updateQQBotConfig({
        enabled: qqBotConfig.enabled,
        mode: qqBotConfig.mode,
        app_id: qqBotConfig.app_id,
        relay_base_url: qqBotConfig.relay_base_url,
        relay_route_key: qqBotConfig.relay_route_key,
        relay_poll_interval_ms: qqBotConfig.relay_poll_interval_ms,
        sandbox: qqBotConfig.sandbox,
        auto_ack: qqBotConfig.auto_ack,
        require_pairing: qqBotConfig.require_pairing,
        ...(qqAppSecretEditing && qqAppSecretInput.trim() ? { app_secret: qqAppSecretInput } : {}),
        ...(qqEventSecretEditing && qqEventSecretInput.trim() ? { event_secret: qqEventSecretInput } : {}),
        ...(qqRelayPullSecretEditing && qqRelayPullSecretInput.trim() ? { relay_pull_secret: qqRelayPullSecretInput } : {})
      });
      const status = await loadQQBotStatus();
      setQQBotConfig(updated);
      setQQBotStatus(status);
      setQQAppSecretInput("");
      setQQAppSecretEditing(false);
      setQQEventSecretInput("");
      setQQEventSecretEditing(false);
      setQQRelayPullSecretInput("");
      setQQRelayPullSecretEditing(false);
      setMessage(updated.enabled ? "QQ Bot integration saved." : "QQ Bot integration saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "QQ Bot save failed.");
    } finally {
      endAction("qq-save");
    }
  }

  async function saveObsidian() {
    if (!obsidianConfig) return;
    beginAction("obsidian-save");
    setMessage(undefined);
    try {
      const updated = await updateObsidianConfig({
        enabled: obsidianConfig.enabled,
        vault_path: obsidianConfig.vault_path,
        poll_interval_ms: obsidianConfig.poll_interval_ms,
        import_existing: obsidianConfig.import_existing
      });
      const status = await loadObsidianStatus();
      setObsidianConfig(updated);
      setObsidianStatus(status);
      setMessage(updated.enabled ? "Obsidian integration saved and scanning." : "Obsidian integration saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Obsidian save failed.");
    } finally {
      endAction("obsidian-save");
    }
  }

  async function syncObsidian() {
    beginAction("obsidian-sync");
    setMessage(undefined);
    try {
      const result = await syncObsidianNow(obsidianConfig?.import_existing);
      const [nextConfig, nextStatus] = await Promise.all([loadObsidianConfig(), loadObsidianStatus()]);
      setObsidianConfig(nextConfig);
      setObsidianStatus(nextStatus);
      await onRefresh?.();
      setMessage(
        result.ok
          ? `Obsidian sync complete: ${result.files_seen} notes scanned, ${result.leads_created} Leads created, ${result.skipped} skipped${result.warning ? ` (${result.warning})` : ""}.`
          : `Obsidian sync failed: ${result.error ?? "unknown"}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Obsidian sync failed.");
    } finally {
      endAction("obsidian-sync");
    }
  }

  async function testTelegram() {
    beginAction("telegram-test");
    setMessage(undefined);
    try {
      const result = await testTelegramConfig(telegramTokenEditing && telegramTokenInput.trim() ? telegramTokenInput : undefined);
      const [nextConfig, nextStatus] = await Promise.all([loadTelegramConfig(), loadTelegramStatus()]);
      setTelegramConfig(nextConfig);
      setTelegramStatus(nextStatus);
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

  async function testQQBot() {
    beginAction("qq-test");
    setMessage(undefined);
    try {
      const result = await testQQBotConfig(
        qqBotConfig?.app_id,
        qqAppSecretEditing && qqAppSecretInput.trim() ? qqAppSecretInput : undefined
      );
      const [nextConfig, nextStatus] = await Promise.all([loadQQBotConfig(), loadQQBotStatus()]);
      setQQBotConfig(nextConfig);
      setQQBotStatus(nextStatus);
      setMessage(
        result.ok
          ? `QQ Bot credentials work${result.token_expires_at ? ` until ${formatShortDate(result.token_expires_at)}` : ""}.`
          : `QQ Bot is not ready: ${result.error ?? "unknown"}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "QQ Bot test failed.");
    } finally {
      endAction("qq-test");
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

  async function createQQPairing() {
    beginAction("qq-pair");
    setMessage(undefined);
    try {
      const code = await createQQBotPairingCode();
      setQQPairingCode(code);
      await navigator.clipboard?.writeText(code.code);
      setMessage("QQ Bot pairing code generated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "QQ Bot pairing code failed.");
    } finally {
      endAction("qq-pair");
    }
  }

  async function syncQQRelay() {
    beginAction("qq-relay-sync");
    setMessage(undefined);
    try {
      const result = await syncQQBotRelayNow();
      const [nextConfig, nextStatus] = await Promise.all([loadQQBotConfig(), loadQQBotStatus()]);
      setQQBotConfig(nextConfig);
      setQQBotStatus(nextStatus);
      await onRefresh?.();
      setMessage(
        result.ok
          ? `QQ Relay sync complete: ${result.events_seen} events, ${result.leads_created} Leads, ${result.acked} acked.`
          : `QQ Relay sync failed: ${result.error ?? "unknown"}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "QQ Relay sync failed.");
    } finally {
      endAction("qq-relay-sync");
    }
  }

  async function syncTelegram() {
    beginAction("telegram-sync");
    setMessage(undefined);
    try {
      const result = await syncTelegramNow();
      const [nextConfig, nextStatus] = await Promise.all([loadTelegramConfig(), loadTelegramStatus()]);
      setTelegramConfig(nextConfig);
      setTelegramStatus(nextStatus);
      const webhookRecoveryPrefix = result.webhook_cleared ? "Telegram webhook cleared. " : "";
      setMessage(
        result.ok
          ? `${webhookRecoveryPrefix}Telegram sync complete: ${result.updates_seen} updates, ${result.leads_created} Leads.`
          : result.error === "telegram_webhook_conflict"
            ? "Telegram sync blocked: this bot still has a webhook. Use another bot token or try Sync again after Telegram accepts webhook removal."
            : result.error === "telegram_conflict"
              ? "Telegram sync blocked: another getUpdates poller is using this bot. Close duplicate SPA instances or wait a few seconds and try again."
            : result.error === "telegram_local_lock_busy"
              ? "Telegram sync blocked: another local SPA core is already polling this bot. Close duplicate SPA windows/dev servers, or run dev:clean and reopen Wails."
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
      const status = await loadSeaTalkLaterStatus();
      setSeaTalkLaterConfig(updated);
      setSeaTalkLaterStatus(status);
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
      const [nextConfig, nextStatus] = await Promise.all([loadSeaTalkLaterConfig(), loadSeaTalkLaterStatus()]);
      setSeaTalkLaterConfig(nextConfig);
      setSeaTalkLaterStatus(nextStatus);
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

  async function refreshSeaTalkSubscriptions() {
    setSeaTalkSubscriptions(await loadSeaTalkSubscriptions());
  }

  async function createSeaTalkGroup() {
    const conversationId = seatalkGroupDraft.conversation_id.trim();
    if (!conversationId) {
      setMessage("SeaTalk group conversation id is required.");
      return;
    }
    beginAction("seatalk-subscription-save");
    setMessage(undefined);
    try {
      await createSeaTalkSubscription({
        kind: "group",
        enabled: seatalkGroupDraft.enabled,
        name: seatalkGroupDraft.name,
        workspace_id: seatalkGroupDraft.workspace_id,
        conversation_id: conversationId,
        conversation_name: seatalkGroupDraft.conversation_name,
        capture_mode: seatalkGroupDraft.capture_mode,
        route_mode: "capture",
        keywords: parseCommaList(seatalkGroupDraft.keywords)
      });
      await refreshSeaTalkSubscriptions();
      setSeaTalkGroupDraft(emptySeaTalkGroupDraft);
      setMessage("SeaTalk group subscription saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "SeaTalk group subscription failed.");
    } finally {
      endAction("seatalk-subscription-save");
    }
  }

  async function createSeaTalkBot() {
    const botId = seatalkBotDraft.bot_id.trim();
    const conversationId = seatalkBotDraft.conversation_id.trim();
    if (!botId && !conversationId) {
      setMessage("SeaTalk bot id or conversation id is required.");
      return;
    }
    beginAction("seatalk-subscription-save");
    setMessage(undefined);
    try {
      await createSeaTalkSubscription({
        kind: "bot",
        enabled: seatalkBotDraft.enabled,
        name: seatalkBotDraft.name,
        workspace_id: seatalkBotDraft.workspace_id,
        conversation_id: conversationId,
        bot_id: botId,
        bot_name: seatalkBotDraft.bot_name,
        secret: seatalkBotDraft.secret,
        capture_mode: seatalkBotDraft.capture_mode,
        route_mode: "capture",
        keywords: parseCommaList(seatalkBotDraft.keywords)
      });
      await refreshSeaTalkSubscriptions();
      setSeaTalkBotDraft(emptySeaTalkBotDraft);
      setMessage("SeaTalk bot subscription saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "SeaTalk bot subscription failed.");
    } finally {
      endAction("seatalk-subscription-save");
    }
  }

  async function toggleSeaTalkSubscription(subscription: SeaTalkSubscription) {
    beginAction("seatalk-subscription-update");
    setMessage(undefined);
    try {
      await updateSeaTalkSubscription(subscription.id, { enabled: !subscription.enabled });
      await refreshSeaTalkSubscriptions();
      setMessage(!subscription.enabled ? "SeaTalk subscription enabled." : "SeaTalk subscription disabled.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "SeaTalk subscription update failed.");
    } finally {
      endAction("seatalk-subscription-update");
    }
  }

  async function removeSeaTalkSubscription(id: string) {
    beginAction("seatalk-subscription-delete");
    setMessage(undefined);
    try {
      await deleteSeaTalkSubscription(id);
      await refreshSeaTalkSubscriptions();
      setMessage("SeaTalk subscription removed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "SeaTalk subscription delete failed.");
    } finally {
      endAction("seatalk-subscription-delete");
    }
  }

  async function syncSeaTalkGroup(subscriptionId: string) {
    beginAction("seatalk-group-sync");
    setMessage(undefined);
    try {
      const result = await syncSeaTalkGroupNow(subscriptionId);
      setMessage(
        result.ok
          ? `SeaTalk group sync complete: ${result.digest_items_created} digest items`
          : `SeaTalk group sync skipped: ${result.warning ?? result.error ?? "not configured"}`
      );
      await refreshSeaTalkSubscriptions();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "SeaTalk group sync failed.");
    } finally {
      endAction("seatalk-group-sync");
    }
  }

  function parseCommaList(value: string): string[] {
    return value
      .split(/[,，\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  async function fetchMergePortalPairPreview(routeKeyOverride?: string, source?: "inbox-paste") {
    const routeKey = (routeKeyOverride ?? mergePortalRouteKey).trim();
    if (!routeKey) return;
    beginAction("merge-preview");
    setMessage(undefined);
    try {
      const preview = await previewMergePortalPair(routeKey);
      setMergePortalPreview(preview);
      setMergePortalPair(undefined);
      setMessage(
        source === "inbox-paste"
          ? `Route key pasted from Inbox and resolved for ${preview.topic_meta.topic_name}.`
          : `Merge Portal route resolved for ${preview.topic_meta.topic_name}.`
      );
    } catch (error) {
      setMergePortalPreview(undefined);
      setMergePortalPair(undefined);
      setMessage(error instanceof Error ? error.message : "Merge Portal route lookup failed.");
    } finally {
      endAction("merge-preview");
    }
  }

  async function saveMergePortalPair() {
    const routeKey = (mergePortalPreview?.route_key ?? mergePortalRouteKey).trim();
    if (!routeKey) return;
    beginAction("merge-save");
    setMessage(undefined);
    try {
      const result = await acceptMergePortalPair(routeKey);
      setMergePortalPair(result);
      setMergePortalPreview({
        route_key: result.route_key,
        topic_meta: result.topic_meta,
        existing_project: result.project,
        existing_topic_key: result.topic_key,
        local_topic_action: "reuse_topic",
        local_route_action: "reuse_route_key"
      });
      await onRefresh?.();
      setMessage(
        result.created_project
          ? `Merge Portal paired. Topic "${result.project.name}" was added locally.`
          : `Merge Portal paired with existing Topic "${result.project.name}".`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Merge Portal pair save failed.");
    } finally {
      endAction("merge-save");
    }
  }

  function integrationStatusLabel(key: IntegrationTabKey): string {
    if (key === "obsidian") {
      if (obsidianStatus?.running) return "Scanning";
      if (obsidianStatus?.detected) return "Ready";
      return "Setup";
    }
    if (key === "telegram") {
      if (telegramStatus?.running) return "Polling";
      if (telegramConfig?.configured) return "Ready";
      return "Setup";
    }
    if (key === "qq-bot") {
      if (qqBotStatus?.running) return "Ready";
      if (qqBotConfig?.configured) return "Setup";
      return "Setup";
    }
    if (key === "seatalk") {
      if (seatalkLaterStatus?.running) return "Polling";
      if (seatalkSubscriptions.some((subscription) => subscription.enabled)) return "Ready";
      if (seatalkLaterStatus?.detected) return "Ready";
      return "Setup";
    }
    if (key === "merge-portal") {
      if (mergePortalPair) return "Paired";
      if (mergePortalPreview) return "Ready";
      return "Setup";
    }
    return "Planned";
  }

  const seatalkGroupSubscriptions = seatalkSubscriptions.filter((subscription) => subscription.kind === "group");
  const seatalkBotSubscriptions = seatalkSubscriptions.filter((subscription) => subscription.kind === "bot");
  const activeSeaTalkGroupCount = seatalkGroupSubscriptions.filter((subscription) => subscription.enabled).length;
  const activeSeaTalkBotCount = seatalkBotSubscriptions.filter((subscription) => subscription.enabled).length;
  const seatalkLaterState = seatalkLaterStatus?.running ? "Polling" : seatalkLaterStatus?.detected ? "Ready" : "Setup";

  return (
    <div className="brain-panel integrations-panel">
      <div className="integration-layout">
        <aside className="integration-nav" aria-label="Integration settings">
          <div className="integration-nav-head">
            <span className="type-pill type-note">Integration</span>
            <h2>Settings</h2>
          </div>
          <div className="integration-nav-list">
            {integrationTabs.map((item) => {
              const Icon = item.icon;
              const active = activeIntegration === item.key;
              return (
                <button
                  aria-current={active ? "page" : undefined}
                  className={active ? "integration-nav-item active" : "integration-nav-item"}
                  key={item.key}
                  type="button"
                  onClick={() => setActiveIntegration(item.key)}
                >
                  <Icon size={18} />
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.eyebrow}</small>
                  </span>
                  <em>{integrationStatusLabel(item.key)}</em>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="integration-detail">
          {message ? <div className="info-banner">{message}</div> : null}

          {activeIntegration === "obsidian" ? (
            <section className="brain-section integration-section">
              <div className="brain-section-head">
                <div>
                  <span className="type-pill type-evidence">Local Vault</span>
                  <h2>Obsidian</h2>
                </div>
                <div className="detail-actions">
                  <button
                    className="mini-button"
                    disabled={isPending("obsidian-sync") || !obsidianConfig}
                    type="button"
                    onClick={() => void syncObsidian()}
                  >
                    {isPending("obsidian-sync") ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
                    <span>Sync</span>
                  </button>
                  <button
                    className="primary-button"
                    disabled={isPending("obsidian-save") || !obsidianConfig}
                    type="button"
                    onClick={() => void saveObsidian()}
                  >
                    {isPending("obsidian-save") ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                    <span>Save Obsidian</span>
                  </button>
                </div>
              </div>

              {obsidianConfig ? (
                <>
                  <p className="section-subtitle">
                    Reads markdown notes from a local Obsidian Vault and imports changed notes into Inbox as Leads. SPA preserves the note path and source
                    reference, but does not write back to the Vault in V0.
                  </p>
                  <div className="field-grid telegram-config-grid">
                    <label>
                      <span>Vault Path</span>
                      <input
                        value={obsidianConfig.vault_path}
                        onChange={(event) => patchObsidianConfig({ vault_path: event.target.value })}
                        placeholder="~/Documents/My Obsidian Vault"
                      />
                    </label>
                    <label>
                      <span>Poll Interval</span>
                      <input
                        type="number"
                        min={60_000}
                        step={60_000}
                        value={obsidianConfig.poll_interval_ms}
                        onChange={(event) => patchObsidianConfig({ poll_interval_ms: Number(event.target.value) })}
                      />
                    </label>
                    <div className="telegram-toggle-row">
                      <label className="checkbox-field">
                        <input
                          type="checkbox"
                          checked={obsidianConfig.enabled}
                          onChange={(event) => patchObsidianConfig({ enabled: event.target.checked })}
                        />
                        <span>Enabled</span>
                      </label>
                      <label className="checkbox-field">
                        <input
                          type="checkbox"
                          checked={obsidianConfig.import_existing}
                          onChange={(event) => patchObsidianConfig({ import_existing: event.target.checked })}
                        />
                        <span>Import Existing Notes</span>
                      </label>
                    </div>
                  </div>

                  <div className="telegram-status-grid">
                    <span>{obsidianStatus?.running ? "Scanning" : "Stopped"}</span>
                    <span>{obsidianStatus?.detected ? "Vault found" : "Vault missing"}</span>
                    <span>{obsidianStatus?.last_files_seen ?? 0} notes last scan</span>
                    <span>{obsidianStatus?.last_created_count ?? 0} Leads last scan</span>
                    <span>{obsidianStatus?.last_skipped_count ?? 0} skipped</span>
                    <span>{obsidianStatus?.last_duration_ms !== undefined ? `${obsidianStatus.last_duration_ms}ms last sync` : "No duration yet"}</span>
                    <span>{obsidianStatus?.last_sync_at ? `Last sync ${formatShortDate(obsidianStatus.last_sync_at)}` : "No sync yet"}</span>
                    {obsidianStatus?.stale ? <span className="status-warning">Stale sync</span> : null}
                    {obsidianStatus?.last_warning ? <span className="status-warning">{obsidianStatus.last_warning}</span> : null}
                    {obsidianStatus?.last_error ? <span className="status-warning">{obsidianStatus.last_error}</span> : null}
                  </div>

                  <div className="telegram-setup-guide">
                    <div>
                      <strong>Choose Vault</strong>
                      <span>Paste the absolute path to an Obsidian Vault folder. SPA scans markdown files only and skips hidden folders.</span>
                    </div>
                    <div>
                      <strong>First Sync</strong>
                      <span>
                        Keep <code>Import Existing Notes</code> off to seed the current Vault without importing old notes. Turn it on when you want a one-time
                        backfill.
                      </span>
                    </div>
                    <div>
                      <strong>Inbox Lead</strong>
                      <span>Each imported note lands as a Lead with the Obsidian path, content hash, and local file reference for traceability.</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="empty-inline">Loading Obsidian integration</div>
              )}
            </section>
          ) : null}

          {activeIntegration === "telegram" ? (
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
                      <span>Scheduled Sync Interval</span>
                      <input
                        type="number"
                        min="60000"
                        step="60000"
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
                        Send <code>{pairingCode ? `/start ${pairingCode.code}` : "/start <pairing_code>"}</code> to the bot in Telegram. Only paired private
                        chats can write into SPA.
                      </span>
                    </div>
                    <div>
                      <strong>Capture to Inbox</strong>
                      <span>
                        Send text directly, or use <code>/idea</code>, <code>/badcase</code>, <code>/goodcase</code>, <code>/followup</code>, or{" "}
                        <code>/insight</code> before the text to give AI Compile a target.
                      </span>
                    </div>
                    {telegramStatus?.webhook_url ? (
                      <div className="setup-warning">
                        <strong>Webhook conflict</strong>
                        <span>
                          This bot already has a webhook. Manual Sync will clear it without dropping pending updates, then SPA can use long polling. Use another
                          bot token if that webhook belongs to another service.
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
          ) : null}

          {activeIntegration === "qq-bot" ? (
            <section className="brain-section integration-section">
              <div className="brain-section-head">
                <div>
                  <span className="type-pill type-note">Connector</span>
                  <h2>QQ Bot</h2>
                </div>
                <div className="detail-actions">
                  {qqBotConfig?.mode === "developer_bot" ? (
                    <button className="mini-button" disabled={isPending("qq-test")} type="button" onClick={() => void testQQBot()}>
                    {isPending("qq-test") ? <Loader2 size={16} className="spin" /> : <KeyRound size={16} />}
                    <span>Test</span>
                    </button>
                  ) : null}
                  {qqBotConfig?.mode === "developer_bot" ? (
                    <button className="mini-button" disabled={isPending("qq-pair")} type="button" onClick={() => void createQQPairing()}>
                    {isPending("qq-pair") ? <Loader2 size={16} className="spin" /> : <Copy size={16} />}
                    <span>Pair Code</span>
                    </button>
                  ) : null}
                  <button className="mini-button" disabled={isPending("qq-relay-sync") || !qqBotConfig} type="button" onClick={() => void syncQQRelay()}>
                    {isPending("qq-relay-sync") ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
                    <span>Sync</span>
                  </button>
                  <button className="primary-button" disabled={isPending("qq-save") || !qqBotConfig} type="button" onClick={() => void saveQQBot()}>
                    {isPending("qq-save") ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                    <span>Save QQ</span>
                  </button>
                </div>
              </div>

              {qqBotConfig ? (
                <>
                  <p className="section-subtitle">
                    Team Relay mode lets one organization-owned QQ Bot serve many member SPAs. This local SPA polls the relay with a route key, so QQ never needs
                    to call a private laptop endpoint.
                  </p>
                  <div className="field-grid telegram-config-grid">
                    <label>
                      <span>Mode</span>
                      <select
                        value={qqBotConfig.mode}
                        onChange={(event) => patchQQBotConfig({ mode: event.target.value === "developer_bot" ? "developer_bot" : "team_relay" })}
                      >
                        <option value="team_relay">Team Relay</option>
                        <option value="developer_bot">Developer Bot</option>
                      </select>
                    </label>
                    {qqBotConfig.mode === "team_relay" ? (
                      <>
                        <label>
                          <span>Relay URL</span>
                          <input
                            value={qqBotConfig.relay_base_url}
                            onChange={(event) => patchQQBotConfig({ relay_base_url: event.target.value })}
                            placeholder="https://admin.example.com"
                          />
                        </label>
                        <label>
                          <span>Route Key</span>
                          <input
                            value={qqBotConfig.relay_route_key}
                            onChange={(event) => patchQQBotConfig({ relay_route_key: event.target.value })}
                            placeholder="qq-t-growth-mina"
                          />
                        </label>
                        <label>
                          <span>Pull Secret</span>
                          <input
                            className={qqBotConfig.relay_pull_secret && !qqRelayPullSecretEditing ? "api-key-masked" : undefined}
                            type={qqRelayPullSecretEditing ? "password" : "text"}
                            value={qqRelayPullSecretEditing ? qqRelayPullSecretInput : qqBotConfig.relay_pull_secret}
                            onFocus={(event) => {
                              if (!qqRelayPullSecretEditing && qqBotConfig.relay_pull_secret) event.currentTarget.select();
                            }}
                            onBlur={() => {
                              if (qqRelayPullSecretEditing && !qqRelayPullSecretInput.trim()) setQQRelayPullSecretEditing(false);
                            }}
                            onChange={(event) =>
                              changeMaskedSecretInput(
                                event.target.value,
                                qqBotConfig.relay_pull_secret,
                                setQQRelayPullSecretEditing,
                                setQQRelayPullSecretInput
                              )
                            }
                            placeholder="Secret assigned by relay admin"
                          />
                        </label>
                        <label>
                          <span>Relay Poll Interval</span>
                          <input
                            type="number"
                            min="60000"
                            step="60000"
                            value={qqBotConfig.relay_poll_interval_ms}
                            onChange={(event) => patchQQBotConfig({ relay_poll_interval_ms: Number(event.target.value) })}
                          />
                        </label>
                      </>
                    ) : null}
                    {qqBotConfig.mode === "developer_bot" ? (
                      <>
                        <label>
                          <span>App ID</span>
                          <input value={qqBotConfig.app_id} onChange={(event) => patchQQBotConfig({ app_id: event.target.value })} placeholder="QQ Bot AppID" />
                        </label>
                    <label>
                      <span>App Secret</span>
                      <input
                        className={qqBotConfig.configured && !qqAppSecretEditing ? "api-key-masked" : undefined}
                        type={qqAppSecretEditing ? "password" : "text"}
                        value={qqAppSecretEditing ? qqAppSecretInput : qqBotConfig.app_secret}
                        onFocus={(event) => {
                          if (!qqAppSecretEditing && qqBotConfig.app_secret) event.currentTarget.select();
                        }}
                        onBlur={() => {
                          if (qqAppSecretEditing && !qqAppSecretInput.trim()) setQQAppSecretEditing(false);
                        }}
                        onChange={(event) =>
                          changeMaskedSecretInput(event.target.value, qqBotConfig.app_secret, setQQAppSecretEditing, setQQAppSecretInput)
                        }
                        placeholder={qqBotConfig.configured ? "Saved AppSecret" : "Paste QQ Bot AppSecret"}
                      />
                    </label>
                    <label>
                      <span>Event Secret</span>
                      <input
                        className={qqBotConfig.event_secret && !qqEventSecretEditing ? "api-key-masked" : undefined}
                        type={qqEventSecretEditing ? "password" : "text"}
                        value={qqEventSecretEditing ? qqEventSecretInput : qqBotConfig.event_secret}
                        onFocus={(event) => {
                          if (!qqEventSecretEditing && qqBotConfig.event_secret) event.currentTarget.select();
                        }}
                        onBlur={() => {
                          if (qqEventSecretEditing && !qqEventSecretInput.trim()) setQQEventSecretEditing(false);
                        }}
                        onChange={(event) =>
                          changeMaskedSecretInput(event.target.value, qqBotConfig.event_secret, setQQEventSecretEditing, setQQEventSecretInput)
                        }
                        placeholder="Optional relay/shared secret"
                      />
                    </label>
                      </>
                    ) : null}
                    <div className="telegram-toggle-row">
                      <label className="checkbox-field">
                        <input type="checkbox" checked={qqBotConfig.enabled} onChange={(event) => patchQQBotConfig({ enabled: event.target.checked })} />
                        <span>Enabled</span>
                      </label>
                      <label className="checkbox-field">
                        <input type="checkbox" checked={qqBotConfig.sandbox} onChange={(event) => patchQQBotConfig({ sandbox: event.target.checked })} />
                        <span>Sandbox</span>
                      </label>
                      {qqBotConfig.mode === "developer_bot" ? (
                        <label className="checkbox-field">
                        <input
                          type="checkbox"
                          checked={qqBotConfig.require_pairing}
                          onChange={(event) => patchQQBotConfig({ require_pairing: event.target.checked })}
                        />
                        <span>Require Pairing</span>
                        </label>
                      ) : null}
                      <label className="checkbox-field">
                        <input type="checkbox" checked={qqBotConfig.auto_ack} onChange={(event) => patchQQBotConfig({ auto_ack: event.target.checked })} />
                        <span>Auto Ack</span>
                      </label>
                    </div>
                  </div>

                  <div className="telegram-status-grid">
                    <span>{qqBotStatus?.running ? "Enabled" : "Stopped"}</span>
                    <span>{qqBotConfig.mode === "team_relay" ? "Team Relay" : "Developer Bot"}</span>
                    <span>{qqBotConfig.configured || qqAppSecretInput.trim() ? "Configured" : "Missing setup"}</span>
                    <span>{qqBotConfig.sandbox ? "Sandbox mode" : "Production mode"}</span>
                    <span>{qqBotStatus?.paired_conversation_count ?? qqBotConfig.paired_conversations.length} paired conversations</span>
                    <span>{qqBotStatus?.last_event_at ? `Last event ${formatShortDate(qqBotStatus.last_event_at)}` : "No events yet"}</span>
                    <span>{qqBotStatus?.last_relay_sync_at ? `Relay sync ${formatShortDate(qqBotStatus.last_relay_sync_at)}` : "No relay sync yet"}</span>
                    <span>{qqBotStatus?.last_token_expires_at ? `Token checked ${formatShortDate(qqBotStatus.last_token_expires_at)}` : "Token untested"}</span>
                    {qqBotStatus?.last_relay_error ? <span className="status-warning">{qqBotStatus.last_relay_error}</span> : null}
                    {qqBotStatus?.last_error ? <span className="status-warning">{qqBotStatus.last_error}</span> : null}
                  </div>

                  <div className="telegram-setup-guide">
                    <div>
                      <strong>Team setup</strong>
                      <span>Admin registers one QQ Bot, deploys Admin QQ Relay, and gives each member a route key plus pull secret.</span>
                    </div>
                    <div>
                      <strong>Member sync</strong>
                      <span>This SPA polls <code>/api/qq-relay/events/poll</code> from the relay and acks delivered events after Inbox routing succeeds.</span>
                    </div>
                    <div>
                      <strong>Pair QQ conversation</strong>
                      <span>
                        In QQ, send <code>/start {qqBotConfig.relay_route_key || "qq-t-<team>-<member>"}</code> to the team Bot. The relay binds that conversation
                        to this route key.
                      </span>
                    </div>
                  </div>

                  {qqPairingCode && qqBotConfig.mode === "developer_bot" ? (
                    <div className="pairing-code-panel">
                      <span>Pairing Code</span>
                      <strong>{qqPairingCode.code}</strong>
                      <small>Expires {formatShortDate(qqPairingCode.expires_at)}</small>
                    </div>
                  ) : null}

                  <div className="paired-chat-list">
                    {qqBotConfig.paired_conversations.length > 0 ? (
                      qqBotConfig.paired_conversations.map((conversation) => (
                        <div className="paired-chat-row" key={conversation.conversation_id}>
                          <MessageSquare size={16} />
                          <strong>{conversation.display_name || conversation.conversation_id}</strong>
                          <span>{conversation.conversation_type}</span>
                          <span>{conversation.enabled ? "Enabled" : "Disabled"}</span>
                        </div>
                      ))
                    ) : (
                      <div className="empty-inline">No paired QQ conversations</div>
                    )}
                  </div>
                </>
              ) : (
                <div className="empty-inline">Loading QQ Bot integration</div>
              )}
            </section>
          ) : null}

          {activeIntegration === "seatalk" ? (
            <section className="brain-section integration-section">
              <div className="brain-section-head">
                <div>
                  <span className="type-pill type-evidence">Office IM</span>
                  <h2>SeaTalk</h2>
                </div>
                {seatalkMode === "later" ? (
                  <div className="detail-actions">
                    <button
                      className="mini-button"
                      disabled={isPending("seatalk-sync") || !seatalkLaterConfig}
                      type="button"
                      onClick={() => void syncSeaTalkLater()}
                    >
                      {isPending("seatalk-sync") ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
                      <span>Sync</span>
                    </button>
                    <button
                      className="primary-button"
                      disabled={isPending("seatalk-save") || !seatalkLaterConfig}
                      type="button"
                      onClick={() => void saveSeaTalkLater()}
                    >
                      {isPending("seatalk-save") ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                      <span>Save SeaTalk</span>
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="seatalk-intake-grid">
                <SeaTalkIntakeCard
                  active={seatalkMode === "later"}
                  count={seatalkLaterStatus?.last_created_count ?? 0}
                  countLabel="Leads last sync"
                  icon={ClipboardList}
                  state={seatalkLaterState}
                  title="Later"
                  onClick={() => setSeaTalkMode("later")}
                />
                <SeaTalkIntakeCard
                  active={seatalkMode === "groups"}
                  count={seatalkGroupSubscriptions.length}
                  countLabel={`${activeSeaTalkGroupCount} enabled`}
                  icon={MessageSquare}
                  state={activeSeaTalkGroupCount > 0 ? "Ready" : "Setup"}
                  title="Groups"
                  onClick={() => setSeaTalkMode("groups")}
                />
                <SeaTalkIntakeCard
                  active={seatalkMode === "bots"}
                  count={seatalkBotSubscriptions.length}
                  countLabel={`${activeSeaTalkBotCount} enabled`}
                  icon={Bot}
                  state={activeSeaTalkBotCount > 0 ? "Ready" : "Setup"}
                  title="Bots"
                  onClick={() => setSeaTalkMode("bots")}
                />
              </div>

              {seatalkMode === "later" && seatalkLaterConfig ? (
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
              ) : seatalkMode === "later" ? (
                <div className="empty-inline">Loading SeaTalk Later integration</div>
              ) : null}

              {seatalkMode === "groups" ? (
                <>
                  <div className="field-grid telegram-config-grid">
                    <label>
                      <span>Name</span>
                      <input
                        value={seatalkGroupDraft.name}
                        onChange={(event) => setSeaTalkGroupDraft((current) => ({ ...current, name: event.target.value }))}
                        placeholder="Project group"
                      />
                    </label>
                    <label>
                      <span>Workspace ID</span>
                      <input
                        value={seatalkGroupDraft.workspace_id}
                        onChange={(event) => setSeaTalkGroupDraft((current) => ({ ...current, workspace_id: event.target.value }))}
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      <span>Group Conversation ID</span>
                      <input
                        value={seatalkGroupDraft.conversation_id}
                        onChange={(event) => setSeaTalkGroupDraft((current) => ({ ...current, conversation_id: event.target.value }))}
                        placeholder="seatalk group id"
                      />
                    </label>
                    <label>
                      <span>Display Name</span>
                      <input
                        value={seatalkGroupDraft.conversation_name}
                        onChange={(event) => setSeaTalkGroupDraft((current) => ({ ...current, conversation_name: event.target.value }))}
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      <span>Capture Mode</span>
                      <select
                        value={seatalkGroupDraft.capture_mode}
                        onChange={(event) =>
                          setSeaTalkGroupDraft((current) => ({ ...current, capture_mode: event.target.value as SeaTalkSubscriptionCaptureMode }))
                        }
                      >
                        <option value="all_messages">All Messages</option>
                        <option value="mentions">Mentions</option>
                        <option value="pinned">Pinned</option>
                        <option value="keywords">Keywords</option>
                      </select>
                    </label>
                    <label>
                      <span>Keywords</span>
                      <input
                        value={seatalkGroupDraft.keywords}
                        onChange={(event) => setSeaTalkGroupDraft((current) => ({ ...current, keywords: event.target.value }))}
                        placeholder="risk, decision"
                      />
                    </label>
                    <div className="telegram-toggle-row">
                      <label className="checkbox-field">
                        <input
                          type="checkbox"
                          checked={seatalkGroupDraft.enabled}
                          onChange={(event) => setSeaTalkGroupDraft((current) => ({ ...current, enabled: event.target.checked }))}
                        />
                        <span>Enabled</span>
                      </label>
                      <button
                        className="mini-button"
                        disabled={isPending("seatalk-subscription-save")}
                        type="button"
                        onClick={() => void createSeaTalkGroup()}
                      >
                        {isPending("seatalk-subscription-save") ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
                        <span>Add Group</span>
                      </button>
                    </div>
                  </div>
                  <SeaTalkSubscriptionList
                    subscriptions={seatalkGroupSubscriptions}
                    onDelete={removeSeaTalkSubscription}
                    onSync={syncSeaTalkGroup}
                    onToggle={toggleSeaTalkSubscription}
                    pending={
                      isPending("seatalk-subscription-update") ||
                      isPending("seatalk-subscription-delete") ||
                      isPending("seatalk-group-sync")
                    }
                  />
                </>
              ) : null}

              {seatalkMode === "bots" ? (
                <>
                  <div className="field-grid telegram-config-grid">
                    <label>
                      <span>Name</span>
                      <input
                        value={seatalkBotDraft.name}
                        onChange={(event) => setSeaTalkBotDraft((current) => ({ ...current, name: event.target.value }))}
                        placeholder="Team bot"
                      />
                    </label>
                    <label>
                      <span>Workspace ID</span>
                      <input
                        value={seatalkBotDraft.workspace_id}
                        onChange={(event) => setSeaTalkBotDraft((current) => ({ ...current, workspace_id: event.target.value }))}
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      <span>Bot ID</span>
                      <input
                        value={seatalkBotDraft.bot_id}
                        onChange={(event) => setSeaTalkBotDraft((current) => ({ ...current, bot_id: event.target.value }))}
                        placeholder="seatalk bot id"
                      />
                    </label>
                    <label>
                      <span>Conversation ID</span>
                      <input
                        value={seatalkBotDraft.conversation_id}
                        onChange={(event) => setSeaTalkBotDraft((current) => ({ ...current, conversation_id: event.target.value }))}
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      <span>Bot Name</span>
                      <input
                        value={seatalkBotDraft.bot_name}
                        onChange={(event) => setSeaTalkBotDraft((current) => ({ ...current, bot_name: event.target.value }))}
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      <span>Shared Secret</span>
                      <input
                        type="password"
                        value={seatalkBotDraft.secret}
                        onChange={(event) => setSeaTalkBotDraft((current) => ({ ...current, secret: event.target.value }))}
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      <span>Capture Mode</span>
                      <select
                        value={seatalkBotDraft.capture_mode}
                        onChange={(event) =>
                          setSeaTalkBotDraft((current) => ({ ...current, capture_mode: event.target.value as SeaTalkSubscriptionCaptureMode }))
                        }
                      >
                        <option value="all_messages">All Messages</option>
                        <option value="mentions">Mentions</option>
                        <option value="pinned">Pinned</option>
                        <option value="keywords">Keywords</option>
                      </select>
                    </label>
                    <label>
                      <span>Keywords</span>
                      <input
                        value={seatalkBotDraft.keywords}
                        onChange={(event) => setSeaTalkBotDraft((current) => ({ ...current, keywords: event.target.value }))}
                        placeholder="todo, decision"
                      />
                    </label>
                    <div className="telegram-toggle-row">
                      <label className="checkbox-field">
                        <input
                          type="checkbox"
                          checked={seatalkBotDraft.enabled}
                          onChange={(event) => setSeaTalkBotDraft((current) => ({ ...current, enabled: event.target.checked }))}
                        />
                        <span>Enabled</span>
                      </label>
                      <button
                        className="mini-button"
                        disabled={isPending("seatalk-subscription-save")}
                        type="button"
                        onClick={() => void createSeaTalkBot()}
                      >
                        {isPending("seatalk-subscription-save") ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
                        <span>Add Bot</span>
                      </button>
                    </div>
                  </div>
                  <SeaTalkSubscriptionList
                    subscriptions={seatalkBotSubscriptions}
                    onDelete={removeSeaTalkSubscription}
                    onToggle={toggleSeaTalkSubscription}
                    pending={isPending("seatalk-subscription-update") || isPending("seatalk-subscription-delete")}
                  />
                </>
              ) : null}
            </section>
          ) : null}

          {activeIntegration === "codex" ? (
            <IntegrationEntryPlaceholder
              icon={Bot}
              eyebrow="Code Agent"
              title="Codex"
              rows={[
                ["Status", "Planned"],
                ["Capture contract", "spa-session-capture skill"],
                ["Default route", "Inbox Lead"],
                ["Credential scope", "Local app token"]
              ]}
            />
          ) : null}

          {activeIntegration === "claude-code" ? (
            <IntegrationEntryPlaceholder
              icon={Code2}
              eyebrow="Code Agent"
              title="Claude Code"
              rows={[
                ["Status", "Planned"],
                ["Capture contract", "session-capture skill"],
                ["Default route", "Inbox Lead"],
                ["Credential scope", "Local app token"]
              ]}
            />
          ) : null}

          {activeIntegration === "merge-portal" ? (
            <section className="brain-section integration-section merge-portal-pair-section">
              <div className="brain-section-head">
                <div className="integration-placeholder-title">
                  <GitBranch size={20} />
                  <div>
                    <span className="type-pill type-evidence">Team Portal</span>
                    <h2>Merge Portal</h2>
                  </div>
                </div>
                <span className="integration-state-pill">{mergePortalPair ? "Paired" : mergePortalPreview ? "Ready" : "Setup"}</span>
              </div>

              <form
                className="merge-route-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void fetchMergePortalPairPreview();
                }}
              >
                <label>
                  <span>Route Key</span>
                  <input
                    value={mergePortalRouteKey}
                    onChange={(event) => setMergePortalRouteKey(event.target.value)}
                    placeholder="merge-t-growth-checkout-mina"
                  />
                </label>
                <button className="mini-button" disabled={isPending("merge-preview") || !mergePortalRouteKey.trim()} type="submit">
                  {isPending("merge-preview") ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
                  <span>Fetch</span>
                </button>
                <button
                  className="primary-button"
                  disabled={isPending("merge-save") || !mergePortalPreview}
                  type="button"
                  onClick={() => void saveMergePortalPair()}
                >
                  {isPending("merge-save") ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                  <span>Save</span>
                </button>
              </form>

              {mergePortalPreview ? (
                <>
                  <div className="merge-topic-summary">
                    <div>
                      <span>Topic</span>
                      <strong>{mergePortalPreview.topic_meta.topic_name}</strong>
                      <small>{mergePortalPreview.topic_meta.topic_group_key}</small>
                    </div>
                    <div>
                      <span>Contributor</span>
                      <strong>{mergePortalPreview.topic_meta.member_name ?? mergePortalPreview.topic_meta.member_key}</strong>
                      <small>{mergePortalPreview.topic_meta.member_key}</small>
                    </div>
                    <div>
                      <span>Local effect</span>
                      <strong>{mergePortalPreview.local_topic_action === "create_topic" ? "Add Topic" : "Reuse Topic"}</strong>
                      <small>
                        {mergePortalPreview.local_route_action === "reuse_route_key"
                          ? "Route already accepted"
                          : mergePortalPreview.local_route_action === "update_route_key"
                            ? "Save updates route key"
                            : "Save creates route key"}
                      </small>
                    </div>
                  </div>

                  <div className="merge-meta-grid">
                    {[
                      ["Route key", mergePortalPreview.topic_meta.route_key],
                      ["Level", mergePortalPreview.topic_meta.level ?? "Unknown"],
                      ["Parent", mergePortalPreview.topic_meta.parent_key ?? "None"],
                      ["Merge target", mergePortalPreview.topic_meta.merge_target_key ?? mergePortalPreview.topic_meta.parent_key ?? "None"],
                      ["PIC", mergePortalPreview.topic_meta.pic ?? "Unknown"],
                      ["Cadence", mergePortalPreview.topic_meta.cadence ?? "Unknown"],
                      ["Member role", mergePortalPreview.topic_meta.member_role ?? "Member"],
                      ["Member active", mergePortalPreview.topic_meta.member_active === false ? "No" : "Yes"],
                      ["Members", mergePortalPreview.topic_meta.member_count ? String(mergePortalPreview.topic_meta.member_count) : "Unknown"],
                      ["Local Topics", String(projects.length)],
                      ["Meta source", mergePortalPreview.topic_meta.source],
                      ["Local Topic", mergePortalPreview.existing_project?.name ?? "Will be created"]
                    ].map(([label, value]) => (
                      <div className="merge-meta-row" key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>

                  <div className="telegram-setup-guide">
                    <div>
                      <strong>Description</strong>
                      <span>{mergePortalPreview.topic_meta.description ?? "No topic description returned by Merge Portal."}</span>
                    </div>
                    <div>
                      <strong>Save behavior</strong>
                      <span>
                        Save accepts this pair, stores <code>{mergePortalPreview.topic_meta.route_key}</code> as the push route, and creates the Topic locally if it
                        is not already in SPA.
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="empty-inline">Enter or paste a Merge Portal route key to fetch topic metadata before saving.</div>
              )}
            </section>
          ) : null}

          {activeIntegration === "admin-portal" ? (
            <IntegrationEntryPlaceholder
              icon={ShieldCheck}
              eyebrow="Ops Portal"
              title="Admin Portal"
              rows={[
                ["Status", "Planned"],
                ["Device registry", "Not configured"],
                ["Cloud defaults", "Manual pull only"],
                ["Debug bundle", "Requires explicit action"]
              ]}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SeaTalkSubscriptionList({
  subscriptions,
  pending,
  onToggle,
  onSync,
  onDelete
}: {
  subscriptions: SeaTalkSubscription[];
  pending: boolean;
  onToggle: (subscription: SeaTalkSubscription) => void | Promise<void>;
  onSync?: (id: string) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
}) {
  if (subscriptions.length === 0) {
    return <div className="empty-inline">No SeaTalk subscriptions</div>;
  }

  return (
    <div className="paired-chat-list">
      {subscriptions.map((subscription) => (
        <div className="paired-chat-row seatalk-subscription-row" key={subscription.id}>
          <MessageSquare size={16} />
          <strong>{subscription.name || subscription.conversation_name || subscription.bot_name || subscription.id}</strong>
          <span>{subscription.capture_mode.replace("_", " ")}</span>
          <span>{subscription.last_event_at ? formatShortDate(subscription.last_event_at) : "No events"}</span>
          {subscription.kind === "group" && onSync ? (
            <button className="mini-button" disabled={pending} type="button" onClick={() => void onSync(subscription.id)}>
              <RefreshCw size={16} />
              <span>Sync now</span>
            </button>
          ) : null}
          <button className="mini-button" disabled={pending} type="button" onClick={() => void onToggle(subscription)}>
            <span>{subscription.enabled ? "Disable" : "Enable"}</span>
          </button>
          <button className="mini-button icon-only-button" disabled={pending} type="button" onClick={() => void onDelete(subscription.id)} title="Delete">
            <Trash2 size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

function SeaTalkIntakeCard({
  active,
  count,
  countLabel,
  icon: Icon,
  state,
  title,
  onClick
}: {
  active: boolean;
  count: number;
  countLabel: string;
  icon: typeof MessageSquare;
  state: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <button className={`seatalk-intake-card${active ? " active" : ""}`} type="button" onClick={onClick}>
      <span className="seatalk-intake-icon">
        <Icon size={18} />
      </span>
      <span className="seatalk-intake-main">
        <strong>{title}</strong>
        <small>{countLabel}</small>
      </span>
      <span className="seatalk-intake-side">
        <em>{state}</em>
        <strong>{count}</strong>
      </span>
    </button>
  );
}

function IntegrationEntryPlaceholder({
  icon: Icon,
  eyebrow,
  title,
  rows
}: {
  icon: typeof MessageSquare;
  eyebrow: string;
  title: string;
  rows: [string, string][];
}) {
  return (
    <section className="brain-section integration-section integration-placeholder-section">
      <div className="brain-section-head">
        <div className="integration-placeholder-title">
          <Icon size={20} />
          <div>
            <span className="type-pill type-evidence">{eyebrow}</span>
            <h2>{title}</h2>
          </div>
        </div>
        <span className="integration-state-pill">Planned</span>
      </div>

      <div className="integration-placeholder-grid">
        {rows.map(([label, value]) => (
          <div className="integration-placeholder-row" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
