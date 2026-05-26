import { BrainCircuit, FileText, Loader2, PlayCircle, RefreshCw, Save, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import {
  loadBrainAgents,
  loadBrainConfig,
  loadBrainPrompts,
  loadBrainRuns,
  loadBrainRuntimes,
  loadBrainSkills,
  loadProductSettings,
  testBrain,
  testBrainVision,
  updateBrainConfigs,
  updateBrainVisionConfigs,
  updateBrainPrompt,
  updateProductSettings
} from "../../api";
import { brainFunctions, brainProviderLabels, brainVisionProviderLabels } from "../../app-constants";
import type { Translator } from "../../i18n";
import { brainProviderTypes, brainVisionProviderTypes } from "../../../shared/types";
import { PetSettingsPanel } from "../pet/pet-settings";
import type {
  ActionRun,
  BrainAgentProfile,
  BrainConfigResponse,
  BrainLlmProviderPublicConfig,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  BrainRuntime,
  BrainSkillManifest,
  BrainVisionProvider,
  BrainVisionProviderPublicConfig,
  ProductSettings
} from "../../types";
import { selectInitialBrainProvider, selectInitialBrainVisionProvider } from "../../utils/suggestions";

type BrainWorkspaceTab = "runtimes" | "agents" | "skills" | "runs" | "model";

export function BrainWorkspace({ t }: { t: Translator }) {
  const [activeTab, setActiveTab] = useState<BrainWorkspaceTab>("runtimes");
  const [runtimes, setRuntimes] = useState<BrainRuntime[]>([]);
  const [agents, setAgents] = useState<BrainAgentProfile[]>([]);
  const [skills, setSkills] = useState<BrainSkillManifest[]>([]);
  const [runs, setRuns] = useState<ActionRun[]>([]);
  const [message, setMessage] = useState<string | undefined>();

  async function load() {
    setMessage(undefined);
    try {
      const [runtimeResponse, agentResponse, skillResponse, runResponse] = await Promise.all([
        loadBrainRuntimes(),
        loadBrainAgents(),
        loadBrainSkills(),
        loadBrainRuns({ limit: 50 })
      ]);
      setRuntimes(runtimeResponse.runtimes);
      setAgents(agentResponse.agents);
      setSkills(skillResponse.skills);
      setRuns(runResponse.runs);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to load Brain workspace.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="brain-v0-panel">
      <div className="brain-v0-head">
        <div>
          <span className="type-pill type-gap">Brain</span>
          <h2>Agent workbench</h2>
          <p>Built-in agents, local runtimes, managed skills, and AI action runs.</p>
        </div>
        <button className="mini-button" type="button" onClick={() => void load()}>
          <RefreshCw size={16} />
          <span>{t("common.refresh")}</span>
        </button>
      </div>
      {message ? <div className="info-banner warning">{message}</div> : null}
      <div className="brain-v0-tabs" role="tablist" aria-label="Brain sections">
        {[
          ["runtimes", "Runtimes", BrainCircuit],
          ["agents", "Agents", Sparkles],
          ["skills", "Skills", FileText],
          ["runs", "Runs", PlayCircle],
          ["model", "Model API", BrainCircuit]
        ].map(([key, label, Icon]) => (
          <button
            key={key as string}
            className={activeTab === key ? "active" : ""}
            type="button"
            onClick={() => setActiveTab(key as BrainWorkspaceTab)}
          >
            <Icon size={16} />
            <span>{label as string}</span>
          </button>
        ))}
      </div>
      {activeTab === "runtimes" ? <RuntimeList runtimes={runtimes} /> : null}
      {activeTab === "agents" ? <AgentProfiles agents={agents} skills={skills} /> : null}
      {activeTab === "skills" ? <SkillLibrary skills={skills} /> : null}
      {activeTab === "runs" ? <RunsList runs={runs} /> : null}
      {activeTab === "model" ? <ModelProviderConfig t={t} /> : null}
    </div>
  );
}

function RuntimeList({ runtimes }: { runtimes: BrainRuntime[] }) {
  return (
    <div className="brain-v0-grid">
      {runtimes.map((runtime) => (
        <article className="brain-v0-card" key={runtime.id}>
          <div className="brain-v0-card-head">
            <strong>{runtime.name}</strong>
            <span>{runtime.recommended ? "Recommended" : runtime.status}</span>
          </div>
          <p>{runtime.detail}</p>
          <div className="brain-v0-chip-row">
            {runtime.capabilities.map((capability) => (
              <span key={capability}>{capability.replaceAll("_", " ")}</span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function AgentProfiles({ agents, skills }: { agents: BrainAgentProfile[]; skills: BrainSkillManifest[] }) {
  const selected = agents.find((agent) => agent.id === "inbox-compile-agent") ?? agents[0];
  const selectedSkills = skills.filter((skill) => selected?.skill_ids.includes(skill.id));
  return (
    <div className="brain-v0-detail-layout">
      <div className="brain-v0-list">
        {agents.map((agent) => (
          <article className={agent.id === selected?.id ? "brain-v0-list-item active" : "brain-v0-list-item"} key={agent.id}>
            <strong>{agent.name}</strong>
            <p>{agent.summary}</p>
          </article>
        ))}
      </div>
      {selected ? (
        <section className="brain-v0-detail" aria-label="Agent detail">
          <h3>{selected.name}</h3>
          <p>{selected.summary}</p>
          <div className="pipeline-strip">
            <div>
              <span>Runtime</span>
              <strong>{selected.default_runtime_id}</strong>
            </div>
            <div>
              <span>Trigger</span>
              <strong>{selected.trigger_summary}</strong>
            </div>
            <div>
              <span>Output</span>
              <strong>{selected.output_summary}</strong>
            </div>
          </div>
          <h4>Skill set</h4>
          <div className="brain-v0-chip-row">
            {selectedSkills.map((skill) => (
              <span key={skill.id}>{skill.name}</span>
            ))}
          </div>
          <div className="brain-v0-advanced">
            <strong>Advanced</strong>
            <button className="mini-button" type="button">
              View prompt
            </button>
            <button className="mini-button" type="button">
              Open with...
            </button>
            <button className="mini-button" type="button">
              Reveal folder
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SkillLibrary({ skills }: { skills: BrainSkillManifest[] }) {
  return (
    <div className="brain-v0-grid">
      {skills.map((skill) => (
        <article className="brain-v0-card" key={skill.id}>
          <strong>{skill.name}</strong>
          <p>{skill.summary}</p>
          <small>{skill.source} · v{skill.version}</small>
          <div className="brain-v0-chip-row" aria-label={`${skill.name} capabilities`}>
            {skill.required_capabilities.map((capability) => (
              <span key={capability}>{capability.replaceAll("_", " ")}</span>
            ))}
          </div>
          <div className="brain-v0-chip-row" aria-label={`${skill.name} agents`}>
            {skill.used_by_agent_ids.map((agentId) => (
              <span key={agentId}>{agentId}</span>
            ))}
          </div>
          <div className="brain-v0-card-actions">
            <button className="mini-button" type="button">
              Open detail
            </button>
            <button className="mini-button" type="button">
              Open with...
            </button>
            <button className="mini-button" type="button">
              Reveal folder
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

function ModelProviderConfig({ t }: { t: Translator }) {
  const [config, setConfig] = useState<BrainConfigResponse | undefined>();
  const [productSettings, setProductSettings] = useState<ProductSettings | undefined>();
  const [provider, setProvider] = useState<BrainProvider>("openai");
  const [visionProvider, setVisionProvider] = useState<BrainVisionProvider>("siliconflow");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiKeyEditing, setApiKeyEditing] = useState(false);
  const [visionApiKeyInput, setVisionApiKeyInput] = useState("");
  const [visionApiKeyEditing, setVisionApiKeyEditing] = useState(false);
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
        setVisionProvider(selectInitialBrainVisionProvider(nextConfig));
        setApiKeyInput("");
        setApiKeyEditing(false);
        setVisionApiKeyInput("");
        setVisionApiKeyEditing(false);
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
  const visionProviderConfig = config?.vision_providers[visionProvider];

  function patchProviderConfig(patch: Partial<BrainLlmProviderPublicConfig>) {
    setConfig((current) => {
      const currentProviderConfig = current?.providers[provider];
      if (!current || !currentProviderConfig) return current;

      return {
        ...current,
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

  function patchVisionProviderConfig(patch: Partial<BrainVisionProviderPublicConfig>) {
    setConfig((current) => {
      const currentProviderConfig = current?.vision_providers[visionProvider];
      if (!current || !currentProviderConfig) return current;

      return {
        ...current,
        vision_providers: {
          ...current.vision_providers,
          [visionProvider]: {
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
        brainProviderTypes.map((item) => [item, item === provider ? providerPatch : { enabled: false }])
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

  async function saveVisionConfig() {
    const currentProviderConfig = config?.vision_providers[visionProvider];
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
        ...(visionApiKeyEditing && visionApiKeyInput.trim() ? { api_key: visionApiKeyInput } : {})
      };
      const providerPatches = Object.fromEntries(
        brainVisionProviderTypes.map((item) => [item, item === visionProvider ? providerPatch : { enabled: false }])
      );
      const updated = await updateBrainVisionConfigs(providerPatches);
      const savedProvider = updated.vision_providers[visionProvider];
      setConfig(updated);
      setVisionProvider(savedProvider.provider);
      setVisionApiKeyInput("");
      setVisionApiKeyEditing(false);
      setMessage(`${brainVisionProviderLabels[visionProvider]} vision config saved and active.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Vision config save failed.");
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

  function changeVisionApiKeyInput(value: string) {
    const maskedApiKey = visionProviderConfig?.api_key ?? "";
    setVisionApiKeyEditing(true);

    if (maskedApiKey && value.startsWith(maskedApiKey)) {
      setVisionApiKeyInput(value.slice(maskedApiKey.length));
      return;
    }
    if (maskedApiKey && maskedApiKey.startsWith(value)) {
      setVisionApiKeyInput("");
      return;
    }
    setVisionApiKeyInput(value);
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

  async function runVisionTest() {
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await testBrainVision(visionProvider);
      setMessage(result.ok ? "Vision provider is configured." : `Vision provider is not ready: ${result.reason ?? result.error ?? "unknown"}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Vision provider test failed.");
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

  if (!config || !providerConfig || !visionProviderConfig || !productSettings) {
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
            <h2>Model API Provider</h2>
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
            <span className="type-pill type-verification">Vision</span>
            <h2>Vision API Provider</h2>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={saving} type="button" onClick={() => void runVisionTest()}>
              <PlayCircle size={16} />
              <span>{t("common.test")}</span>
            </button>
            <button className="primary-button" disabled={saving} type="button" onClick={() => void saveVisionConfig()}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              <span>{t("common.saveConfig")}</span>
            </button>
          </div>
        </div>

        <div className="field-grid model-config-grid">
          <label>
            <span>{t("common.provider")}</span>
            <select
              value={visionProvider}
              onChange={(event) => {
                setVisionProvider(event.target.value as BrainVisionProvider);
                setVisionApiKeyInput("");
                setVisionApiKeyEditing(false);
              }}
            >
              {brainVisionProviderTypes.map((item) => (
                <option key={item} value={item}>
                  {brainVisionProviderLabels[item]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t("common.baseUrl")}</span>
            <input value={visionProviderConfig.base_url} onChange={(event) => patchVisionProviderConfig({ base_url: event.target.value })} />
          </label>
          <label>
            <span>{t("common.model")}</span>
            <input value={visionProviderConfig.model} onChange={(event) => patchVisionProviderConfig({ model: event.target.value })} />
          </label>
          <label>
            <span>{t("common.apiKey")}</span>
            <input
              className={visionProviderConfig.configured && !visionApiKeyEditing ? "api-key-masked" : undefined}
              type={visionApiKeyEditing ? "password" : "text"}
              value={visionApiKeyEditing ? visionApiKeyInput : visionProviderConfig.api_key}
              onFocus={(event) => {
                if (!visionApiKeyEditing && visionProviderConfig.api_key) event.currentTarget.select();
              }}
              onBlur={() => {
                if (visionApiKeyEditing && !visionApiKeyInput.trim()) setVisionApiKeyEditing(false);
              }}
              onChange={(event) => changeVisionApiKeyInput(event.target.value)}
              placeholder={visionProviderConfig.configured ? t("brain.savedApiKey") : t("brain.pasteApiKey")}
            />
          </label>
          <div className="provider-save-state">
            <span>{visionProviderConfig.enabled ? t("brain.activeProvider") : t("brain.selectedProvider")}</span>
            <span>{visionProviderConfig.configured || visionApiKeyInput.trim() ? t("brain.apiKeyConfigured") : t("brain.apiKeyMissing")}</span>
          </div>
          <label>
            <span>{t("common.temperature")}</span>
            <input
              type="number"
              min="0"
              max="2"
              step="0.1"
              value={visionProviderConfig.temperature}
              onChange={(event) => patchVisionProviderConfig({ temperature: Number(event.target.value) })}
            />
          </label>
          <label>
            <span>{t("common.maxTokens")}</span>
            <input
              type="number"
              min="256"
              step="256"
              value={visionProviderConfig.max_tokens}
              onChange={(event) => patchVisionProviderConfig({ max_tokens: Number(event.target.value) })}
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

function RunsList({ runs }: { runs: ActionRun[] }) {
  const [selectedRunId, setSelectedRunId] = useState<string | undefined>(runs[0]?.id);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const selectedRun = runs.find((run) => run.id === selectedRunId) ?? runs[0];
  return (
    <div className="brain-v0-detail-layout">
      <div className="brain-v0-list">
        {runs.length === 0 ? <div className="empty-detail">No AI runs yet.</div> : null}
        {runs.map((run) => (
          <button
            className={run.id === selectedRun?.id ? "brain-v0-list-item active" : "brain-v0-list-item"}
            key={run.id}
            type="button"
            onClick={() => {
              setSelectedRunId(run.id);
              setDiagnosticsOpen(false);
            }}
          >
            <strong>{run.action_key}</strong>
            <p>{run.input_summary || run.target_ref}</p>
            <span>{run.status}</span>
          </button>
        ))}
      </div>
      {selectedRun ? (
        <section className="brain-v0-detail" aria-label="Run detail">
          <h3>{selectedRun.action_key}</h3>
          <p>{selectedRun.error ?? selectedRun.input_summary ?? selectedRun.target_ref}</p>
          <div className="pipeline-strip">
            <div>
              <span>Target</span>
              <strong>{selectedRun.target_ref}</strong>
            </div>
            <div>
              <span>Agent</span>
              <strong>{selectedRun.agent_id}</strong>
            </div>
            <div>
              <span>Runtime</span>
              <strong>{selectedRun.runtime_id}</strong>
            </div>
          </div>
          {selectedRun.status === "failed" ? (
            <div className="info-banner warning">
              <strong>Recovery</strong>
              <p>This AI action failed and can be retried without overwriting the failed run.</p>
              <button className="mini-button" type="button">
                Retry with compatible runtime
              </button>
            </div>
          ) : null}
          <h4>User-facing trace</h4>
          <ul className="brain-v0-trace">
            {selectedRun.compact_trace.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <button className="mini-button" type="button" onClick={() => setDiagnosticsOpen((open) => !open)}>
            Advanced diagnostics
          </button>
          {diagnosticsOpen ? <pre className="brain-v0-diagnostics">{JSON.stringify(selectedRun.advanced_diagnostics, null, 2)}</pre> : null}
        </section>
      ) : null}
    </div>
  );
}
