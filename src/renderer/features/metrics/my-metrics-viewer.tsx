import { Fingerprint, ListTree, Loader2, RefreshCw, TableProperties } from "lucide-react";
import type { ReactNode } from "react";
import type { MetricListItem, MetricListResponse, MetricListTreeNode } from "../../types";

type MyMetricsViewerProps = {
  accessKey: string;
  productLineKey: string;
  response?: MetricListResponse;
  error?: string;
  loading: boolean;
  onAccessKeyChange: (value: string) => void;
  onRefresh: () => void;
};

export function MyMetricsViewer({
  accessKey,
  productLineKey,
  response,
  error,
  loading,
  onAccessKeyChange,
  onRefresh
}: MyMetricsViewerProps) {
  const metricCount = response?.metrics.length ?? 0;
  const treeCount = response?.metric_set_trees.length ?? 0;

  return (
    <div className="my-metrics-surface" aria-label="My Metrics">
      <div className="metrics-panel-head">
        <div>
          <span className="panel-kicker">Merge Portal / metrics_list</span>
          <h3>My Metrics</h3>
          <p>Read-only metrics resolved from the device SSH key, Metric Meta ACL, and Metric Set hierarchy.</p>
        </div>
        <div className="my-metrics-toolbar">
          <label>
            <span>Access key</span>
            <input
              aria-label="Merge Portal access key"
              placeholder="SHA256:..."
              value={accessKey}
              onChange={(event) => onAccessKeyChange(event.target.value)}
            />
          </label>
          <button className="primary-button" disabled={loading || !accessKey.trim()} type="button" onClick={onRefresh}>
            {loading ? <Loader2 className="spin" size={16} /> : <RefreshCw size={16} />}
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      {loading ? (
        <div className="loading-panel">
          <Loader2 className="spin" size={18} />
          <span>Loading My Metrics...</span>
        </div>
      ) : response ? (
        <>
          <div className="my-metrics-summary" aria-label="My Metrics summary">
            <div>
              <Fingerprint size={17} />
              <strong>{response.principal.email}</strong>
              <span>{response.principal.key_fingerprint}</span>
            </div>
            <div>
              <TableProperties size={17} />
              <strong>{metricCount}</strong>
              <span>{productLineKey} metrics</span>
            </div>
            <div>
              <ListTree size={17} />
              <strong>{treeCount}</strong>
              <span>L1/L2/L3 trees</span>
            </div>
          </div>

          {metricCount === 0 ? (
            <div className="my-metrics-empty">
              <ListTree size={28} />
              <strong>No readable metrics</strong>
              <span>The signed key is valid, but no Metric Meta read or write ACL matches this principal.</span>
            </div>
          ) : (
            <div className="my-metrics-layout">
              <section className="my-metrics-tree-panel" aria-label="Metric Set trees">
                <SectionTitle icon={<ListTree size={18} />} title="Metric Set Trees" detail={`${treeCount} visible`} />
                <div className="my-metrics-tree">
                  {response.metric_set_trees.map((tree) => (
                    <div className="my-metrics-tree-group" key={tree.id}>
                      <strong>{tree.name}</strong>
                      {tree.nodes.map((node) => (
                        <MetricTreeNode key={node.metric_id} node={node} />
                      ))}
                    </div>
                  ))}
                </div>
              </section>
              <section className="my-metrics-list-panel" aria-label="Readable metric list">
                <SectionTitle icon={<TableProperties size={18} />} title="Readable Metrics" detail={`${metricCount} metrics`} />
                <div className="my-metrics-list">
                  {response.metrics.map((metric) => (
                    <MetricListCard key={metric.id} metric={metric} />
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      ) : (
        <div className="my-metrics-empty">
          <Fingerprint size={28} />
          <strong>Choose a Merge Portal access key</strong>
          <span>SPA will ask the local core to sign the request with your device SSH key before calling Merge Portal.</span>
        </div>
      )}
    </div>
  );
}

function MetricTreeNode({ node }: { node: MetricListTreeNode }) {
  return (
    <div className={`my-metrics-tree-node level-${node.level}`}>
      <div className="my-metrics-node-card">
        <span className="metric-level-pill">{node.level}</span>
        <div>
          <strong>{node.name}</strong>
          <span>{node.key}</span>
        </div>
        <div className="my-metrics-node-meta">
          <strong>{node.current_value || "No value"}</strong>
          {node.current_value_as_of ? <small>{formatMetricFreshness(node.current_value_as_of)}</small> : null}
          <span>{node.domains.join(", ") || "No Domain"}</span>
        </div>
        <em className={node.writable_by_principal ? "metric-access-state can-write" : "metric-access-state read-only"}>
          {node.writable_by_principal ? "Read/write" : "Read only"}
        </em>
      </div>
      {node.children.length > 0 ? (
        <div className="my-metrics-tree-children">
          {node.children.map((child) => (
            <MetricTreeNode key={child.metric_id} node={child} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function MetricListCard({ metric }: { metric: MetricListItem }) {
  return (
    <article className="my-metrics-row">
      <div>
        <strong>{metric.name}</strong>
        <span>{metric.key}</span>
      </div>
      <div className="metric-value">
        <strong>{metric.current_value || "No value"}</strong>
        <small>{metric.value_type}{metric.current_value_as_of ? ` · ${formatMetricFreshness(metric.current_value_as_of)}` : ""}</small>
      </div>
      <div className="my-metrics-card-meta">
        <span>{metric.domains.join(", ") || "No Domain"}</span>
        <span>Owners: {metric.owner_emails.join(", ") || "none"}</span>
        {metric.last_update_reason ? <span>Reason: {metric.last_update_reason}</span> : null}
      </div>
      <div className="my-metrics-paths">
        {metric.metric_sets.map((set) => (
          <span key={`${metric.id}-${set.id}-${set.path.join("/")}`}>
            {set.level} · {set.name} · {set.path.join(" / ")}
          </span>
        ))}
      </div>
      {metric.definition_text ? (
        <details className="my-metrics-definition">
          <summary>Definition</summary>
          <p>{metric.definition_text}</p>
        </details>
      ) : null}
      <em className={metric.writable_by_principal ? "metric-access-state can-write" : "metric-access-state read-only"}>
        {metric.writable_by_principal ? "Read/write" : "Read only"}
      </em>
    </article>
  );
}

function formatMetricFreshness(value: string): string {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return value;
  return new Date(parsed).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function SectionTitle({ detail, icon, title }: { detail?: string; icon: ReactNode; title: string }) {
  return (
    <div className="metrics-section-title">
      {icon}
      <div>
        <strong>{title}</strong>
        {detail ? <span>{detail}</span> : null}
      </div>
    </div>
  );
}
