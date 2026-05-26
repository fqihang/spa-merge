import {
  Fingerprint,
  FolderTree,
  History,
  KeyRound,
  ListTree,
  Loader2,
  Plus,
  Save,
  TableProperties,
  Trash2
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  createMetric,
  createMetricAccessKey,
  createMetricSet,
  deleteMetric,
  deleteMetricSet,
  loadMetricAuditLog,
  loadMetricAccessKeys,
  loadMetricOrganization,
  loadMetricSetTree,
  loadMetricSets,
  loadMetricUpdates,
  loadMetrics,
  revokeMetricAccessKey,
  saveMetricSetItems,
  updateMetric,
  updateMetricSet,
  updateMetricValue
} from "../../api";
import type {
  Metric,
  MetricAccessKey,
  MetricAccessKeyScope,
  MetricDomain,
  MetricInput,
  MetricOrganization,
  MetricSet,
  MetricSetItemInput,
  MetricSetTree,
  MetricUpdate,
  MetricValueType
} from "../../types";
import type { Translator } from "../../i18n";

type MetricsWorkspaceProps = {
  t: Translator;
};

type MetricsTab = "sets" | "values" | "keys" | "audit";

type MetricDraft = {
  key: string;
  name: string;
  definition_text: string;
  definition_sql: string;
  value_type: MetricValueType;
  unit: string;
  currency_code: string;
  current_value: string;
  current_value_raw: string;
  current_value_as_of: string;
  domainsText: string;
  readAclText: string;
  writeAclText: string;
};

type SaveRequirement = {
  label: string;
  status: "ok" | "missing";
  detail: string;
};

const defaultActorEmail = "qihang.feng@shopee.com";
const metricValueTypes: MetricValueType[] = ["number", "percent", "string", "compact_number", "currency"];
const keyScopes: MetricAccessKeyScope[] = ["metric:read", "metric:write", "metric_set:read", "metric_set:write", "org:read"];

export function MetricsWorkspace({ t }: MetricsWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<MetricsTab>("sets");
  const [actorEmail, setActorEmail] = useState(defaultActorEmail);
  const [organization, setOrganization] = useState<MetricOrganization>({ product_lines: [], domains: [] });
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [metricSets, setMetricSets] = useState<MetricSet[]>([]);
  const [selectedProductLine, setSelectedProductLine] = useState("ShopeePay");
  const [selectedSetId, setSelectedSetId] = useState<string | undefined>();
  const [tree, setTree] = useState<MetricSetTree | undefined>();
  const [draftItems, setDraftItems] = useState<MetricSetItemInput[]>([]);
  const [selectedMetricId, setSelectedMetricId] = useState<string | undefined>();
  const [metricUpdates, setMetricUpdates] = useState<MetricUpdate[]>([]);
  const [auditLog, setAuditLog] = useState<MetricUpdate[]>([]);
  const [accessKeys, setAccessKeys] = useState<MetricAccessKey[]>([]);
  const [newMetric, setNewMetric] = useState<MetricDraft>(() => emptyMetricDraft());
  const [metricDraft, setMetricDraft] = useState<MetricDraft>(() => emptyMetricDraft());
  const [newMetricSet, setNewMetricSet] = useState({ name: "", owner: selectedProductLine, adminEmails: defaultActorEmail });
  const [showSetCreate, setShowSetCreate] = useState(false);
  const [showSetMetricCreate, setShowSetMetricCreate] = useState(false);
  const [showKeyCreate, setShowKeyCreate] = useState(false);
  const [existingMetricToAdd, setExistingMetricToAdd] = useState("");
  const [pendingCreateLevel, setPendingCreateLevel] = useState<MetricSetItemInput["level"]>("L1");
  const [pendingCreateParentMetricId, setPendingCreateParentMetricId] = useState("");
  const [confirmDeleteMetricId, setConfirmDeleteMetricId] = useState<string | undefined>();
  const [confirmDeleteMetricSetId, setConfirmDeleteMetricSetId] = useState<string | undefined>();
  const [newKey, setNewKey] = useState({
    email: defaultActorEmail,
    name: "Codex Metrics Read Key",
    publicKey: "ssh-ed25519 paste-your-public-key-here user@example.com",
    scopes: ["metric:read", "metric_set:read"] as MetricAccessKeyScope[]
  });
  const [valueUpdate, setValueUpdate] = useState({ value: "", raw: "", asOf: "", reason: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const productLineMetrics = useMemo(
    () => metrics.filter((metric) => metric.product_line_key === selectedProductLine && metric.status !== "archived"),
    [metrics, selectedProductLine]
  );
  const productLineSets = useMemo(
    () => metricSets.filter((set) => set.product_line_key === selectedProductLine && set.status !== "archived"),
    [metricSets, selectedProductLine]
  );
  const productLineDomains = useMemo(
    () => organization.domains.filter((domain) => domain.product_line_key === selectedProductLine),
    [organization.domains, selectedProductLine]
  );
  const selectedMetric = metrics.find((metric) => metric.id === selectedMetricId);
  const metricsById = useMemo(() => new Map(metrics.map((metric) => [metric.id, metric])), [metrics]);
  const treeMetricIds = useMemo(() => new Set(draftItems.map((item) => item.metric_id)), [draftItems]);
  const selectedTreeItem = draftItems.find((item) => item.metric_id === selectedMetricId);
  const selectedMetricPath = selectedMetric ? metricPathForItem(selectedTreeItem, draftItems, metricsById) : "";
  const selectedMetricCanWrite = selectedMetric ? metricCanWrite(selectedMetric, actorEmail) : false;
  const saveRequirements = selectedMetric
    ? metricSaveRequirements(metricDraft, selectedTreeItem)
    : [{ label: "Select a Metric", status: "missing", detail: "Select a Metric Set row before editing Metric Meta." } satisfies SaveRequirement];

  async function refresh() {
    setLoading(true);
    setError(undefined);
    try {
      const [nextOrg, nextMetrics, nextSets, nextKeys, nextAuditLog] = await Promise.all([
        loadMetricOrganization(),
        loadMetrics({}, actorEmail),
        loadMetricSets({}, actorEmail),
        loadMetricAccessKeys({ include_revoked: true }),
        loadMetricAuditLog(actorEmail)
      ]);
      setOrganization(nextOrg);
      setMetrics(nextMetrics);
      setMetricSets(nextSets);
      setAccessKeys(nextKeys);
      setAuditLog(nextAuditLog);
      const productLine = nextOrg.product_lines.find((line) => line.key === selectedProductLine)?.key ?? nextOrg.product_lines[0]?.key ?? "ShopeePay";
      setSelectedProductLine(productLine);
      const setsForProduct = nextSets.filter((set) => set.product_line_key === productLine && set.status !== "archived");
      const nextSelectedSet = setsForProduct.find((set) => set.id === selectedSetId)?.id ?? setsForProduct[0]?.id;
      setSelectedSetId(nextSelectedSet);
      setSelectedMetricId((current) => current ?? nextMetrics.find((metric) => metric.product_line_key === productLine)?.id);
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Failed to load metrics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    setNewMetricSet((current) => ({ ...current, owner: current.owner || selectedProductLine }));
  }, [selectedProductLine]);

  useEffect(() => {
    const nextSet = productLineSets.find((set) => set.id === selectedSetId)?.id ?? productLineSets[0]?.id;
    if (nextSet !== selectedSetId) setSelectedSetId(nextSet);
  }, [productLineSets, selectedSetId]);

  useEffect(() => {
    if (!selectedSetId) {
      setTree(undefined);
      setDraftItems([]);
      return;
    }
    void loadMetricSetTree(selectedSetId, actorEmail)
      .then((nextTree) => {
        setTree(nextTree);
        setDraftItems(
          nextTree.items.map((item) => ({
            id: item.id,
            metric_id: item.metric_id,
            level: item.level,
            parent_metric_id: item.parent_metric_id,
            sort_order: item.sort_order,
            display_name_override: item.display_name_override,
            rollup_note: item.rollup_note
          }))
        );
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Failed to load metric set."));
  }, [actorEmail, selectedSetId]);

  useEffect(() => {
    if (!selectedMetric) {
      setMetricDraft(emptyMetricDraft());
      setMetricUpdates([]);
      return;
    }
    setMetricDraft(metricToDraft(selectedMetric));
    setValueUpdate({
      value: selectedMetric.current_value,
      raw: selectedMetric.current_value_raw,
      asOf: selectedMetric.current_value_as_of,
      reason: ""
    });
    void loadMetricUpdates(selectedMetric.id, actorEmail)
      .then(setMetricUpdates)
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Failed to load metric history."));
  }, [actorEmail, selectedMetric?.id]);

  async function submitNewMetric(addToSet = false) {
    setSaving(true);
    setError(undefined);
    try {
      const metric = await createMetric(draftToMetricInput(newMetric, selectedProductLine, actorEmail), actorEmail);
      setNewMetric(emptyMetricDraft());
      await refresh();
      setSelectedMetricId(metric.id);
      if (addToSet && selectedSetId) {
        setDraftItems((current) => [
          ...current,
          {
            metric_id: metric.id,
            level: pendingCreateLevel,
            sort_order: current.length + 1,
            parent_metric_id: pendingCreateLevel === "L1" ? "" : pendingCreateParentMetricId,
            rollup_note: ""
          }
        ]);
        setPendingCreateLevel("L1");
        setPendingCreateParentMetricId("");
        setShowSetMetricCreate(false);
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Create metric failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitMetricSave() {
    if (!selectedMetric) return;
    setSaving(true);
    setError(undefined);
    try {
      const updated = await updateMetric(selectedMetric.id, { ...draftToMetricPatch(metricDraft), actor_email: actorEmail, reason: "Metric detail saved" }, actorEmail);
      setSelectedMetricId(updated.id);
      await refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Save metric failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitValueUpdate() {
    if (!selectedMetric) return;
    setSaving(true);
    setError(undefined);
    try {
      await updateMetricValue(
        selectedMetric.id,
        {
          current_value: valueUpdate.value,
          current_value_raw: valueUpdate.raw,
          current_value_as_of: valueUpdate.asOf,
          reason: valueUpdate.reason || "Manual value update",
          actor_email: actorEmail,
          source: "ui"
        },
        actorEmail
      );
      await refresh();
      setMetricUpdates(await loadMetricUpdates(selectedMetric.id, actorEmail));
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Update value failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitNewMetricSet() {
    setSaving(true);
    setError(undefined);
    try {
      const key = metricSetKeyFromName(newMetricSet.name);
      const set = await createMetricSet(
        {
          product_line_key: newMetricSet.owner || selectedProductLine,
          key,
          name: newMetricSet.name,
          description: "",
          admin_emails: splitList(newMetricSet.adminEmails),
          actor_email: actorEmail
        },
        actorEmail
      );
      setNewMetricSet({ name: "", owner: selectedProductLine, adminEmails: actorEmail });
      setShowSetCreate(false);
      setSelectedSetId(set.id);
      await refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Create metric set failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitMetricSetSave() {
    if (!tree) return;
    setSaving(true);
    setError(undefined);
    try {
      await updateMetricSet(
        tree.metric_set.id,
        {
          key: tree.metric_set.key,
          name: tree.metric_set.name,
          description: tree.metric_set.description,
          admin_emails: tree.metric_set.admin_emails,
          actor_email: actorEmail
        },
        actorEmail
      );
      const nextTree = await saveMetricSetItems(tree.metric_set.id, draftItems, actorEmail);
      setTree(nextTree);
      setDraftItems(
        nextTree.items.map((item) => ({
          id: item.id,
          metric_id: item.metric_id,
          level: item.level,
          parent_metric_id: item.parent_metric_id,
          sort_order: item.sort_order,
          display_name_override: item.display_name_override,
          rollup_note: item.rollup_note
        }))
      );
      await refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Save metric set failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitMetricDelete() {
    if (!selectedMetric || confirmDeleteMetricId !== selectedMetric.id) return;
    setSaving(true);
    setError(undefined);
    try {
      await deleteMetric(selectedMetric.id, actorEmail);
      setConfirmDeleteMetricId(undefined);
      setSelectedMetricId(productLineMetrics.find((metric) => metric.id !== selectedMetric.id)?.id);
      setMetricUpdates([]);
      await refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Delete metric failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitMetricSetDelete() {
    if (!tree || confirmDeleteMetricSetId !== tree.metric_set.id) return;
    setSaving(true);
    setError(undefined);
    try {
      await deleteMetricSet(tree.metric_set.id, actorEmail);
      setConfirmDeleteMetricSetId(undefined);
      setSelectedSetId(productLineSets.find((set) => set.id !== tree.metric_set.id)?.id);
      setTree(undefined);
      setDraftItems([]);
      await refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Delete metric set failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitAccessKey() {
    setSaving(true);
    setError(undefined);
    try {
      await createMetricAccessKey({
        email: newKey.email,
        name: newKey.name,
        public_key: newKey.publicKey,
        scopes: newKey.scopes
      });
      setAccessKeys(await loadMetricAccessKeys({ include_revoked: true }));
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Create access key failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitRevokeKey(key: MetricAccessKey) {
    setSaving(true);
    setError(undefined);
    try {
      await revokeMetricAccessKey(key.id);
      setAccessKeys(await loadMetricAccessKeys({ include_revoked: true }));
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Revoke access key failed.");
    } finally {
      setSaving(false);
    }
  }

  function updateDraftItem(index: number, patch: Partial<MetricSetItemInput>) {
    setDraftItems((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  }

  function addExistingMetricToSet() {
    if (!existingMetricToAdd || treeMetricIds.has(existingMetricToAdd)) return;
    setDraftItems((current) => [
      ...current,
      { metric_id: existingMetricToAdd, level: "L1", parent_metric_id: "", sort_order: current.length + 1, rollup_note: "" }
    ]);
    setExistingMetricToAdd("");
  }

  function createDraftMetricAtLevel(level: MetricSetItemInput["level"]) {
    setShowSetMetricCreate(true);
    setNewMetric(emptyMetricDraft());
    setPendingCreateLevel(level);
    setPendingCreateParentMetricId("");
  }

  function createChildDraftMetric() {
    if (!selectedTreeItem) return;
    const nextLevel = selectedTreeItem.level === "L1" ? "L2" : "L3";
    setShowSetMetricCreate(true);
    setNewMetric(emptyMetricDraft());
    setPendingCreateLevel(nextLevel);
    setPendingCreateParentMetricId(selectedTreeItem.metric_id);
  }

  const activeKeys = accessKeys.filter((key) => !key.revoked_at);
  const revokedKeys = accessKeys.filter((key) => key.revoked_at);

  return (
    <section className="metrics-workspace" aria-label={t("view.metrics.title")}>
      <header className="metrics-hero">
        <div>
          <span className="type-pill type-verification">Metric Set Admin</span>
          <h2>Metrics Management</h2>
          <p>Maintain Metric Sets, L1/L2/L3 definitions, associated Domains, read/write people, Access Keys, and auditable value updates.</p>
        </div>
        <div className="metrics-context">
          <label>
            <span>Product line</span>
            <select value={selectedProductLine} onChange={(event) => setSelectedProductLine(event.target.value)}>
              {organization.product_lines.map((line) => (
                <option key={line.key} value={line.key}>
                  {line.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Actor email</span>
            <input value={actorEmail} onChange={(event) => setActorEmail(event.target.value)} />
          </label>
        </div>
      </header>

      <div className="metrics-tabs" role="tablist" aria-label="Metrics sections">
        <button className={activeTab === "sets" ? "workspace-tab active" : "workspace-tab"} type="button" onClick={() => setActiveTab("sets")}>
          <TableProperties size={16} />
          <span>Metric Sets</span>
        </button>
        <button className={activeTab === "values" ? "workspace-tab active" : "workspace-tab"} type="button" onClick={() => setActiveTab("values")}>
          <ListTree size={16} />
          <span>Metric View</span>
        </button>
        <button className={activeTab === "keys" ? "workspace-tab active" : "workspace-tab"} type="button" onClick={() => setActiveTab("keys")}>
          <KeyRound size={16} />
          <span>Access Keys</span>
        </button>
        <button className={activeTab === "audit" ? "workspace-tab active" : "workspace-tab"} type="button" onClick={() => setActiveTab("audit")}>
          <History size={16} />
          <span>Audit Log</span>
        </button>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      {loading ? (
        <div className="loading-panel">
          <Loader2 className="spin" size={18} />
          <span>Loading metrics product...</span>
        </div>
      ) : activeTab === "sets" ? (
        <>
          <div className="metrics-a2-grid">
            <aside className="metrics-set-selector" aria-label="Metric Set selector">
              <SectionTitle icon={<FolderTree size={18} />} title="Metric Sets" detail={`${productLineSets.length} sets`} />
              <div className="metric-set-list">
                {productLineSets.map((set) => (
                  <button
                    className={selectedSetId === set.id ? "metric-set-card active" : "metric-set-card"}
                    key={set.id}
                    type="button"
                    onClick={() => setSelectedSetId(set.id)}
                  >
                    <strong>{set.name}</strong>
                    <span>{set.key}</span>
                    <small>Admins: {set.admin_emails.join(", ") || "none"}</small>
                  </button>
                ))}
              </div>
              <button className="metrics-compact-action" type="button" onClick={() => setShowSetCreate(true)}>
                <Plus size={15} />
                <span>New Metric Set</span>
              </button>
              <button
                className="metrics-compact-action danger"
                disabled={saving || !tree}
                type="button"
                onClick={() => tree && setConfirmDeleteMetricSetId(tree.metric_set.id)}
              >
                <Trash2 size={15} />
                <span>Delete Metric Set</span>
              </button>
              {confirmDeleteMetricSetId ? (
                <div className="metrics-confirm-box compact" role="alertdialog" aria-label="Confirm delete metric set">
                  <strong>Delete this Metric Set?</strong>
                  <p>This will archive this Metric Set and write audit rows for affected metrics.</p>
                  <div className="metrics-confirm-actions">
                    <button className="mini-button" type="button" onClick={() => setConfirmDeleteMetricSetId(undefined)}>
                      Cancel
                    </button>
                    <button className="mini-button danger" disabled={saving} type="button" onClick={() => void submitMetricSetDelete()}>
                      Confirm delete
                    </button>
                  </div>
                </div>
              ) : null}
            </aside>
            <main className="metrics-structure-panel" aria-label="Metric Set Structure">
              <div className="metrics-panel-head">
                <div>
                  <span className="panel-kicker">Metric Set Structure</span>
                  <h3>{tree?.metric_set.name ?? "Select a Metric Set"}</h3>
                  <p>L1 / L2 / L3 hierarchy only. Values live in Metric View.</p>
                </div>
                <div className="metrics-toolbar-actions">
                  <button className="mini-button" type="button" onClick={() => createDraftMetricAtLevel("L1")}>
                    <Plus size={15} />
                    <span>L1</span>
                  </button>
                  <button className="mini-button" disabled={!selectedTreeItem} type="button" onClick={createChildDraftMetric}>
                    <Plus size={15} />
                    <span>Child</span>
                  </button>
                  <button className="primary-button" disabled={saving || !tree} type="button" onClick={submitMetricSetSave}>
                    <Save size={16} />
                    <span>Save hierarchy</span>
                  </button>
                </div>
              </div>

              {tree ? (
                <>
                  <div className="metric-set-toolbar">
                    <div className="metrics-add-existing">
                      <select value={existingMetricToAdd} onChange={(event) => setExistingMetricToAdd(event.target.value)}>
                        <option value="">Select existing metric</option>
                        {productLineMetrics
                          .filter((metric) => !treeMetricIds.has(metric.id))
                          .map((metric) => (
                            <option key={metric.id} value={metric.id}>
                              {metric.name} ({metric.key})
                            </option>
                          ))}
                      </select>
                      <button className="mini-button" type="button" onClick={addExistingMetricToSet}>
                        <Plus size={15} />
                        <span>Add existing</span>
                      </button>
                    </div>
                    <span className="metric-table-count">{draftItems.length} metrics</span>
                  </div>
                  {showSetMetricCreate ? (
                    <MetricCreatePanel
                      domains={productLineDomains}
                      draft={newMetric}
                      disabled={saving}
                      title={`Create ${pendingCreateLevel} metric`}
                      onChange={setNewMetric}
                      onSubmit={() => void submitNewMetric(true)}
                    />
                  ) : null}
                  <div className="metric-tree-header">
                    <span>Hierarchy</span>
                    <span>Domains</span>
                    <span>Permissions</span>
                    <span>Status</span>
                  </div>
                  <div className="metric-tree-list">
                    {draftItems.map((item, index) => {
                      const metric = metricsById.get(item.metric_id);
                      const parentOptions = draftItems
                        .map((candidate) => metricsById.get(candidate.metric_id))
                        .filter((candidate): candidate is Metric => candidate !== undefined && candidate.id !== item.metric_id);
                      return (
                        <div className={`metric-tree-item level-${item.level}`} key={`${item.id ?? item.metric_id}-${index}`}>
                          <button
                            className={selectedMetricId === item.metric_id ? `metric-tree-row active level-${item.level}` : `metric-tree-row level-${item.level}`}
                            type="button"
                            onClick={() => setSelectedMetricId(metric?.id)}
                          >
                            <span className="metric-tree-name">
                              <strong>
                                <span className="metric-level-pill">{item.level}</span>
                                {metric?.name ?? "Missing metric"}
                              </strong>
                              <small>{metric?.key ?? item.metric_id}</small>
                            </span>
                            <span className="metric-tree-domains">{metric ? domainSummary(metric, productLineDomains) : "No Domain"}</span>
                            <span className="metric-tree-permissions">{metric ? permissionSummary(metric) : "0 read / 0 write"}</span>
                            <span className={`metric-tree-status ${metricStatusKind(metric, item)}`}>{metricStatusLabel(metric, item)}</span>
                          </button>
                          {selectedMetricId === item.metric_id ? (
                            <div className="metric-tree-controls">
                              <label>
                                <span>Level</span>
                                <select value={item.level} onChange={(event) => updateDraftItem(index, { level: event.target.value as MetricSetItemInput["level"] })}>
                                  <option value="L1">L1</option>
                                  <option value="L2">L2</option>
                                  <option value="L3">L3</option>
                                </select>
                              </label>
                              <label>
                                <span>Parent</span>
                                <select
                                  value={item.parent_metric_id ?? ""}
                                  onChange={(event) => updateDraftItem(index, { parent_metric_id: event.target.value })}
                                  disabled={item.level === "L1"}
                                >
                                  <option value="">None</option>
                                  {parentOptions.map((option) => (
                                    <option key={option.id} value={option.id}>
                                      {option.name}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                <span>Order</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={item.sort_order ?? index + 1}
                                  onChange={(event) => updateDraftItem(index, { sort_order: Number(event.target.value) })}
                                />
                              </label>
                              <button className="icon-button" type="button" title="Remove from set" onClick={() => setDraftItems((current) => current.filter((_, i) => i !== index))}>
                                <Trash2 size={15} />
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <FolderTree size={28} />
                  <span>No Metric Set selected</span>
                </div>
              )}
            </main>
            <aside className="metrics-meta-drawer" aria-label="Metric Meta Drawer">
              <div className="metrics-panel-head">
                <div>
                  <span className="panel-kicker">Metric Meta Drawer</span>
                  <h3>{selectedMetric?.name ?? "Select a metric"}</h3>
                  <p>{selectedMetricPath || "Choose a metric from the hierarchy tree."}</p>
                  {selectedMetric ? (
                    <div className={selectedMetricCanWrite ? "metric-access-state can-write" : "metric-access-state read-only"}>
                      {selectedMetricCanWrite ? "Can edit" : "Read only"}
                    </div>
                  ) : null}
                </div>
              </div>
              {selectedMetric ? (
                <>
                  <MetricDraftForm
                    disabled={saving || !selectedMetricCanWrite}
                    domains={productLineDomains}
                    draft={metricDraft}
                    mode="meta"
                    onChange={setMetricDraft}
                  />
                  <MetricSaveReadiness requirements={saveRequirements} />
                  <div className="metrics-drawer-actions">
                    <button
                      className="mini-button danger"
                      disabled={saving || !selectedMetricCanWrite}
                      type="button"
                      onClick={() => setConfirmDeleteMetricId(selectedMetric.id)}
                    >
                      <Trash2 size={15} />
                      <span>Delete metric</span>
                    </button>
                    <button
                      className="primary-button"
                      disabled={saving || !selectedMetricCanWrite || saveRequirements.some((requirement) => requirement.status === "missing")}
                      type="button"
                      onClick={submitMetricSave}
                    >
                      <Save size={16} />
                      <span>Save metric</span>
                    </button>
                  </div>
                  {confirmDeleteMetricId ? (
                    <div className="metrics-confirm-box" role="alertdialog" aria-label="Confirm delete metric">
                      <strong>Delete this metric?</strong>
                      <p>This will archive the metric and create an Audit Log entry.</p>
                      <div className="metrics-confirm-actions">
                        <button className="mini-button" type="button" onClick={() => setConfirmDeleteMetricId(undefined)}>
                          Cancel
                        </button>
                        <button className="mini-button danger" disabled={saving} type="button" onClick={() => void submitMetricDelete()}>
                          Confirm delete
                        </button>
                      </div>
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="empty-state">
                  <ListTree size={28} />
                  <span>Select a metric to edit meta</span>
                </div>
              )}
            </aside>
          </div>
          {showSetCreate ? (
            <div className="metrics-modal-backdrop">
              <div className="metrics-modal" role="dialog" aria-modal="true" aria-label="New Metric Set">
                <div className="metrics-panel-head">
                  <div>
                    <span className="panel-kicker">Metric Set</span>
                    <h3>New Metric Set</h3>
                    <p>Create a named set before editing hierarchy.</p>
                  </div>
                </div>
                <label>
                  <span>Metric Set name</span>
                  <input
                    aria-label="Metric Set name"
                    value={newMetricSet.name}
                    onChange={(event) => setNewMetricSet({ ...newMetricSet, name: event.target.value })}
                  />
                </label>
                <label>
                  <span>Owner</span>
                  <select aria-label="Owner" value={newMetricSet.owner} onChange={(event) => setNewMetricSet({ ...newMetricSet, owner: event.target.value })}>
                    {organization.product_lines.map((line) => (
                      <option key={line.key} value={line.key}>
                        {line.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Admin emails</span>
                  <input
                    aria-label="Admin emails"
                    value={newMetricSet.adminEmails}
                    onChange={(event) => setNewMetricSet({ ...newMetricSet, adminEmails: event.target.value })}
                  />
                </label>
                <div className="metrics-drawer-actions">
                  <button className="mini-button" type="button" onClick={() => setShowSetCreate(false)}>
                    Cancel
                  </button>
                  <button
                    className="primary-button"
                    disabled={saving || !newMetricSet.name.trim() || splitList(newMetricSet.adminEmails).length === 0}
                    type="button"
                    onClick={submitNewMetricSet}
                  >
                    Create Metric Set
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : activeTab === "values" ? (
        <div className="metrics-grid registry-grid">
          <aside className="metrics-side-panel">
            <SectionTitle icon={<ListTree size={18} />} title="Metric View" detail={`${productLineMetrics.length} readable metrics`} />
            <div className="metric-registry-list">
              {productLineMetrics.map((metric) => (
                <button
                  className={selectedMetricId === metric.id ? "metric-registry-row active" : "metric-registry-row"}
                  key={metric.id}
                  type="button"
                  onClick={() => setSelectedMetricId(metric.id)}
                >
                  <strong>{metric.name}</strong>
                  <span>{metric.key}</span>
                  <small>{metric.current_value || "No value"}</small>
                </button>
              ))}
            </div>
          </aside>
          <main className="metrics-main-panel">
            {selectedMetric ? (
              <div className="metric-detail-layout">
                <div className="metric-detail-editor">
                  <div className="metrics-panel-head">
                    <div>
                      <span className="panel-kicker">Metric View</span>
                      <h3>{selectedMetric.name}</h3>
                      <p>{selectedMetric.key}</p>
                    </div>
                  </div>
                  <div className="value-update-panel">
                    <SectionTitle icon={<History size={18} />} title="Update current value" detail="Creates a MetricUpdate" />
                    <div className={selectedMetricCanWrite ? "metric-access-state can-write" : "metric-access-state read-only"}>
                      {selectedMetricCanWrite ? "Can edit" : "Read only"}
                    </div>
                    <div className="metrics-form-grid">
                      <label>
                        <span>Display value</span>
                        <input disabled={!selectedMetricCanWrite} value={valueUpdate.value} onChange={(event) => setValueUpdate({ ...valueUpdate, value: event.target.value })} />
                      </label>
                      <label>
                        <span>Raw value</span>
                        <input disabled={!selectedMetricCanWrite} value={valueUpdate.raw} onChange={(event) => setValueUpdate({ ...valueUpdate, raw: event.target.value })} />
                      </label>
                      <label>
                        <span>As of</span>
                        <input disabled={!selectedMetricCanWrite} value={valueUpdate.asOf} onChange={(event) => setValueUpdate({ ...valueUpdate, asOf: event.target.value })} />
                      </label>
                      <label>
                        <span>Reason</span>
                        <input disabled={!selectedMetricCanWrite} value={valueUpdate.reason} onChange={(event) => setValueUpdate({ ...valueUpdate, reason: event.target.value })} />
                      </label>
                    </div>
                    <button className="mini-button" disabled={saving || !valueUpdate.value || !selectedMetricCanWrite} type="button" onClick={submitValueUpdate}>
                      <Save size={15} />
                      <span>Save value update</span>
                    </button>
                  </div>
                </div>
                <aside className="metric-history-panel">
                  <SectionTitle icon={<History size={18} />} title="Metric Updates" detail={`${metricUpdates.length} records`} />
                  <div className="metric-update-list">
                    {metricUpdates.map((update) => (
                      <div className="metric-update-card" key={update.id}>
                        <div>
                          <strong>{update.update_type}</strong>
                          <time>{formatShort(update.changed_at)}</time>
                        </div>
                        <span>{update.actor_email}</span>
                        <p>{update.reason || "No reason"}</p>
                        {update.actor_key_fingerprint ? <small>{update.actor_key_fingerprint}</small> : null}
                      </div>
                    ))}
                  </div>
                </aside>
              </div>
            ) : (
              <div className="empty-state">
                <ListTree size={28} />
                <span>Select a metric</span>
              </div>
            )}
          </main>
        </div>
      ) : activeTab === "keys" ? (
        <div className="metrics-grid keys-grid">
          <main className="metrics-main-panel">
            <div className="metrics-panel-head">
              <div>
                <span className="panel-kicker">Metrics / Access Keys</span>
                <h3>Access Keys</h3>
                <p>Keys prove identity and scope. Metric Meta ACL still decides read and write permission.</p>
              </div>
              <button className="primary-button" type="button" onClick={() => setShowKeyCreate((current) => !current)}>
                <Plus size={16} />
                <span>{showKeyCreate ? "Hide form" : "New Access Key"}</span>
              </button>
            </div>
            {showKeyCreate ? (
              <div className="metrics-create-panel">
                <strong>Register SSH-like key</strong>
                <input value={newKey.email} onChange={(event) => setNewKey({ ...newKey, email: event.target.value })} placeholder="email" />
                <input value={newKey.name} onChange={(event) => setNewKey({ ...newKey, name: event.target.value })} placeholder="key name" />
                <textarea value={newKey.publicKey} onChange={(event) => setNewKey({ ...newKey, publicKey: event.target.value })} />
                <div className="scope-grid">
                  {keyScopes.map((scope) => (
                    <label className="checkbox-field" key={scope}>
                      <input
                        type="checkbox"
                        checked={newKey.scopes.includes(scope)}
                        onChange={(event) => {
                          const scopes = event.target.checked ? [...newKey.scopes, scope] : newKey.scopes.filter((item) => item !== scope);
                          setNewKey({ ...newKey, scopes });
                        }}
                      />
                      <span>{scope}</span>
                    </label>
                  ))}
                </div>
                <button className="primary-button" disabled={saving || !newKey.email || !newKey.publicKey} type="button" onClick={submitAccessKey}>
                  <Fingerprint size={16} />
                  <span>Register key</span>
                </button>
              </div>
            ) : null}
            <SectionTitle icon={<KeyRound size={18} />} title="Authentication keys" detail={`${activeKeys.length} active`} />
            <div className="access-key-list">
              {[...activeKeys, ...revokedKeys].map((key) => (
                <div className={key.revoked_at ? "access-key-card revoked" : "access-key-card"} key={key.id}>
                  <div>
                    <strong>{key.name}</strong>
                    <span>{key.email}</span>
                  </div>
                  <code>{key.fingerprint}</code>
                  <p>{key.scopes.join(", ")}</p>
                  <small>{key.revoked_at ? `Revoked ${formatShort(key.revoked_at)}` : `Added ${formatShort(key.created_at)} · Last used ${formatShort(key.last_used_at)}`}</small>
                  {!key.revoked_at ? (
                    <button className="mini-button" disabled={saving} type="button" onClick={() => void submitRevokeKey(key)}>
                      <Trash2 size={15} />
                      <span>Revoke</span>
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </main>
        </div>
      ) : (
        <div className="metrics-audit-surface" aria-label="Metric Audit Log">
          <div className="metrics-panel-head">
            <div>
              <span className="panel-kicker">Metrics / Audit Log</span>
              <h3>Recent metric actions</h3>
              <p>Shows who updated which metric, when, and from which source. Before and after values are intentionally hidden.</p>
            </div>
          </div>
          <div className="metric-audit-table">
            <div className="metric-audit-header">
              <span>Time</span>
              <span>Metric</span>
              <span>Actor</span>
              <span>Source</span>
              <span>Action</span>
              <span>Reason</span>
            </div>
            {auditLog.map((entry) => {
              const metric = metricsById.get(entry.metric_id);
              return (
                <div className="metric-audit-row" key={entry.id}>
                  <span>{formatShort(entry.changed_at)}</span>
                  <strong>{metric?.name ?? entry.metric_id}</strong>
                  <span>{entry.actor_email}</span>
                  <span>{entry.source}</span>
                  <span>{entry.update_type}</span>
                  <span>{entry.reason || "No reason"}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function MetricCreatePanel({
  domains,
  draft,
  disabled,
  title,
  onChange,
  onSubmit
}: {
  domains: MetricDomain[];
  draft: MetricDraft;
  disabled: boolean;
  title: string;
  onChange: (draft: MetricDraft) => void;
  onSubmit: () => void;
}) {
  return (
    <div className="metrics-create-panel">
      <strong>{title}</strong>
      <MetricDraftForm compact domains={domains} draft={draft} onChange={onChange} />
      <button className="primary-button" disabled={disabled || !draft.key || !draft.name} type="button" onClick={onSubmit}>
        <Plus size={16} />
        <span>Create metric</span>
      </button>
    </div>
  );
}

function MetricDraftForm({
  compact,
  disabled,
  domains,
  draft,
  mode = "full",
  onChange
}: {
  compact?: boolean;
  disabled?: boolean;
  domains: MetricDomain[];
  draft: MetricDraft;
  mode?: "full" | "meta";
  onChange: (draft: MetricDraft) => void;
}) {
  const showValueFields = mode !== "meta" && !compact;
  return (
    <div className={compact ? "metrics-form-grid compact" : "metrics-form-grid"}>
      <label>
        <span>Key</span>
        <input disabled={disabled} value={draft.key} onChange={(event) => onChange({ ...draft, key: event.target.value })} />
      </label>
      <label>
        <span>Name</span>
        <input disabled={disabled} value={draft.name} onChange={(event) => onChange({ ...draft, name: event.target.value })} />
      </label>
      <label>
        <span>Value type</span>
        <select disabled={disabled} value={draft.value_type} onChange={(event) => onChange({ ...draft, value_type: event.target.value as MetricValueType })}>
          {metricValueTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      {showValueFields ? (
        <>
          <label>
            <span>Current value</span>
            <input disabled={disabled} value={draft.current_value} onChange={(event) => onChange({ ...draft, current_value: event.target.value })} />
          </label>
          <label>
            <span>Raw value</span>
            <input disabled={disabled} value={draft.current_value_raw} onChange={(event) => onChange({ ...draft, current_value_raw: event.target.value })} />
          </label>
          <label>
            <span>As of</span>
            <input disabled={disabled} value={draft.current_value_as_of} onChange={(event) => onChange({ ...draft, current_value_as_of: event.target.value })} />
          </label>
          <label>
            <span>Unit</span>
            <input disabled={disabled} value={draft.unit} onChange={(event) => onChange({ ...draft, unit: event.target.value })} />
          </label>
          <label>
            <span>Currency</span>
            <input disabled={disabled} value={draft.currency_code} onChange={(event) => onChange({ ...draft, currency_code: event.target.value })} />
          </label>
        </>
      ) : null}
      <label className="wide-field">
        <span>Associated Domains</span>
        <input
          disabled={disabled}
          list="metric-domain-options"
          placeholder={domains.map((domain) => domain.key).join(", ")}
          value={draft.domainsText}
          onChange={(event) => onChange({ ...draft, domainsText: event.target.value })}
        />
      </label>
      <datalist id="metric-domain-options">
        {domains.map((domain) => (
          <option key={domain.id} value={domain.key} />
        ))}
      </datalist>
      {!compact ? (
        <>
          <label className="wide-field">
            <span>Read-only people</span>
            <input disabled={disabled} value={draft.readAclText} onChange={(event) => onChange({ ...draft, readAclText: event.target.value })} />
          </label>
          <label className="wide-field">
            <span>Read-write people</span>
            <input disabled={disabled} value={draft.writeAclText} onChange={(event) => onChange({ ...draft, writeAclText: event.target.value })} />
          </label>
          <label className="wide-field">
            <span>Natural-language definition</span>
            <textarea disabled={disabled} value={draft.definition_text} onChange={(event) => onChange({ ...draft, definition_text: event.target.value })} />
          </label>
          <label className="wide-field">
            <span>SQL definition</span>
            <textarea disabled={disabled} value={draft.definition_sql} onChange={(event) => onChange({ ...draft, definition_sql: event.target.value })} />
          </label>
        </>
      ) : null}
    </div>
  );
}

function MetricSaveReadiness({ requirements }: { requirements: SaveRequirement[] }) {
  return (
    <section className="metric-save-readiness" aria-label="Save readiness">
      <strong>Save readiness</strong>
      <div className="requirements-list">
        {requirements.map((requirement) => (
          <div className={`requirement-row ${requirement.status}`} key={requirement.label}>
            <strong>{requirement.label}</strong>
            <span>{requirement.detail}</span>
          </div>
        ))}
      </div>
    </section>
  );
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

function emptyMetricDraft(): MetricDraft {
  return {
    key: "",
    name: "",
    definition_text: "",
    definition_sql: "",
    value_type: "number",
    unit: "",
    currency_code: "",
    current_value: "",
    current_value_raw: "",
    current_value_as_of: "",
    domainsText: "",
    readAclText: defaultActorEmail,
    writeAclText: defaultActorEmail
  };
}

function metricToDraft(metric: Metric): MetricDraft {
  return {
    key: metric.key,
    name: metric.name,
    definition_text: metric.definition_text,
    definition_sql: metric.definition_sql,
    value_type: metric.value_type,
    unit: metric.unit,
    currency_code: metric.currency_code,
    current_value: metric.current_value,
    current_value_raw: metric.current_value_raw,
    current_value_as_of: metric.current_value_as_of,
    domainsText: metric.domains.join(", "),
    readAclText: metric.read_acl.join(", "),
    writeAclText: metric.write_acl.join(", ")
  };
}

function draftToMetricInput(draft: MetricDraft, productLineKey: string, actorEmail: string): MetricInput {
  return {
    product_line_key: productLineKey,
    key: draft.key,
    name: draft.name,
    definition_text: draft.definition_text,
    definition_sql: draft.definition_sql,
    value_type: draft.value_type,
    unit: draft.unit,
    currency_code: draft.currency_code,
    current_value: draft.current_value,
    current_value_raw: draft.current_value_raw,
    current_value_as_of: draft.current_value_as_of,
    domains: splitList(draft.domainsText),
    read_acl: splitList(draft.readAclText),
    write_acl: splitList(draft.writeAclText),
    actor_email: actorEmail,
    reason: "Created from Metrics workspace"
  };
}

function draftToMetricPatch(draft: MetricDraft) {
  return {
    key: draft.key,
    name: draft.name,
    definition_text: draft.definition_text,
    definition_sql: draft.definition_sql,
    value_type: draft.value_type,
    unit: draft.unit,
    currency_code: draft.currency_code,
    current_value: draft.current_value,
    current_value_raw: draft.current_value_raw,
    current_value_as_of: draft.current_value_as_of,
    domains: splitList(draft.domainsText),
    read_acl: splitList(draft.readAclText),
    write_acl: splitList(draft.writeAclText)
  };
}

function metricPathForItem(item: MetricSetItemInput | undefined, items: MetricSetItemInput[], metricsById: Map<string, Metric>): string {
  if (!item) return "";
  const names = [metricsById.get(item.metric_id)?.name ?? item.metric_id];
  let parentId = item.parent_metric_id;
  while (parentId) {
    const parentItem = items.find((candidate) => candidate.metric_id === parentId);
    if (!parentItem) break;
    names.unshift(metricsById.get(parentItem.metric_id)?.name ?? parentItem.metric_id);
    parentId = parentItem.parent_metric_id;
  }
  return names.join(" / ");
}

function domainSummary(metric: Metric, domains: MetricDomain[]): string {
  if (metric.domains.length === 0) return "No Domain";
  const names = new Map(domains.map((domain) => [domain.key, domain.name]));
  return metric.domains.map((domainKey) => names.get(domainKey) ?? domainKey).join(", ");
}

function permissionSummary(metric: Metric): string {
  return `${metric.read_acl.length} read / ${metric.write_acl.length} write`;
}

function metricStatusKind(metric: Metric | undefined, item: MetricSetItemInput): "ready" | "warning" | "invalid" {
  if (!metric) return "invalid";
  if (metric.write_acl.length === 0) return "invalid";
  if (metric.domains.length === 0) return "warning";
  if (item.level !== "L1" && !item.parent_metric_id) return "invalid";
  return "ready";
}

function metricStatusLabel(metric: Metric | undefined, item: MetricSetItemInput): string {
  const kind = metricStatusKind(metric, item);
  if (kind === "ready") return "Ready";
  if (!metric) return "Missing";
  if (metric.write_acl.length === 0) return "Invalid ACL";
  if (metric.domains.length === 0) return "Needs Domain";
  return "Invalid hierarchy";
}

function metricCanWrite(metric: Metric, actorEmail: string): boolean {
  const normalized = actorEmail.trim().toLowerCase();
  return metric.write_acl.map((email) => email.trim().toLowerCase()).includes(normalized);
}

function metricSetKeyFromName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function metricSaveRequirements(draft: MetricDraft, item: MetricSetItemInput | undefined): SaveRequirement[] {
  const requirements: SaveRequirement[] = [
    {
      label: "Metric name",
      status: draft.name.trim() ? "ok" : "missing",
      detail: draft.name.trim() ? "Name is set." : "Metric name is required."
    },
    {
      label: "Associated Domain",
      status: splitList(draft.domainsText).length > 0 ? "ok" : "missing",
      detail: splitList(draft.domainsText).length > 0 ? "At least one configured Domain is selected." : "Choose at least one configured Domain."
    },
    {
      label: "Read-write people",
      status: splitList(draft.writeAclText).length > 0 ? "ok" : "missing",
      detail: splitList(draft.writeAclText).length > 0 ? "At least one writable email is set." : "Add at least one email with write permission."
    }
  ];
  if (!item) {
    return [...requirements, { label: "Hierarchy placement", status: "missing", detail: "Select a Metric Set row." }];
  }
  if (item.level === "L1") {
    return [...requirements, { label: "Hierarchy placement", status: "ok", detail: "Valid L1 row." }];
  }
  if (item.level === "L2") {
    return [
      ...requirements,
      {
        label: "Hierarchy placement",
        status: item.parent_metric_id ? "ok" : "missing",
        detail: item.parent_metric_id ? "Valid L2 row under L1." : "L2 requires a parent L1."
      }
    ];
  }
  return [
    ...requirements,
    {
      label: "Hierarchy placement",
      status: item.parent_metric_id ? "ok" : "missing",
      detail: item.parent_metric_id ? "Valid L3 row under L2." : "L3 requires a parent L2."
    }
  ];
}

function splitList(value: string): string[] {
  return value
    .split(/[,，\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatShort(value: string): string {
  if (!value) return "never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
