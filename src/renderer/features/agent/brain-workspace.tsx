import { BrainCircuit, FileText, PlayCircle, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { loadBrainAgents, loadBrainRuns, loadBrainRuntimes, loadBrainSkills } from "../../api";
import type { Translator } from "../../i18n";
import type { ActionRun, BrainAgentProfile, BrainRuntime, BrainSkillManifest } from "../../types";

type BrainWorkspaceTab = "runtimes" | "agents" | "skills" | "runs";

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
          ["runs", "Runs", PlayCircle]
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
        </article>
      ))}
    </div>
  );
}

function RunsList({ runs }: { runs: ActionRun[] }) {
  return (
    <div className="brain-v0-grid">
      {runs.length === 0 ? <div className="empty-detail">No AI runs yet.</div> : null}
      {runs.map((run) => (
        <article className="brain-v0-card" key={run.id}>
          <div className="brain-v0-card-head">
            <strong>{run.action_key}</strong>
            <span>{run.status}</span>
          </div>
          <p>{run.input_summary || run.target_ref}</p>
        </article>
      ))}
    </div>
  );
}
