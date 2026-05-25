import type Database from "better-sqlite3";
import { MemoryStore } from "../src/core/db";
import type { Metric, MetricInput, MetricSetItemInput, MetricValueType } from "../src/shared/types";

process.env.SPA_SKIP_METRIC_DEMO_SEED = "1";

const PRODUCT_LINE = "ShopeePay";
const ADMIN_EMAIL = "qihang.feng@shopee.com";
const METRIC_SET_KEY = "shopeepay-growth-pnl";
const READERS = [ADMIN_EMAIL, "shopeepay-metrics-readers@shopee.com"];

type SourceMetricRow = {
  business_direction: string;
  l1: string;
  l2?: string;
  value_type: MetricValueType;
  domains: string[];
  definition_text: string;
  currency_code?: string;
};

type MetricNode = {
  business_direction: string;
  currency_code?: string;
  definition_text: string;
  domains: string[];
  key: string;
  level: "L1" | "L2";
  name: string;
  parent_key?: string;
  value_type: MetricValueType;
};

type StoreWithDb = MemoryStore & { db: Database.Database };

const appDomains = ["acquire-services", "merchant-services"];
const growthDomains = ["payment-processing", "merchant-services"];
const costDomains = ["payment-processing"];
const pnlDomains = ["payment-processing", "acquire-services"];

const sourceRows: SourceMetricRow[] = [
  source("App Growth", "MAU", "", "compact_number", appDomains, "Monthly active ShopeePay App users."),
  source("App Growth", "MTU", "", "compact_number", appDomains, "Monthly transacting ShopeePay App users."),
  source("App Growth", "App Monthly Installs", "", "compact_number", appDomains, "Monthly completed App installs."),
  source("App Growth", "App MTU/MAU %", "", "percent", appDomains, "Share of App MAU who became monthly transacting users."),
  source("App Growth", "App MTU/SPP MTU %", "", "percent", appDomains, "Share of all ShopeePay MTU who transacted through the App."),
  source("App Growth", "App MAU Retention", "", "percent", appDomains, "Month-over-month App MAU retention."),
  source("App Growth", "App MTU Retention", "", "percent", appDomains, "Month-over-month App MTU retention."),
  source("App Growth", "DAU", "", "compact_number", appDomains, "Daily active ShopeePay App users."),
  source("App Growth", "DTU", "", "compact_number", appDomains, "Daily transacting ShopeePay App users."),
  source("App Growth", "DAU/DTU %", "", "percent", appDomains, "DAU to DTU relationship for App usage."),
  source("App Growth", "DAU/MAU %", "", "percent", appDomains, "Daily active usage depth as DAU divided by MAU."),

  source("Overall Growth", "Overall SPP MTU", "Total MTU", "compact_number", growthDomains, "Total unique ShopeePay monthly transacting users."),
  source("Overall Growth", "Overall SPP MTU", "Off eco P2M MTU", "compact_number", growthDomains, "Monthly transacting users from off-ecosystem P2M payment flows."),
  source("Overall Growth", "Overall SPP MTU", "% of total MTU", "percent", growthDomains, "Off-ecosystem P2M MTU divided by total ShopeePay MTU."),
  source("Overall Growth", "Monee MP Buyer Adoption", "", "percent", growthDomains, "Share of Marketplace buyers adopting Monee as a payment method."),
  source("Overall Growth", "SPL/SPP/SeaBank MP Buyer Adoption", "", "percent", growthDomains, "Share of Marketplace buyers adopting at least one SPL, SPP, or SeaBank payment product."),
  source("Overall Growth", "Monee MP GMV Adoption", "", "percent", growthDomains, "Marketplace GMV share paid through Monee-enabled payment flows."),
  source("Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "Cross sale in % MTU", "percent", growthDomains, "Share of ShopeePay MTU using more than one DFS product."),
  source("Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "SPL TPV Adoption in P2M", "percent", growthDomains, "SPL TPV adoption in P2M payment flows."),
  source("Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "KYC-ed % in MTU", "percent", growthDomains, "Share of MTU who completed KYC."),
  source("Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADT", "number", growthDomains, "Off-ecosystem P2M average daily transactions."),
  source("Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADTPV", "currency", growthDomains, "Off-ecosystem P2M average daily TPV.", "USD"),

  source("Cost Reduction", "Wallet & Overall Cost Optimisation", "Gross Wallet BTF as % of TPV", "percent", costDomains, "Gross wallet bank-transfer fee divided by TPV."),
  source("Cost Reduction", "Wallet & Overall Cost Optimisation", "Net Wallet BTF as % of TPV", "percent", costDomains, "Net wallet bank-transfer fee after rebates divided by TPV."),
  source("Cost Reduction", "Wallet & Overall Cost Optimisation", "Overall Inbound BTF as % of TPV", "percent", costDomains, "All inbound bank-transfer fees divided by TPV."),

  source("ShopeePay PnL Overview", "Revenue", "", "currency", pnlDomains, "ShopeePay recognized revenue for the reporting month.", "USD"),
  source("ShopeePay PnL Overview", "BTF", "", "currency", pnlDomains, "ShopeePay bank-transfer-fee cost for the reporting month.", "USD")
];

function source(
  business_direction: string,
  l1: string,
  l2: string,
  value_type: MetricValueType,
  domains: string[],
  definition_text: string,
  currency_code?: string
): SourceMetricRow {
  return { business_direction, l1, l2: l2 || undefined, value_type, domains, definition_text, currency_code };
}

function slug(input: string): string {
  return input
    .toLowerCase()
    .replace(/%/g, " pct ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildMetricNodes(rows: SourceMetricRow[]): MetricNode[] {
  const nodes: MetricNode[] = [];
  const l1Nodes = new Map<string, MetricNode>();

  for (const row of rows) {
    const l1Key = slug(row.l1);
    const l2 = row.l2?.trim();
    if (!l2) {
      if (!l1Nodes.has(l1Key)) {
        const node: MetricNode = {
          business_direction: row.business_direction,
          currency_code: row.currency_code,
          definition_text: row.definition_text,
          domains: row.domains,
          key: l1Key,
          level: "L1",
          name: row.l1,
          value_type: row.value_type
        };
        l1Nodes.set(l1Key, node);
        nodes.push(node);
      }
      continue;
    }

    if (!l1Nodes.has(l1Key)) {
      const parent: MetricNode = {
        business_direction: row.business_direction,
        definition_text: `Parent L1 metric for ${row.l1}.`,
        domains: row.domains,
        key: l1Key,
        level: "L1",
        name: row.l1,
        value_type: row.value_type
      };
      l1Nodes.set(l1Key, parent);
      nodes.push(parent);
    }

    nodes.push({
      business_direction: row.business_direction,
      currency_code: row.currency_code,
      definition_text: row.definition_text,
      domains: row.domains,
      key: `${l1Key}-${slug(l2)}`,
      level: "L2",
      name: l2,
      parent_key: l1Key,
      value_type: row.value_type
    });
  }

  return nodes;
}

function metricInput(node: MetricNode): MetricInput {
  return {
    product_line_key: PRODUCT_LINE,
    key: node.key,
    name: node.name,
    definition_text: node.definition_text,
    definition_sql: `-- Define SQL口径 for ${node.key}`,
    value_type: node.value_type,
    unit: "",
    currency_code: node.currency_code ?? "",
    current_value: "",
    current_value_raw: "",
    current_value_as_of: "",
    domains: node.domains,
    read_acl: READERS,
    write_acl: [ADMIN_EMAIL],
    status: "active",
    actor_email: ADMIN_EMAIL,
    reason: "Reimported ShopeePay metrics from corrected business direction / L1 / L2 table"
  };
}

function resetProductLineMetrics(store: MemoryStore): { metrics_deleted: number; metric_sets_deleted: number } {
  const db = (store as StoreWithDb).db;
  const metrics = db.prepare("SELECT id FROM metrics WHERE product_line_key = ?").all(PRODUCT_LINE) as Array<{ id: string }>;
  const metricSets = db.prepare("SELECT id FROM metric_sets WHERE product_line_key = ?").all(PRODUCT_LINE) as Array<{ id: string }>;

  const transaction = db.transaction(() => {
    db.prepare("DELETE FROM metric_sets WHERE product_line_key = ?").run(PRODUCT_LINE);
    db.prepare("DELETE FROM metrics WHERE product_line_key = ?").run(PRODUCT_LINE);
  });
  transaction();

  return { metrics_deleted: metrics.length, metric_sets_deleted: metricSets.length };
}

function main(): void {
  const store = new MemoryStore();
  try {
    store.getMetricOrganization();
    const reset = resetProductLineMetrics(store);
    const nodes = buildMetricNodes(sourceRows);
    const created = new Map<string, Metric>();

    for (const metricNode of nodes) {
      const metric = store.createMetric(metricInput(metricNode));
      created.set(metricNode.key, metric);
    }

    const metricSet = store.createMetricSet({
      product_line_key: PRODUCT_LINE,
      key: METRIC_SET_KEY,
      name: "ShopeePay Growth & PnL Metrics",
      description: "Reimported corrected table: business direction is descriptive context, L1 and L2 are the metric hierarchy, L3 is intentionally blank.",
      admin_emails: [ADMIN_EMAIL],
      actor_email: ADMIN_EMAIL
    });

    const items: MetricSetItemInput[] = nodes.map((metricNode, index) => {
      const metric = created.get(metricNode.key);
      if (!metric) throw new Error(`Missing imported metric: ${metricNode.key}`);
      const parent = metricNode.parent_key ? created.get(metricNode.parent_key) : undefined;
      if (metricNode.parent_key && !parent) throw new Error(`Missing parent metric: ${metricNode.parent_key}`);
      return {
        metric_id: metric.id,
        level: metricNode.level,
        parent_metric_id: parent?.id ?? "",
        sort_order: index + 1,
        rollup_note: metricNode.business_direction
      };
    });

    const tree = store.saveMetricSetItems(metricSet.id, items, ADMIN_EMAIL);
    console.log(
      JSON.stringify(
        {
          ...reset,
          metric_set: tree.metric_set.name,
          product_line: tree.metric_set.product_line_key,
          admin_emails: tree.metric_set.admin_emails,
          source_rows: sourceRows.length,
          metrics_imported: created.size,
          hierarchy_items: tree.items.length,
          l3_imported: 0
        },
        null,
        2
      )
    );
  } finally {
    store.close();
  }
}

main();
