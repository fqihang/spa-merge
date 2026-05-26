import { useEffect, useState } from "react";
import { RefreshCw, Send, ShieldCheck } from "lucide-react";
import { createCaptureEvent, loadCaptureCenterSummary } from "../../api";
import type { CaptureCenterSummary, CaptureEventResult } from "../../types";

type CaptureCenterProps = {
  initialSummary?: CaptureCenterSummary;
  loadSummary?: () => Promise<CaptureCenterSummary>;
  createTestCapture?: () => Promise<CaptureEventResult>;
};

export function CaptureCenter({ initialSummary, loadSummary = loadCaptureCenterSummary, createTestCapture }: CaptureCenterProps) {
  const [summary, setSummary] = useState<CaptureCenterSummary | undefined>(initialSummary);
  const [status, setStatus] = useState<string>("Ready");

  async function refresh() {
    setStatus("Loading");
    const next = await loadSummary();
    setSummary(next);
    setStatus("Ready");
  }

  async function testAgentCapture() {
    setStatus("Testing agent capture");
    const run =
      createTestCapture ??
      (() =>
        createCaptureEvent({
          source_type: "agent:spa-ui",
          source_id: "capture-center-test",
          input_mode: "push_api",
          sender: "SPA Capture Center",
          body: "Capture Center test lead",
          dedupe_key: `capture-center-test:${Date.now()}`,
          route: { route_mode: "capture", requested_target_type: "follow_up" }
        }));
    const result = await run();
    setStatus(result.lead ? `Created Lead ${result.lead.id}` : "Capture event accepted");
    await refresh();
  }

  useEffect(() => {
    if (!initialSummary) void refresh();
  }, []);

  return (
    <section className="capture-center">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Agent</p>
          <h2>Capture Center</h2>
          <p>Roadmap order only, not runtime priority.</p>
        </div>
        <div className="button-row">
          <button className="mini-button" type="button" onClick={() => void refresh()}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <button className="primary-button" type="button" onClick={() => void testAgentCapture()}>
            <Send size={16} />
            Test Agent Capture
          </button>
        </div>
      </div>

      <div className="capture-status-card">
        <ShieldCheck size={18} />
        <span>{status}</span>
      </div>

      <div className="capture-source-grid">
        {(summary?.sources ?? []).map((source) => (
          <article className="capture-source-card" key={source.id}>
            <span className="capture-build-label">Build {source.roadmap_order}</span>
            <h3>{source.name}</h3>
            <p>
              {formatInputMode(source.input_mode)} · {formatRoute(source.default_route)}
            </p>
            <span className={`status-pill ${source.status}`}>{source.status}</span>
            {source.last_error ? <p className="status-warning">{source.last_error}</p> : null}
          </article>
        ))}
      </div>

      <div className="capture-run-list">
        <h3>Recent Runs</h3>
        {(summary?.recent_runs ?? []).slice(0, 8).map((job) => (
          <div className="capture-run-row" key={job.id}>
            <span>{job.type}</span>
            <span>{job.trigger_source}</span>
            <span>{job.status}</span>
            <span>{job.error || job.completed_at || job.created_at}</span>
          </div>
        ))}
        {summary && summary.recent_runs.length === 0 ? <p className="empty-inline">No capture runs yet.</p> : null}
      </div>
    </section>
  );
}

function formatInputMode(mode: string): string {
  if (mode === "push_first") return "Push API";
  if (mode === "pull_scan") return "Pull / scan";
  return "Mixed";
}

function formatRoute(route: string): string {
  if (route === "digest_first") return "Digest first";
  if (route === "attach_back") return "Attach-back";
  return "Inbox first";
}
