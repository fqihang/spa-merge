import {
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  Layers,
  Loader2,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Sparkles,
  TestTube2
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import "./brain-workspace.css";
import {
  compileBrainAgentPreview,
  loadBrainAgents,
  loadBrainPromptPacks,
  loadBrainRuntimes,
  loadBrainSkills,
  scanBrainRuntimes,
  testBrainRuntime,
  updateBrainAgent,
  type BrainAgentInput
} from "../../api";
import type {
  BrainAgentContextScope,
  BrainAgentRecord,
  BrainPromptCompilePlan,
  BrainRuntimeRecord,
  BrainSkillManifest,
  BrainSoulRecord
} from "../../types";

type BrainTab = "runtimes" | "agents" | "skills" | "prompt-packs";
type ContextResource = keyof Omit<BrainAgentContextScope, "connectors">;

const brainTabs: Array<{ key: BrainTab; label: string }> = [
  { key: "runtimes", label: "Runtimes" },
  { key: "agents", label: "Agents" },
  { key: "skills", label: "Skills" },
  { key: "prompt-packs", label: "Prompt Packs" }
];

export function BrainWorkspace({ promptPacks }: { promptPacks?: ReactNode }) {
  const [tab, setTab] = useState<BrainTab>("runtimes");
  const [runtimes, setRuntimes] = useState<BrainRuntimeRecord[]>([]);
  const [agents, setAgents] = useState<BrainAgentRecord[]>([]);
  const [skills, setSkills] = useState<BrainSkillManifest[]>([]);
  const [souls, setSouls] = useState<BrainSoulRecord[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>();
  const [agentDraft, setAgentDraft] = useState<BrainAgentInput | undefined>();
  const [preview, setPreview] = useState<BrainPromptCompilePlan | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  const selectedAgent = useMemo(
    () => agents.find((agent) => agent.id === selectedAgentId) ?? agents[0],
    [agents, selectedAgentId]
  );

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!selectedAgent) {
      setAgentDraft(undefined);
      return;
    }
    setSelectedAgentId(selectedAgent.id);
    setAgentDraft(createAgentDraft(selectedAgent));
  }, [selectedAgent?.id]);

  async function load() {
    setLoading(true);
    setMessage(undefined);
    try {
      const [nextRuntimes, nextAgents, nextSkills, promptPackResponse] = await Promise.all([
        loadBrainRuntimes(),
        loadBrainAgents(),
        loadBrainSkills(),
        loadBrainPromptPacks()
      ]);
      setRuntimes(nextRuntimes);
      setAgents(nextAgents);
      setSkills(nextSkills);
      setSouls(promptPackResponse.souls);
      setSelectedAgentId((current) => current ?? nextAgents[0]?.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to load Brain AI.");
    } finally {
      setLoading(false);
    }
  }

  async function scan() {
    setLoading(true);
    setMessage(undefined);
    try {
      setRuntimes(await scanBrainRuntimes());
      setMessage("Runtime registry refreshed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Runtime scan failed.");
    } finally {
      setLoading(false);
    }
  }

  async function testRuntime(runtimeId: string) {
    setSaving(true);
    setMessage(undefined);
    try {
      const runtime = await testBrainRuntime(runtimeId);
      setRuntimes((current) => current.map((item) => (item.id === runtime.id ? runtime : item)));
      setMessage(`${runtime.name} is ${runtime.health}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Runtime test failed.");
    } finally {
      setSaving(false);
    }
  }

  async function saveAgent() {
    if (!selectedAgent || !agentDraft) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const updated = await updateBrainAgent(selectedAgent.id, normalizeAgentDraft(agentDraft, runtimes));
      setAgents((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setSelectedAgentId(updated.id);
      setPreview(undefined);
      setMessage("Agent configuration saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Agent save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function showCompilePreview() {
    if (!selectedAgent || !agentDraft) return;
    setSaving(true);
    setMessage(undefined);
    try {
      setPreview(
        await compileBrainAgentPreview(selectedAgent.id, {
          instructions: agentDraft.instructions,
          model_id: agentDraft.model_id,
          runtime_id: agentDraft.runtime_id,
          skill_ids: agentDraft.skill_ids
        })
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Compile preview failed.");
    } finally {
      setSaving(false);
    }
  }

  function patchDraft(patch: Partial<BrainAgentInput>) {
    setAgentDraft((current) => (current ? { ...current, ...patch } : current));
  }

  function patchContext(resource: ContextResource, value: BrainAgentContextScope[ContextResource]) {
    setAgentDraft((current) =>
      current
        ? {
            ...current,
            context_scope: {
              ...current.context_scope,
              [resource]: value
            }
          }
        : current
    );
  }

  function toggleSkill(skillId: string) {
    setAgentDraft((current) => {
      if (!current) return current;
      const active = current.skill_ids.includes(skillId);
      return {
        ...current,
        skill_ids: active ? current.skill_ids.filter((id) => id !== skillId) : [...current.skill_ids, skillId]
      };
    });
  }

  return (
    <div className="brain-workbench">
      <header className="brain-workbench-header">
        <div>
          <span className="type-pill type-gap">Brain AI</span>
          <h2>Agent Runtime Workbench</h2>
        </div>
        <div className="brain-workbench-stats" aria-label="Brain workspace summary">
          <span>{runtimes.length} runtimes</span>
          <span>{agents.length} agents</span>
          <span>{skills.length} skills</span>
        </div>
      </header>

      <nav className="brain-workbench-tabs" role="tablist" aria-label="Brain workspace tabs">
        {brainTabs.map((item) => (
          <button
            aria-selected={tab === item.key}
            className={tab === item.key ? "active" : undefined}
            key={item.key}
            role="tab"
            type="button"
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {message ? <div className="info-banner">{message}</div> : null}

      {loading ? (
        <div className="empty-detail">
          <Loader2 className="spin" size={24} />
          <span>Loading Brain AI...</span>
        </div>
      ) : tab === "runtimes" ? (
        <RuntimePanel disabled={saving} runtimes={runtimes} onScan={() => void scan()} onTest={(id) => void testRuntime(id)} />
      ) : tab === "agents" ? (
        <AgentPanel
          agent={selectedAgent}
          draft={agentDraft}
          preview={preview}
          runtimes={runtimes}
          skills={skills}
          souls={souls}
          saving={saving}
          onCompile={() => void showCompilePreview()}
          onPatchContext={patchContext}
          onPatchDraft={patchDraft}
          onSave={() => void saveAgent()}
          onSelectAgent={(id) => {
            setSelectedAgentId(id);
            setPreview(undefined);
          }}
          onToggleSkill={toggleSkill}
        />
      ) : tab === "skills" ? (
        <SkillPanel skills={skills} />
      ) : (
        <PromptPackPanel promptPacks={promptPacks} souls={souls} />
      )}
    </div>
  );
}

function RuntimePanel({
  disabled,
  runtimes,
  onScan,
  onTest
}: {
  disabled: boolean;
  runtimes: BrainRuntimeRecord[];
  onScan: () => void;
  onTest: (runtimeId: string) => void;
}) {
  return (
    <section className="brain-section">
      <div className="brain-section-head">
        <div>
          <span className="type-pill type-gap">Runtimes</span>
          <h2>Runtime Registry</h2>
        </div>
        <button className="primary-button" disabled={disabled} type="button" onClick={onScan}>
          <RefreshCw size={16} />
          <span>Scan runtimes</span>
        </button>
      </div>

      <div className="brain-runtime-table">
        <div className="brain-runtime-row brain-runtime-row-head">
          <span>Runtime</span>
          <span>Health</span>
          <span>Capabilities</span>
          <span>Models</span>
          <span>Action</span>
        </div>
        {runtimes.map((runtime) => (
          <div className="brain-runtime-row" key={runtime.id}>
            <div className="brain-runtime-name">
              <Server size={18} />
              <div>
                <strong>{runtime.name}</strong>
                <small>{runtime.kind.replace(/_/g, " ")} · {runtime.detectionSource}</small>
              </div>
            </div>
            <span className={`brain-health brain-health-${runtime.health}`}>{healthLabel(runtime.health)}</span>
            <span>{runtime.capabilities.join(", ") || "no capabilities"}</span>
            <span>{runtime.models.map((model) => model.displayName).join(", ") || "no models"}</span>
            <button className="mini-button" disabled={disabled || !runtime.actions.includes("test")} type="button" onClick={() => onTest(runtime.id)}>
              <TestTube2 size={15} />
              <span>Test</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function AgentPanel({
  agent,
  draft,
  preview,
  runtimes,
  saving,
  skills,
  souls,
  onCompile,
  onPatchContext,
  onPatchDraft,
  onSave,
  onSelectAgent,
  onToggleSkill
}: {
  agent?: BrainAgentRecord;
  draft?: BrainAgentInput;
  preview?: BrainPromptCompilePlan;
  runtimes: BrainRuntimeRecord[];
  saving: boolean;
  skills: BrainSkillManifest[];
  souls: BrainSoulRecord[];
  onCompile: () => void;
  onPatchContext: (resource: ContextResource, value: BrainAgentContextScope[ContextResource]) => void;
  onPatchDraft: (patch: Partial<BrainAgentInput>) => void;
  onSave: () => void;
  onSelectAgent: (agentId: string) => void;
  onToggleSkill: (skillId: string) => void;
}) {
  const runtime = runtimes.find((item) => item.id === draft?.runtime_id);
  const models = runtime?.models ?? [];
  const soul = souls.find((item) => item.id === draft?.soul_id);

  if (!agent || !draft) {
    return (
      <section className="brain-section empty-detail">
        <BrainCircuit size={24} />
        <span>No Brain agents configured.</span>
      </section>
    );
  }

  return (
    <section className="brain-agent-layout">
      <aside className="brain-agent-list" aria-label="Brain agents">
        <span className="type-pill type-decision">Agents</span>
        <button className="brain-agent-list-item active" type="button" onClick={() => onSelectAgent(agent.id)}>
          <BrainCircuit size={18} />
          <span>{agent.name}</span>
        </button>
      </aside>

      <div className="brain-agent-builder">
        <section className="brain-section">
          <div className="brain-section-head">
            <div>
              <span className="type-pill type-decision">Soul</span>
              <h2>{draft.name}</h2>
            </div>
            <div className="detail-actions">
              <button className="mini-button" disabled={saving} type="button" onClick={onCompile}>
                <Layers size={15} />
                <span>Compile preview</span>
              </button>
              <button className="primary-button" disabled={saving} type="button" onClick={onSave}>
                {saving ? <Loader2 className="spin" size={16} /> : <Save size={16} />}
                <span>Save Agent</span>
              </button>
            </div>
          </div>

          <div className="field-grid brain-agent-form-grid">
            <label>
              <span>Name</span>
              <input value={draft.name} onChange={(event) => onPatchDraft({ name: event.target.value })} />
            </label>
            <label>
              <span>Runtime</span>
              <select
                value={draft.runtime_id}
                onChange={(event) => {
                  const nextRuntime = runtimes.find((item) => item.id === event.target.value);
                  onPatchDraft({
                    runtime_id: event.target.value,
                    model_id: nextRuntime?.models.find((model) => model.default)?.id ?? nextRuntime?.models[0]?.id
                  });
                }}
              >
                {runtimes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Model</span>
              <select value={draft.model_id ?? ""} onChange={(event) => onPatchDraft({ model_id: event.target.value || undefined })}>
                <option value="">Provider default</option>
                {models.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.displayName}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Soul</span>
              <select value={draft.soul_id} onChange={(event) => onPatchDraft({ soul_id: event.target.value })}>
                {souls.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {soul ? (
            <div className="brain-soul-summary">
              <Sparkles size={18} />
              <div>
                <strong>{soul.name}</strong>
                <p>{soul.description}</p>
              </div>
            </div>
          ) : null}

          <label className="brain-instruction-editor">
            <span>Instructions</span>
            <textarea value={draft.instructions} onChange={(event) => onPatchDraft({ instructions: event.target.value })} />
          </label>
        </section>

        <section className="brain-section">
          <div className="brain-section-head">
            <div>
              <span className="type-pill type-verification">Skills</span>
              <h2>Installed Skills</h2>
            </div>
          </div>
          <div className="brain-install-grid">
            {skills.map((skill) => {
              const installed = draft.skill_ids.includes(skill.id);
              return (
                <label className={`brain-install-card${installed ? " active" : ""}`} key={skill.id}>
                  <input checked={installed} type="checkbox" onChange={() => onToggleSkill(skill.id)} />
                  <span>
                    <strong>{skill.name}</strong>
                    <small>{skill.requiredCapabilities.join(", ") || "no runtime requirement"}</small>
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        <section className="brain-section">
          <div className="brain-section-head">
            <div>
              <span className="type-pill type-gap">Runtime</span>
              <h2>Context and Run Policy</h2>
            </div>
          </div>
          <div className="brain-policy-grid">
            <label>
              <span>Inbox</span>
              <select value={draft.context_scope.inbox} onChange={(event) => onPatchContext("inbox", event.target.value as BrainAgentContextScope["inbox"])}>
                <option value="none">None</option>
                <option value="read">Read</option>
              </select>
            </label>
            <label>
              <span>Topics</span>
              <select value={draft.context_scope.topics} onChange={(event) => onPatchContext("topics", event.target.value as BrainAgentContextScope["topics"])}>
                <option value="none">None</option>
                <option value="read">Read</option>
              </select>
            </label>
            <label>
              <span>Metrics</span>
              <select value={draft.context_scope.metrics} onChange={(event) => onPatchContext("metrics", event.target.value as BrainAgentContextScope["metrics"])}>
                <option value="none">None</option>
                <option value="read">Read</option>
                <option value="read_write">Read Write</option>
              </select>
            </label>
            <label>
              <span>Reports</span>
              <select value={draft.context_scope.reports} onChange={(event) => onPatchContext("reports", event.target.value as BrainAgentContextScope["reports"])}>
                <option value="none">None</option>
                <option value="read">Read</option>
                <option value="read_write">Read Write</option>
              </select>
            </label>
            <label>
              <span>Approval</span>
              <select
                value={draft.run_policy.approval}
                onChange={(event) =>
                  onPatchDraft({
                    run_policy: {
                      ...draft.run_policy,
                      approval: event.target.value as BrainAgentInput["run_policy"]["approval"]
                    }
                  })
                }
              >
                <option value="none">None</option>
                <option value="before_external_action">Before external action</option>
                <option value="before_write">Before write</option>
                <option value="always">Always</option>
              </select>
            </label>
            <label>
              <span>Logging</span>
              <select
                value={draft.run_policy.logging}
                onChange={(event) =>
                  onPatchDraft({
                    run_policy: {
                      ...draft.run_policy,
                      logging: event.target.value as BrainAgentInput["run_policy"]["logging"]
                    }
                  })
                }
              >
                <option value="minimal">Minimal</option>
                <option value="standard">Standard</option>
                <option value="debug">Debug</option>
              </select>
            </label>
          </div>
        </section>

        {preview ? <CompilePreview preview={preview} /> : null}
      </div>
    </section>
  );
}

function SkillPanel({ skills }: { skills: BrainSkillManifest[] }) {
  return (
    <section className="brain-section">
      <div className="brain-section-head">
        <div>
          <span className="type-pill type-decision">Skills</span>
          <h2>Skill Library</h2>
        </div>
      </div>
      <div className="brain-skill-grid">
        {skills.map((skill) => (
          <article className="brain-skill-card" key={skill.id}>
            <div className="brain-skill-card-head">
              <ClipboardList size={18} />
              <h3>{skill.name}</h3>
            </div>
            <p>{skill.description}</p>
            <div className="brain-chip-row">
              {skill.requiredCapabilities.map((capability) => (
                <span key={capability}>{capability}</span>
              ))}
              {skill.triggers.map((trigger) => (
                <span key={trigger}>{trigger}</span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function PromptPackPanel({ promptPacks, souls }: { promptPacks?: ReactNode; souls: BrainSoulRecord[] }) {
  if (promptPacks) {
    return <div className="brain-prompt-pack-slot">{promptPacks}</div>;
  }

  return (
    <section className="brain-section">
      <div className="brain-section-head">
        <div>
          <span className="type-pill type-gap">Prompt Packs</span>
          <h2>Prompt Packs</h2>
        </div>
      </div>
      <div className="brain-skill-grid">
        {souls.map((soul) => (
          <article className="brain-skill-card" key={soul.id}>
            <div className="brain-skill-card-head">
              <Sparkles size={18} />
              <h3>{soul.name}</h3>
            </div>
            <p>{soul.description}</p>
          </article>
        ))}
      </div>
      <p className="brain-migration-note">Provider and prompt settings remain available during migration.</p>
    </section>
  );
}

function CompilePreview({ preview }: { preview: BrainPromptCompilePlan }) {
  return (
    <section className="brain-section compile-preview">
      <div className="brain-section-head">
        <div>
          <span className="type-pill type-verification">Compile Preview</span>
          <h2>Prompt Assembly</h2>
        </div>
        <strong>{preview.fingerprint}</strong>
      </div>
      <div className="brain-compile-layers">
        {preview.layers.map((layer) => (
          <article key={`${layer.kind}-${layer.sourceId}`}>
            <span>{layer.kind.replace(/_/g, " ")}</span>
            <strong>{layer.sourceId}</strong>
            <p>{layer.textPreview}</p>
          </article>
        ))}
      </div>
      {preview.warnings.length ? (
        <div className="brain-warning-list">
          {preview.warnings.map((warning) => (
            <p key={warning.code}>
              <ShieldCheck size={15} />
              <span>{warning.message}</span>
            </p>
          ))}
        </div>
      ) : (
        <div className="brain-warning-list clear">
          <p>
            <CheckCircle2 size={15} />
            <span>No blocking warnings.</span>
          </p>
        </div>
      )}
    </section>
  );
}

function createAgentDraft(agent: BrainAgentRecord): BrainAgentInput {
  return {
    name: agent.name,
    description: agent.description,
    icon: agent.icon,
    runtime_id: agent.runtimeId,
    model_id: agent.modelId,
    soul_id: agent.soulId,
    instructions: agent.instructions,
    skill_ids: [...agent.skillIds],
    context_scope: {
      ...agent.contextScope,
      connectors: [...agent.contextScope.connectors]
    },
    run_policy: { ...agent.runPolicy },
    enabled: agent.enabled
  };
}

function normalizeAgentDraft(draft: BrainAgentInput, runtimes: BrainRuntimeRecord[]): BrainAgentInput {
  const runtime = runtimes.find((item) => item.id === draft.runtime_id);
  return {
    ...draft,
    model_id: draft.model_id || runtime?.models.find((model) => model.default)?.id || runtime?.models[0]?.id
  };
}

function healthLabel(health: BrainRuntimeRecord["health"]): string {
  return health.replace(/_/g, " ");
}
