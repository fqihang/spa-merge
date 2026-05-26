import type {
  Metric,
  MetricFilters,
  MetricListItem,
  MetricListResponse,
  MetricListTreeNode,
  MetricSet,
  MetricSetItem,
  MetricSetTree
} from "./metrics-api";
import type { MetricSshPrincipal } from "./metric-ssh-auth";

export function createMetricsListResponse(input: {
  principal: MetricSshPrincipal;
  metrics: Metric[];
  metricSets: MetricSet[];
  metricSetTrees: MetricSetTree[];
  filters?: MetricFilters;
}): MetricListResponse {
  const activeMetricSets = new Set(
    input.metricSets
      .filter((set) => set.status === "active")
      .filter((set) => !input.filters?.product_line_key || set.product_line_key === input.filters.product_line_key)
      .map((set) => set.id)
  );
  const readableMetrics = input.metrics
    .filter((metric) => metric.status === "active")
    .filter((metric) => !input.filters?.product_line_key || metric.product_line_key === input.filters.product_line_key)
    .filter((metric) => metricCanRead(metric, input.principal.email));
  const readableIds = new Set(readableMetrics.map((metric) => metric.id));
  const activeTrees = input.metricSetTrees.filter((tree) => activeMetricSets.has(tree.metric_set.id));
  const paths = buildMetricSetPaths(activeTrees, readableIds);

  return {
    principal: {
      email: input.principal.email,
      key_fingerprint: input.principal.keyFingerprint,
      scopes: input.principal.scopes
    },
    metrics: readableMetrics.map((metric) => toMetricListItem(metric, input.principal.email, paths.get(metric.id) ?? [])),
    metric_set_trees: activeTrees
      .map((tree) => ({
        id: tree.metric_set.id,
        name: tree.metric_set.name,
        nodes: buildTreeNodes(tree, readableIds, input.principal.email)
      }))
      .filter((tree) => tree.nodes.length > 0),
    warnings: []
  };
}

function toMetricListItem(metric: Metric, email: string, metric_sets: MetricListItem["metric_sets"]): MetricListItem {
  return {
    id: metric.id,
    key: metric.key,
    name: metric.name,
    product_line_key: metric.product_line_key,
    value_type: metric.value_type,
    current_value: metric.current_value,
    current_value_as_of: metric.current_value_as_of || metric.updated_at,
    updated_at: metric.updated_at,
    definition_text: metric.definition_text,
    last_update_reason: (metric as Metric & { last_update_reason?: string }).last_update_reason,
    detail_target: { product_line_key: metric.product_line_key, metric_id: metric.id },
    domains: metric.domains,
    owner_emails: metric.write_acl,
    readable_by_principal: true,
    writable_by_principal: metricCanWrite(metric, email),
    metric_sets
  };
}

function buildMetricSetPaths(trees: MetricSetTree[], readableIds: Set<string>): Map<string, MetricListItem["metric_sets"]> {
  const result = new Map<string, MetricListItem["metric_sets"]>();
  for (const tree of trees) {
    const metricsById = new Map(tree.metrics.map((metric) => [metric.id, metric]));
    const itemsByMetricId = new Map(tree.items.map((item) => [item.metric_id, item]));
    for (const item of tree.items) {
      if (!readableIds.has(item.metric_id)) continue;
      const path = pathForItem(item, itemsByMetricId, metricsById, readableIds);
      if (path.length === 0) continue;
      const entries = result.get(item.metric_id) ?? [];
      entries.push({ id: tree.metric_set.id, name: tree.metric_set.name, level: item.level, path });
      result.set(item.metric_id, entries);
    }
  }
  return result;
}

function buildTreeNodes(tree: MetricSetTree, readableIds: Set<string>, email: string): MetricListTreeNode[] {
  const metricsById = new Map(tree.metrics.map((metric) => [metric.id, metric]));
  const itemsByMetricId = new Map(tree.items.map((item) => [item.metric_id, item]));
  const childItems = new Map<string, MetricSetItem[]>();
  for (const item of tree.items) {
    if (!readableIds.has(item.metric_id)) continue;
    const parent = readableParentForItem(item, itemsByMetricId, readableIds);
    childItems.set(parent, [...(childItems.get(parent) ?? []), item]);
  }

  const toNode = (item: MetricSetItem): MetricListTreeNode | undefined => {
    const metric = metricsById.get(item.metric_id);
    if (!metric || metric.status === "archived") return undefined;
    return {
      level: item.level,
      metric_id: metric.id,
      key: metric.key,
      name: item.display_name_override || metric.name,
      current_value: metric.current_value,
      current_value_as_of: metric.current_value_as_of || metric.updated_at,
      value_type: metric.value_type,
      domains: metric.domains,
      writable_by_principal: metricCanWrite(metric, email),
      children: (childItems.get(item.metric_id) ?? []).sort(sortItems).map(toNode).filter(isNode)
    };
  };

  return (childItems.get("") ?? []).sort(sortItems).map(toNode).filter(isNode);
}

function readableParentForItem(item: MetricSetItem, itemsByMetricId: Map<string, MetricSetItem>, readableIds: Set<string>): string {
  const parentMetricId = item.parent_metric_id || "";
  if (!parentMetricId || !readableIds.has(parentMetricId)) return "";
  return itemsByMetricId.has(parentMetricId) ? parentMetricId : "";
}

function pathForItem(
  item: MetricSetItem,
  itemsByMetricId: Map<string, MetricSetItem>,
  metricsById: Map<string, Metric>,
  readableIds: Set<string>
): string[] {
  const path: string[] = [];
  const seen = new Set<string>();
  let current: MetricSetItem | undefined = item;
  while (current && !seen.has(current.metric_id)) {
    if (!readableIds.has(current.metric_id)) return [];
    seen.add(current.metric_id);
    const metric = metricsById.get(current.metric_id);
    path.unshift(current.display_name_override || metric?.name || current.metric_id);
    if (!current.parent_metric_id || !readableIds.has(current.parent_metric_id)) break;
    current = itemsByMetricId.get(current.parent_metric_id);
  }
  return path;
}

function metricCanRead(metric: Metric, email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const readAcl = metric.read_acl.map((item) => item.trim().toLowerCase()).filter(Boolean);
  const writeAcl = metric.write_acl.map((item) => item.trim().toLowerCase()).filter(Boolean);
  return readAcl.length === 0 || readAcl.includes(normalized) || writeAcl.includes(normalized);
}

function metricCanWrite(metric: Metric, email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return metric.write_acl.map((item) => item.trim().toLowerCase()).includes(normalized);
}

function sortItems(left: MetricSetItem, right: MetricSetItem): number {
  return left.sort_order - right.sort_order || left.metric_id.localeCompare(right.metric_id);
}

function isNode(value: MetricListTreeNode | undefined): value is MetricListTreeNode {
  return value !== undefined;
}
