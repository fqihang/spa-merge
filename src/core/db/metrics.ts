import Database from "better-sqlite3";
import { createHash, randomUUID } from "node:crypto";
import type {
  Metric,
  MetricAccessKey,
  MetricAccessKeyFilters,
  MetricAccessKeyInput,
  MetricAccessPrincipal,
  MetricAccessKeyScope,
  MetricDomain,
  MetricFilters,
  MetricInput,
  MetricOrganization,
  MetricPatch,
  MetricProductLine,
  MetricSet,
  MetricSetFilters,
  MetricSetInput,
  MetricSetItem,
  MetricSetItemInput,
  MetricSetItemLevel,
  MetricSetPatch,
  MetricSetTree,
  MetricStatus,
  MetricUpdate,
  MetricUpdateSource,
  MetricUpdateType,
  MetricValueType,
  MetricValueUpdateInput
} from "../../shared/types";
import {
  metricAccessKeyScopes,
  metricSetItemLevels,
  metricSetStatuses,
  metricStatuses,
  metricUpdateSources,
  metricUpdateTypes,
  metricValueTypes
} from "../../shared/types";
import { normalizeMetricEmailList } from "../metrics-permission-policy";
import { parseJsonObject, parseStringArray } from "./helpers";

const DEFAULT_ACTOR = "qihang.feng@shopee.com";
const DEFAULT_PRODUCT_LINE = "ShopeePay";
let seedInProgress = false;

type MetricRow = Omit<Metric, "domains" | "read_acl" | "write_acl"> & {
  domains_json: string;
  read_acl_json: string;
  write_acl_json: string;
};

type MetricSetRow = Omit<MetricSet, "admin_emails"> & { admin_emails_json: string };

type MetricUpdateRow = Omit<MetricUpdate, "before" | "after"> & {
  before_json: string;
  after_json: string;
};

type MetricAccessKeyRow = Omit<MetricAccessKey, "scopes"> & { scopes_json: string };

type MetricSetItemRow = Omit<MetricSetItem, "metric">;

type MetricUpdateInsert = {
  metric_id: string;
  update_type: MetricUpdateType;
  actor_email: string;
  actor_key_fingerprint?: string;
  changed_at: string;
  before: Record<string, unknown> | Metric | MetricSetItemInput;
  after: Record<string, unknown> | Metric | MetricSetItemInput;
  reason?: string;
  source?: MetricUpdateSource;
};

export function listMetricOrganization(db: Database.Database): MetricOrganization {
  seedMetricOrganization(db);
  return {
    product_lines: db.prepare("SELECT * FROM metric_product_lines ORDER BY name ASC").all() as MetricProductLine[],
    domains: db.prepare("SELECT * FROM metric_domains ORDER BY product_line_key ASC, name ASC").all() as MetricDomain[]
  };
}

export function listMetrics(db: Database.Database, filters: MetricFilters = {}): Metric[] {
  seedMetricOrganization(db);
  const conditions: string[] = [];
  const params: Record<string, unknown> = {
    limit: Math.min(Math.max(filters.limit ?? 500, 1), 1000)
  };

  if (filters.product_line_key?.trim()) {
    conditions.push("product_line_key = @product_line_key");
    params.product_line_key = normalizeKey(filters.product_line_key);
  }
  if (filters.status?.trim()) {
    conditions.push("status = @status");
    params.status = normalizeMetricStatus(filters.status);
  }
  if (filters.domain?.trim()) {
    conditions.push("domains_json LIKE @domain");
    params.domain = `%${normalizeKey(filters.domain)}%`;
  }
  if (filters.q?.trim()) {
    conditions.push("(lower(name) LIKE @q OR lower(key) LIKE @q OR lower(definition_text) LIKE @q)");
    params.q = `%${filters.q.trim().toLocaleLowerCase()}%`;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  return (db.prepare(`SELECT * FROM metrics ${where} ORDER BY updated_at DESC, name ASC LIMIT @limit`).all(params) as MetricRow[]).map(
    hydrateMetric
  );
}

export function getMetric(db: Database.Database, id: string): Metric | undefined {
  const row = db.prepare("SELECT * FROM metrics WHERE id = ?").get(id) as MetricRow | undefined;
  return row ? hydrateMetric(row) : undefined;
}

export function createMetric(db: Database.Database, input: MetricInput): Metric {
  seedMetricOrganization(db);
  const productLineKey = normalizeKey(input.product_line_key || DEFAULT_PRODUCT_LINE);
  ensureProductLineExists(db, productLineKey);
  const key = normalizeMetricKey(input.key);
  if (!key) throw new Error("metric key is required");
  if (!input.name?.trim()) throw new Error("metric name is required");
  const duplicate = db
    .prepare("SELECT id FROM metrics WHERE product_line_key = ? AND lower(key) = lower(?)")
    .get(productLineKey, key) as { id: string } | undefined;
  if (duplicate) throw new Error(`metric already exists: ${key}`);

  const now = new Date().toISOString();
  const actor = normalizeEmail(input.actor_email) || DEFAULT_ACTOR;
  const metric: Metric = {
    id: randomUUID(),
    product_line_key: productLineKey,
    key,
    name: input.name.trim(),
    definition_text: input.definition_text?.trim() ?? "",
    definition_sql: input.definition_sql?.trim() ?? "",
    value_type: normalizeMetricValueType(input.value_type),
    unit: input.unit?.trim() ?? "",
    currency_code: input.currency_code?.trim() ?? "",
    current_value: input.current_value?.trim() ?? "",
    current_value_raw: input.current_value_raw?.trim() ?? "",
    current_value_as_of: input.current_value_as_of?.trim() ?? "",
    domains: normalizeStringList(input.domains ?? []),
    read_acl: normalizeEmails(input.read_acl ?? []),
    write_acl: normalizeEmails(input.write_acl ?? []),
    status: normalizeMetricStatus(input.status),
    created_by: actor,
    created_at: now,
    updated_by: actor,
    updated_at: now
  };
  validateMetricGovernance(db, metric);

  const transaction = db.transaction(() => {
    insertMetricRow(db, metric);
    insertMetricUpdate(db, {
      metric_id: metric.id,
      update_type: "definition",
      actor_email: actor,
      actor_key_fingerprint: input.actor_key_fingerprint,
      changed_at: now,
      before: {},
      after: metric,
      reason: input.reason?.trim() || "Metric created",
      source: input.source ?? "ui"
    });
  });
  transaction();
  return getMetric(db, metric.id) as Metric;
}

export function updateMetric(db: Database.Database, id: string, patch: MetricPatch): Metric {
  const existing = getMetric(db, id);
  if (!existing) throw new Error(`metric not found: ${id}`);
  const actor = normalizeEmail(patch.actor_email) || DEFAULT_ACTOR;
  const next: Metric = {
    ...existing,
    key: patch.key === undefined ? existing.key : normalizeMetricKey(patch.key),
    name: patch.name === undefined ? existing.name : patch.name.trim(),
    definition_text: patch.definition_text === undefined ? existing.definition_text : patch.definition_text.trim(),
    definition_sql: patch.definition_sql === undefined ? existing.definition_sql : patch.definition_sql.trim(),
    value_type: normalizeMetricValueType(patch.value_type ?? existing.value_type),
    unit: patch.unit === undefined ? existing.unit : patch.unit.trim(),
    currency_code: patch.currency_code === undefined ? existing.currency_code : patch.currency_code.trim(),
    current_value: patch.current_value === undefined ? existing.current_value : patch.current_value.trim(),
    current_value_raw: patch.current_value_raw === undefined ? existing.current_value_raw : patch.current_value_raw.trim(),
    current_value_as_of: patch.current_value_as_of === undefined ? existing.current_value_as_of : patch.current_value_as_of.trim(),
    domains: patch.domains === undefined ? existing.domains : normalizeStringList(patch.domains),
    read_acl: patch.read_acl === undefined ? existing.read_acl : normalizeEmails(patch.read_acl),
    write_acl: patch.write_acl === undefined ? existing.write_acl : normalizeEmails(patch.write_acl),
    status: normalizeMetricStatus(patch.status ?? existing.status),
    updated_by: actor,
    updated_at: new Date().toISOString()
  };
  if (!next.key) throw new Error("metric key is required");
  if (!next.name) throw new Error("metric name is required");
  validateMetricGovernance(db, next);
  const duplicate = db
    .prepare("SELECT id FROM metrics WHERE product_line_key = ? AND lower(key) = lower(?) AND id != ?")
    .get(existing.product_line_key, next.key, id) as { id: string } | undefined;
  if (duplicate) throw new Error(`metric already exists: ${next.key}`);

  const updateType = inferMetricPatchUpdateType(existing, next);
  const transaction = db.transaction(() => {
    updateMetricRow(db, next);
    insertMetricUpdate(db, {
      metric_id: next.id,
      update_type: updateType,
      actor_email: actor,
      actor_key_fingerprint: patch.actor_key_fingerprint,
      changed_at: next.updated_at,
      before: existing,
      after: next,
      reason: patch.reason?.trim() || `${updateType} updated`,
      source: patch.source ?? "ui"
    });
  });
  transaction();
  return getMetric(db, id) as Metric;
}

export function updateMetricValue(db: Database.Database, id: string, input: MetricValueUpdateInput): Metric {
  const existing = getMetric(db, id);
  if (!existing) throw new Error(`metric not found: ${id}`);
  const actor = normalizeEmail(input.actor_email) || DEFAULT_ACTOR;
  const now = new Date().toISOString();
  const next: Metric = {
    ...existing,
    current_value: input.current_value.trim(),
    current_value_raw: input.current_value_raw?.trim() ?? existing.current_value_raw,
    current_value_as_of: input.current_value_as_of?.trim() || now,
    updated_by: actor,
    updated_at: now
  };
  const source = normalizeMetricUpdateSource(input.source);
  const transaction = db.transaction(() => {
    updateMetricRow(db, next);
    insertMetricUpdate(db, {
      metric_id: next.id,
      update_type: "value",
      actor_email: actor,
      actor_key_fingerprint: input.actor_key_fingerprint,
      changed_at: now,
      before: {
        current_value: existing.current_value,
        current_value_raw: existing.current_value_raw,
        current_value_as_of: existing.current_value_as_of
      },
      after: {
        current_value: next.current_value,
        current_value_raw: next.current_value_raw,
        current_value_as_of: next.current_value_as_of
      },
      reason: input.reason?.trim() || "Value updated",
      source
    });
  });
  transaction();
  return getMetric(db, id) as Metric;
}

export function archiveMetric(
  db: Database.Database,
  id: string,
  actorEmail = DEFAULT_ACTOR,
  reason = "Metric archived",
  actorKeyFingerprint = "",
  source: MetricUpdateSource = "ui"
): Metric {
  const existing = getMetric(db, id);
  if (!existing) throw new Error(`metric not found: ${id}`);
  if (existing.status === "archived") return existing;
  return updateMetric(db, id, {
    status: "archived",
    actor_email: actorEmail,
    actor_key_fingerprint: actorKeyFingerprint,
    reason,
    source
  });
}

export function listMetricUpdates(db: Database.Database, metricId: string): MetricUpdate[] {
  return (
    db
      .prepare("SELECT * FROM metric_updates WHERE metric_id = ? ORDER BY changed_at DESC")
      .all(metricId) as MetricUpdateRow[]
  ).map(hydrateMetricUpdate);
}

export function listMetricAuditLog(db: Database.Database, limit = 200): MetricUpdate[] {
  const boundedLimit = Math.min(Math.max(Number(limit) || 200, 1), 1000);
  return (
    db.prepare("SELECT * FROM metric_updates ORDER BY changed_at DESC LIMIT ?").all(boundedLimit) as MetricUpdateRow[]
  ).map(hydrateMetricUpdate);
}

export function listMetricSets(db: Database.Database, filters: MetricSetFilters = {}): MetricSet[] {
  seedMetricOrganization(db);
  const conditions: string[] = [];
  const params: Record<string, unknown> = {};
  if (filters.product_line_key?.trim()) {
    conditions.push("product_line_key = @product_line_key");
    params.product_line_key = normalizeKey(filters.product_line_key);
  }
  if (filters.status?.trim()) {
    conditions.push("status = @status");
    params.status = metricSetStatuses.includes(filters.status) ? filters.status : "active";
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  return (db.prepare(`SELECT * FROM metric_sets ${where} ORDER BY updated_at DESC, name ASC`).all(params) as MetricSetRow[]).map(
    hydrateMetricSet
  );
}

export function getMetricSetTree(db: Database.Database, id: string): MetricSetTree | undefined {
  const setRow = db.prepare("SELECT * FROM metric_sets WHERE id = ?").get(id) as MetricSetRow | undefined;
  if (!setRow) return undefined;
  const metricSet = hydrateMetricSet(setRow);
  const itemRows = db
    .prepare("SELECT * FROM metric_set_items WHERE metric_set_id = ? ORDER BY sort_order ASC, created_at ASC")
    .all(id) as MetricSetItemRow[];
  const items = itemRows.map(hydrateMetricSetItem);
  const itemMetricIds = new Set(items.map((item) => item.metric_id));
  const metrics = listMetrics(db, { product_line_key: metricSet.product_line_key, status: "active", limit: 1000 }).filter((metric) =>
    itemMetricIds.has(metric.id)
  );
  const metricsById = new Map(metrics.map((metric) => [metric.id, metric]));
  return {
    metric_set: metricSet,
    items: items.map((item) => ({ ...item, metric: metricsById.get(item.metric_id) })),
    metrics
  };
}

export function createMetricSet(db: Database.Database, input: MetricSetInput): MetricSet {
  seedMetricOrganization(db);
  const productLineKey = normalizeKey(input.product_line_key || DEFAULT_PRODUCT_LINE);
  ensureProductLineExists(db, productLineKey);
  const key = normalizeMetricKey(input.key);
  if (!key) throw new Error("metric set key is required");
  if (!input.name?.trim()) throw new Error("metric set name is required");
  const duplicate = db
    .prepare("SELECT id FROM metric_sets WHERE product_line_key = ? AND lower(key) = lower(?)")
    .get(productLineKey, key) as { id: string } | undefined;
  if (duplicate) throw new Error(`metric set already exists: ${key}`);

  const now = new Date().toISOString();
  const actor = normalizeEmail(input.actor_email) || DEFAULT_ACTOR;
  const set: MetricSet = {
    id: randomUUID(),
    product_line_key: productLineKey,
    key,
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    admin_emails: normalizeEmails(input.admin_emails ?? [actor]),
    status: metricSetStatuses.includes(input.status ?? "active") ? (input.status ?? "active") : "active",
    created_by: actor,
    created_at: now,
    updated_by: actor,
    updated_at: now
  };
  db.prepare(
    `INSERT INTO metric_sets (
      id, product_line_key, key, name, description, admin_emails_json, status, created_by, created_at, updated_by, updated_at
    ) VALUES (
      @id, @product_line_key, @key, @name, @description, @admin_emails_json, @status, @created_by, @created_at, @updated_by, @updated_at
    )`
  ).run({ ...set, admin_emails_json: JSON.stringify(set.admin_emails) });
  return listMetricSets(db, { product_line_key: productLineKey }).find((item) => item.id === set.id) as MetricSet;
}

export function updateMetricSet(db: Database.Database, id: string, patch: MetricSetPatch): MetricSet {
  const existing = listMetricSets(db).find((item) => item.id === id);
  if (!existing) throw new Error(`metric set not found: ${id}`);
  const actor = normalizeEmail(patch.actor_email) || DEFAULT_ACTOR;
  const next: MetricSet = {
    ...existing,
    key: patch.key === undefined ? existing.key : normalizeMetricKey(patch.key),
    name: patch.name === undefined ? existing.name : patch.name.trim(),
    description: patch.description === undefined ? existing.description : patch.description.trim(),
    admin_emails: patch.admin_emails === undefined ? existing.admin_emails : normalizeEmails(patch.admin_emails),
    status: metricSetStatuses.includes(patch.status ?? existing.status) ? (patch.status ?? existing.status) : existing.status,
    updated_by: actor,
    updated_at: new Date().toISOString()
  };
  if (!next.key) throw new Error("metric set key is required");
  if (!next.name) throw new Error("metric set name is required");
  const duplicate = db
    .prepare("SELECT id FROM metric_sets WHERE product_line_key = ? AND lower(key) = lower(?) AND id != ?")
    .get(existing.product_line_key, next.key, id) as { id: string } | undefined;
  if (duplicate) throw new Error(`metric set already exists: ${next.key}`);

  db.prepare(
    `UPDATE metric_sets
      SET key = @key,
          name = @name,
          description = @description,
          admin_emails_json = @admin_emails_json,
          status = @status,
          updated_by = @updated_by,
          updated_at = @updated_at
      WHERE id = @id`
  ).run({ ...next, admin_emails_json: JSON.stringify(next.admin_emails) });
  return listMetricSets(db).find((item) => item.id === id) as MetricSet;
}

export function archiveMetricSet(
  db: Database.Database,
  id: string,
  actorEmail = DEFAULT_ACTOR,
  actorKeyFingerprint = "",
  source: MetricUpdateSource = "ui"
): MetricSet {
  const existing = listMetricSets(db).find((item) => item.id === id);
  if (!existing) throw new Error(`metric set not found: ${id}`);
  const actor = normalizeEmail(actorEmail) || DEFAULT_ACTOR;
  const archived = updateMetricSet(db, id, {
    status: "archived",
    actor_email: actor
  });
  const now = new Date().toISOString();
  const items = db.prepare("SELECT * FROM metric_set_items WHERE metric_set_id = ?").all(id) as MetricSetItemRow[];
  const transaction = db.transaction(() => {
    for (const item of items) {
      insertMetricUpdate(db, {
        metric_id: item.metric_id,
        update_type: "status",
        actor_email: actor,
        actor_key_fingerprint: actorKeyFingerprint,
        changed_at: now,
        before: { metric_set_id: id, status: existing.status },
        after: { metric_set_id: id, status: "archived" },
        reason: "Metric set archived",
        source
      });
    }
  });
  transaction();
  return archived;
}

export function saveMetricSetItems(
  db: Database.Database,
  metricSetId: string,
  items: MetricSetItemInput[],
  actorEmail = DEFAULT_ACTOR,
  actorKeyFingerprint = "",
  source: MetricUpdateSource = "ui"
): MetricSetTree {
  const tree = getMetricSetTree(db, metricSetId);
  if (!tree) throw new Error(`metric set not found: ${metricSetId}`);
  const actor = normalizeEmail(actorEmail) || DEFAULT_ACTOR;
  const now = new Date().toISOString();
  const normalized = validateMetricSetItems(db, tree.metric_set, items);
  const beforeItems = tree.items;

  const transaction = db.transaction(() => {
    db.prepare("DELETE FROM metric_set_items WHERE metric_set_id = ?").run(metricSetId);
    const insert = db.prepare(
      `INSERT INTO metric_set_items (
        id, metric_set_id, metric_id, level, parent_metric_id, sort_order, display_name_override, rollup_note, created_at, updated_at
      ) VALUES (
        @id, @metric_set_id, @metric_id, @level, @parent_metric_id, @sort_order, @display_name_override, @rollup_note, @created_at, @updated_at
      )`
    );
    normalized.forEach((item, index) => {
      insert.run({
        id: item.id || randomUUID(),
        metric_set_id: metricSetId,
        metric_id: item.metric_id,
        level: item.level,
        parent_metric_id: item.parent_metric_id ?? "",
        sort_order: item.sort_order ?? index + 1,
        display_name_override: item.display_name_override?.trim() ?? "",
        rollup_note: item.rollup_note?.trim() ?? "",
        created_at: now,
        updated_at: now
      });
    });
    db.prepare("UPDATE metric_sets SET updated_by = ?, updated_at = ? WHERE id = ?").run(actor, now, metricSetId);
    for (const item of normalized) {
      insertMetricUpdate(db, {
        metric_id: item.metric_id,
        update_type: "hierarchy",
        actor_email: actor,
        actor_key_fingerprint: actorKeyFingerprint,
        changed_at: now,
        before: beforeItems.find((before) => before.metric_id === item.metric_id) ?? {},
        after: item,
        reason: "Metric set hierarchy saved",
        source
      });
    }
  });
  transaction();
  return getMetricSetTree(db, metricSetId) as MetricSetTree;
}

export function listMetricAccessKeys(db: Database.Database, filters: MetricAccessKeyFilters = {}): MetricAccessKey[] {
  const conditions: string[] = [];
  const params: Record<string, unknown> = {};
  if (filters.email?.trim()) {
    conditions.push("email = @email");
    params.email = normalizeEmail(filters.email);
  }
  if (!filters.include_revoked) {
    conditions.push("revoked_at = ''");
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  return (db.prepare(`SELECT * FROM metric_access_keys ${where} ORDER BY created_at DESC`).all(params) as MetricAccessKeyRow[]).map(
    hydrateMetricAccessKey
  );
}

export function createMetricAccessKey(db: Database.Database, input: MetricAccessKeyInput): MetricAccessKey {
  const email = normalizeEmail(input.email);
  if (!email) throw new Error("email is required");
  const publicKey = input.public_key.trim();
  if (!publicKey) throw new Error("public key is required");
  const now = new Date().toISOString();
  const key: MetricAccessKey = {
    id: randomUUID(),
    email,
    name: input.name.trim() || "Metric API key",
    public_key: publicKey,
    fingerprint: metricKeyFingerprint(publicKey),
    scopes: normalizeMetricAccessScopes(input.scopes ?? ["metric:read", "metric_set:read"]),
    created_at: now,
    last_used_at: "",
    revoked_at: "",
    expires_at: input.expires_at?.trim() ?? ""
  };
  db.prepare(
    `INSERT INTO metric_access_keys (
      id, email, name, public_key, fingerprint, scopes_json, created_at, last_used_at, revoked_at, expires_at
    ) VALUES (
      @id, @email, @name, @public_key, @fingerprint, @scopes_json, @created_at, @last_used_at, @revoked_at, @expires_at
    )`
  ).run({ ...key, scopes_json: JSON.stringify(key.scopes) });
  return listMetricAccessKeys(db, { email, include_revoked: true }).find((item) => item.id === key.id) as MetricAccessKey;
}

export function revokeMetricAccessKey(db: Database.Database, id: string): MetricAccessKey {
  const existing = listMetricAccessKeys(db, { include_revoked: true }).find((item) => item.id === id);
  if (!existing) throw new Error(`metric access key not found: ${id}`);
  db.prepare("UPDATE metric_access_keys SET revoked_at = ? WHERE id = ?").run(new Date().toISOString(), id);
  return listMetricAccessKeys(db, { include_revoked: true }).find((item) => item.id === id) as MetricAccessKey;
}

export function resolveMetricAccessPrincipal(db: Database.Database, credential: string): MetricAccessPrincipal {
  const fingerprint = normalizeMetricAccessCredential(credential);
  if (!fingerprint) throw new Error("metric access key is required");
  const key = listMetricAccessKeys(db, { include_revoked: true }).find((item) => item.fingerprint === fingerprint);
  if (!key) throw new Error("metric access key not found");
  if (key.revoked_at) throw new Error("metric access key has been revoked");
  if (key.expires_at && Date.parse(key.expires_at) <= Date.now()) throw new Error("metric access key has expired");
  const now = new Date().toISOString();
  db.prepare("UPDATE metric_access_keys SET last_used_at = ? WHERE id = ?").run(now, key.id);
  return {
    email: key.email,
    fingerprint: key.fingerprint,
    key_id: key.id,
    scopes: key.scopes
  };
}

type ShopeePaySeedMetricSourceRow = {
  business_direction: string;
  currency_code?: string;
  definition_text: string;
  domains: string[];
  l1: string;
  l2?: string;
  value_type: MetricValueType;
};

type ShopeePaySeedMetricNode = {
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

const shopeePayAppDomains = ["acquire-services", "merchant-services"];
const shopeePayGrowthDomains = ["payment-processing", "merchant-services"];
const shopeePayCostDomains = ["payment-processing"];
const shopeePayPnlDomains = ["payment-processing", "acquire-services"];

const shopeePaySeedRows: ShopeePaySeedMetricSourceRow[] = [
  shopeePaySeedRow("App Growth", "MAU", "", "compact_number", shopeePayAppDomains, "Monthly active ShopeePay App users."),
  shopeePaySeedRow("App Growth", "MTU", "", "compact_number", shopeePayAppDomains, "Monthly transacting ShopeePay App users."),
  shopeePaySeedRow("App Growth", "App Monthly Installs", "", "compact_number", shopeePayAppDomains, "Monthly completed App installs."),
  shopeePaySeedRow("App Growth", "App MTU/MAU %", "", "percent", shopeePayAppDomains, "Share of App MAU who became monthly transacting users."),
  shopeePaySeedRow("App Growth", "App MTU/SPP MTU %", "", "percent", shopeePayAppDomains, "Share of all ShopeePay MTU who transacted through the App."),
  shopeePaySeedRow("App Growth", "App MAU Retention", "", "percent", shopeePayAppDomains, "Month-over-month App MAU retention."),
  shopeePaySeedRow("App Growth", "App MTU Retention", "", "percent", shopeePayAppDomains, "Month-over-month App MTU retention."),
  shopeePaySeedRow("App Growth", "DAU", "", "compact_number", shopeePayAppDomains, "Daily active ShopeePay App users."),
  shopeePaySeedRow("App Growth", "DTU", "", "compact_number", shopeePayAppDomains, "Daily transacting ShopeePay App users."),
  shopeePaySeedRow("App Growth", "DAU/DTU %", "", "percent", shopeePayAppDomains, "DAU to DTU relationship for App usage."),
  shopeePaySeedRow("App Growth", "DAU/MAU %", "", "percent", shopeePayAppDomains, "Daily active usage depth as DAU divided by MAU."),
  shopeePaySeedRow("Overall Growth", "Overall SPP MTU", "Total MTU", "compact_number", shopeePayGrowthDomains, "Total unique ShopeePay monthly transacting users."),
  shopeePaySeedRow("Overall Growth", "Overall SPP MTU", "Off eco P2M MTU", "compact_number", shopeePayGrowthDomains, "Monthly transacting users from off-ecosystem P2M payment flows."),
  shopeePaySeedRow("Overall Growth", "Overall SPP MTU", "% of total MTU", "percent", shopeePayGrowthDomains, "Off-ecosystem P2M MTU divided by total ShopeePay MTU."),
  shopeePaySeedRow("Overall Growth", "Monee MP Buyer Adoption", "", "percent", shopeePayGrowthDomains, "Share of Marketplace buyers adopting Monee as a payment method."),
  shopeePaySeedRow("Overall Growth", "SPL/SPP/SeaBank MP Buyer Adoption", "", "percent", shopeePayGrowthDomains, "Share of Marketplace buyers adopting at least one SPL, SPP, or SeaBank payment product."),
  shopeePaySeedRow("Overall Growth", "Monee MP GMV Adoption", "", "percent", shopeePayGrowthDomains, "Marketplace GMV share paid through Monee-enabled payment flows."),
  shopeePaySeedRow("Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "Cross sale in % MTU", "percent", shopeePayGrowthDomains, "Share of ShopeePay MTU using more than one DFS product."),
  shopeePaySeedRow("Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "SPL TPV Adoption in P2M", "percent", shopeePayGrowthDomains, "SPL TPV adoption in P2M payment flows."),
  shopeePaySeedRow("Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "KYC-ed % in MTU", "percent", shopeePayGrowthDomains, "Share of MTU who completed KYC."),
  shopeePaySeedRow("Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADT", "number", shopeePayGrowthDomains, "Off-ecosystem P2M average daily transactions."),
  shopeePaySeedRow("Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADTPV", "currency", shopeePayGrowthDomains, "Off-ecosystem P2M average daily TPV.", "USD"),
  shopeePaySeedRow("Cost Reduction", "Wallet & Overall Cost Optimisation", "Gross Wallet BTF as % of TPV", "percent", shopeePayCostDomains, "Gross wallet bank-transfer fee divided by TPV."),
  shopeePaySeedRow("Cost Reduction", "Wallet & Overall Cost Optimisation", "Net Wallet BTF as % of TPV", "percent", shopeePayCostDomains, "Net wallet bank-transfer fee after rebates divided by TPV."),
  shopeePaySeedRow("Cost Reduction", "Wallet & Overall Cost Optimisation", "Overall Inbound BTF as % of TPV", "percent", shopeePayCostDomains, "All inbound bank-transfer fees divided by TPV."),
  shopeePaySeedRow("ShopeePay PnL Overview", "Revenue", "", "currency", shopeePayPnlDomains, "ShopeePay recognized revenue for the reporting month.", "USD"),
  shopeePaySeedRow("ShopeePay PnL Overview", "BTF", "", "currency", shopeePayPnlDomains, "ShopeePay bank-transfer-fee cost for the reporting month.", "USD")
];

function shopeePaySeedRow(
  business_direction: string,
  l1: string,
  l2: string,
  value_type: MetricValueType,
  domains: string[],
  definition_text: string,
  currency_code?: string
): ShopeePaySeedMetricSourceRow {
  return { business_direction, currency_code, definition_text, domains, l1, l2: l2 || undefined, value_type };
}

function buildShopeePaySeedMetricNodes(): ShopeePaySeedMetricNode[] {
  const nodes: ShopeePaySeedMetricNode[] = [];
  const l1Nodes = new Map<string, ShopeePaySeedMetricNode>();
  for (const row of shopeePaySeedRows) {
    const l1Key = metricSeedSlug(row.l1);
    if (!row.l2) {
      if (!l1Nodes.has(l1Key)) {
        const node = shopeePaySeedMetricNode(row, l1Key, "L1", row.l1);
        l1Nodes.set(l1Key, node);
        nodes.push(node);
      }
      continue;
    }
    if (!l1Nodes.has(l1Key)) {
      const parent = shopeePaySeedMetricNode(
        { ...row, definition_text: `Parent L1 metric for ${row.l1}.`, l2: undefined },
        l1Key,
        "L1",
        row.l1
      );
      l1Nodes.set(l1Key, parent);
      nodes.push(parent);
    }
    nodes.push(shopeePaySeedMetricNode(row, `${l1Key}-${metricSeedSlug(row.l2)}`, "L2", row.l2, l1Key));
  }
  return nodes;
}

function shopeePaySeedMetricNode(
  row: ShopeePaySeedMetricSourceRow,
  key: string,
  level: "L1" | "L2",
  name: string,
  parent_key?: string
): ShopeePaySeedMetricNode {
  return {
    business_direction: row.business_direction,
    currency_code: row.currency_code,
    definition_text: row.definition_text,
    domains: row.domains,
    key,
    level,
    name,
    parent_key,
    value_type: row.value_type
  };
}

function shopeePaySeedMetricInput(node: ShopeePaySeedMetricNode): MetricInput {
  return {
    product_line_key: "ShopeePay",
    key: node.key,
    name: node.name,
    definition_text: node.definition_text,
    definition_sql: `-- Define SQL口径 for ${node.key}`,
    value_type: node.value_type,
    currency_code: node.currency_code ?? "",
    domains: node.domains,
    read_acl: [DEFAULT_ACTOR, "shopeepay-metrics-readers@shopee.com"],
    write_acl: [DEFAULT_ACTOR],
    actor_email: DEFAULT_ACTOR,
    reason: "Seeded corrected ShopeePay business direction / L1 / L2 metric set"
  };
}

function metricSeedSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/%/g, " pct ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function seedMetricOrganization(db: Database.Database): void {
  if (seedInProgress) return;
  seedInProgress = true;
  const now = new Date().toISOString();
  try {
    const insertLine = db.prepare(
      `INSERT OR IGNORE INTO metric_product_lines (key, name, super_admin_email, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)`
    );
    insertLine.run("ShopeePay", "ShopeePay", DEFAULT_ACTOR, now, now);
    insertLine.run("DP", "DP", DEFAULT_ACTOR, now, now);

    const insertDomain = db.prepare(
      `INSERT OR IGNORE INTO metric_domains (id, product_line_key, key, name, pic_email, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    insertDomain.run("domain-payment-processing", "ShopeePay", "payment-processing", "Payment Processing", "Jenson@shopee.com", now, now);
    insertDomain.run("domain-acquire-services", "ShopeePay", "acquire-services", "Acquire Services", "Jack@shopee.com", now, now);
    insertDomain.run("domain-merchant-services", "ShopeePay", "merchant-services", "Merchant Services", "Jack@shopee.com", now, now);
    insertDomain.run("domain-promotion", "ShopeePay", "promotion", "Promotion", "zhaoyu@shopee.com", now, now);

    if (process.env.SPA_SKIP_METRIC_DEMO_SEED === "1") return;

    const existingDemoKey = db
      .prepare("SELECT id FROM metric_access_keys WHERE email = ? AND name = ?")
      .get(DEFAULT_ACTOR, "Codex Metrics Read Key") as { id: string } | undefined;
    if (!existingDemoKey) {
      createMetricAccessKey(db, {
        email: DEFAULT_ACTOR,
        name: "Codex Metrics Read Key",
        public_key: "ssh-ed25519 AAAAC3NzaShopeePayMetricsDemo qihang.feng@shopee.com",
        scopes: ["metric:read", "metric_set:read"]
      });
    }

    const existingSet = db
      .prepare("SELECT id FROM metric_sets WHERE product_line_key = ? AND key = ?")
      .get("ShopeePay", "shopeepay-growth-pnl") as { id: string } | undefined;
    if (existingSet) return;

    const seedNodes = buildShopeePaySeedMetricNodes();
    const createdMetrics = new Map<string, Metric>();
    for (const node of seedNodes) {
      createdMetrics.set(node.key, createMetric(db, shopeePaySeedMetricInput(node)));
    }
    const metricSet = createMetricSet(db, {
      product_line_key: "ShopeePay",
      key: "shopeepay-growth-pnl",
      name: "ShopeePay Growth & PnL Metrics",
      description: "Corrected table: business direction is descriptive context, L1 and L2 are the metric hierarchy, and L3 is intentionally blank.",
      admin_emails: [DEFAULT_ACTOR],
      actor_email: DEFAULT_ACTOR
    });
    saveMetricSetItems(
      db,
      metricSet.id,
      seedNodes.map((node, index) => {
        const metric = createdMetrics.get(node.key);
        if (!metric) throw new Error(`seed metric missing: ${node.key}`);
        const parent = node.parent_key ? createdMetrics.get(node.parent_key) : undefined;
        return {
          metric_id: metric.id,
          level: node.level,
          parent_metric_id: parent?.id ?? "",
          sort_order: index + 1,
          rollup_note: node.business_direction
        };
      }),
      DEFAULT_ACTOR
    );
  } finally {
    seedInProgress = false;
  }
}

function insertMetricRow(db: Database.Database, metric: Metric): void {
  db.prepare(
    `INSERT INTO metrics (
      id, product_line_key, key, name, definition_text, definition_sql, value_type, unit, currency_code,
      current_value, current_value_raw, current_value_as_of, domains_json, read_acl_json, write_acl_json,
      status, created_by, created_at, updated_by, updated_at
    ) VALUES (
      @id, @product_line_key, @key, @name, @definition_text, @definition_sql, @value_type, @unit, @currency_code,
      @current_value, @current_value_raw, @current_value_as_of, @domains_json, @read_acl_json, @write_acl_json,
      @status, @created_by, @created_at, @updated_by, @updated_at
    )`
  ).run(metricRowParams(metric));
}

function updateMetricRow(db: Database.Database, metric: Metric): void {
  db.prepare(
    `UPDATE metrics
      SET key = @key,
          name = @name,
          definition_text = @definition_text,
          definition_sql = @definition_sql,
          value_type = @value_type,
          unit = @unit,
          currency_code = @currency_code,
          current_value = @current_value,
          current_value_raw = @current_value_raw,
          current_value_as_of = @current_value_as_of,
          domains_json = @domains_json,
          read_acl_json = @read_acl_json,
          write_acl_json = @write_acl_json,
          status = @status,
          updated_by = @updated_by,
          updated_at = @updated_at
      WHERE id = @id`
  ).run(metricRowParams(metric));
}

function metricRowParams(metric: Metric): Metric & { domains_json: string; read_acl_json: string; write_acl_json: string } {
  return {
    ...metric,
    domains_json: JSON.stringify(metric.domains),
    read_acl_json: JSON.stringify(metric.read_acl),
    write_acl_json: JSON.stringify(metric.write_acl)
  };
}

function insertMetricUpdate(db: Database.Database, input: MetricUpdateInsert): void {
  db.prepare(
    `INSERT INTO metric_updates (
      id, metric_id, update_type, actor_email, actor_key_fingerprint, changed_at, before_json, after_json, reason, source
    ) VALUES (
      @id, @metric_id, @update_type, @actor_email, @actor_key_fingerprint, @changed_at, @before_json, @after_json, @reason, @source
    )`
  ).run({
    id: randomUUID(),
    metric_id: input.metric_id,
    update_type: normalizeMetricUpdateType(input.update_type),
    actor_email: normalizeEmail(input.actor_email) || DEFAULT_ACTOR,
    actor_key_fingerprint: input.actor_key_fingerprint ?? "",
    changed_at: input.changed_at,
    before_json: JSON.stringify(input.before),
    after_json: JSON.stringify(input.after),
    reason: input.reason ?? "",
    source: normalizeMetricUpdateSource(input.source)
  });
}

function validateMetricSetItems(
  db: Database.Database,
  metricSet: MetricSet,
  items: MetricSetItemInput[]
): Array<Required<Omit<MetricSetItemInput, "id">> & { id?: string }> {
  const metricIds = new Set(listMetrics(db, { product_line_key: metricSet.product_line_key, limit: 1000 }).map((metric) => metric.id));
  const normalized = items
    .filter((item) => item.metric_id)
    .map((item, index) => ({
      id: item.id,
      metric_id: item.metric_id,
      level: normalizeMetricSetItemLevel(item.level),
      parent_metric_id: item.parent_metric_id?.trim() ?? "",
      sort_order: item.sort_order ?? index + 1,
      display_name_override: item.display_name_override?.trim() ?? "",
      rollup_note: item.rollup_note?.trim() ?? ""
    }));
  const seen = new Set<string>();
  for (const item of normalized) {
    if (!metricIds.has(item.metric_id)) throw new Error(`metric does not belong to this product line: ${item.metric_id}`);
    if (seen.has(item.metric_id)) throw new Error(`metric appears more than once in this set: ${item.metric_id}`);
    seen.add(item.metric_id);
  }
  const byMetricId = new Map(normalized.map((item) => [item.metric_id, item]));
  for (const item of normalized) {
    if (item.level === "L1" && item.parent_metric_id) throw new Error("L1 metrics cannot have a parent");
    if (item.level !== "L1" && !item.parent_metric_id) throw new Error(`${item.level} metric requires a parent`);
    if (item.parent_metric_id === item.metric_id) throw new Error("metric cannot be its own parent");
    if (item.level === "L2") {
      const parent = byMetricId.get(item.parent_metric_id);
      if (!parent || parent.level !== "L1") throw new Error("L2 metric parent must be an L1 metric in the same set");
    }
    if (item.level === "L3") {
      const parent = byMetricId.get(item.parent_metric_id);
      if (!parent || parent.level !== "L2") throw new Error("L3 metric parent must be an L2 metric in the same set");
    }
  }
  return normalized;
}

function hydrateMetric(row: MetricRow): Metric {
  const { domains_json, read_acl_json, write_acl_json, ...rest } = row;
  return {
    ...rest,
    value_type: normalizeMetricValueType(row.value_type),
    status: normalizeMetricStatus(row.status),
    domains: parseStringArray(domains_json),
    read_acl: normalizeEmails(parseStringArray(read_acl_json)),
    write_acl: normalizeEmails(parseStringArray(write_acl_json))
  };
}

function hydrateMetricSet(row: MetricSetRow): MetricSet {
  const { admin_emails_json, ...rest } = row;
  return {
    ...rest,
    status: metricSetStatuses.includes(row.status) ? row.status : "active",
    admin_emails: normalizeEmails(parseStringArray(admin_emails_json))
  };
}

function hydrateMetricSetItem(row: MetricSetItemRow): MetricSetItem {
  return {
    ...row,
    level: normalizeMetricSetItemLevel(row.level),
    sort_order: Number(row.sort_order) || 0
  };
}

function hydrateMetricUpdate(row: MetricUpdateRow): MetricUpdate {
  const { before_json, after_json, ...rest } = row;
  return {
    ...rest,
    update_type: normalizeMetricUpdateType(row.update_type),
    source: normalizeMetricUpdateSource(row.source),
    before: parseJsonObject(before_json),
    after: parseJsonObject(after_json)
  };
}

function hydrateMetricAccessKey(row: MetricAccessKeyRow): MetricAccessKey {
  const { scopes_json, ...rest } = row;
  return {
    ...rest,
    scopes: normalizeMetricAccessScopes(parseStringArray(scopes_json) as MetricAccessKeyScope[])
  };
}

function ensureProductLineExists(db: Database.Database, key: string): void {
  const existing = db.prepare("SELECT key FROM metric_product_lines WHERE key = ?").get(key) as { key: string } | undefined;
  if (!existing) throw new Error(`product line not found: ${key}`);
}

function validateMetricGovernance(db: Database.Database, metric: Metric): void {
  const writeAcl = normalizeMetricEmailList(metric.write_acl);
  if (writeAcl.length === 0) throw new Error("metric write ACL requires at least one email");
  const domains = normalizeStringList(metric.domains);
  if (domains.length === 0) throw new Error("metric requires at least one domain");
  const validDomainKeys = new Set(
    (
      db.prepare("SELECT key FROM metric_domains WHERE product_line_key = ?").all(metric.product_line_key) as Array<{ key: string }>
    ).map((domain) => domain.key.toLocaleLowerCase())
  );
  const invalidDomains = domains.filter((domain) => !validDomainKeys.has(domain.toLocaleLowerCase()));
  if (invalidDomains.length > 0) throw new Error(`metric domain not found: ${invalidDomains.join(", ")}`);
}

function normalizeKey(value: string): string {
  return value.trim().replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

function normalizeMetricKey(value: string): string {
  return normalizeKey(value).toLocaleLowerCase().slice(0, 96);
}

function normalizeStringList(values: string[]): string[] {
  const normalized = new Map<string, string>();
  for (const value of values) {
    const next = value.trim();
    if (next) normalized.set(next.toLocaleLowerCase(), next.slice(0, 120));
  }
  return [...normalized.values()];
}

function normalizeEmail(value?: string): string {
  return value?.trim().toLocaleLowerCase() ?? "";
}

function normalizeEmails(values: string[]): string[] {
  return normalizeStringList(values.map(normalizeEmail));
}

function normalizeMetricValueType(value?: string): MetricValueType {
  return metricValueTypes.includes(value as MetricValueType) ? (value as MetricValueType) : "number";
}

function normalizeMetricStatus(value?: string): MetricStatus {
  return metricStatuses.includes(value as MetricStatus) ? (value as MetricStatus) : "active";
}

function normalizeMetricSetItemLevel(value?: string): MetricSetItemLevel {
  return metricSetItemLevels.includes(value as MetricSetItemLevel) ? (value as MetricSetItemLevel) : "L1";
}

function normalizeMetricUpdateType(value?: string): MetricUpdateType {
  return metricUpdateTypes.includes(value as MetricUpdateType) ? (value as MetricUpdateType) : "metadata";
}

function normalizeMetricUpdateSource(value?: string): MetricUpdateSource {
  return metricUpdateSources.includes(value as MetricUpdateSource) ? (value as MetricUpdateSource) : "ui";
}

function normalizeMetricAccessScopes(values: MetricAccessKeyScope[]): MetricAccessKeyScope[] {
  const scopes = values.filter((scope) => metricAccessKeyScopes.includes(scope));
  return scopes.length > 0 ? [...new Set(scopes)] : ["metric:read", "metric_set:read"];
}

function metricKeyFingerprint(publicKey: string): string {
  return `SHA256:${createHash("sha256").update(publicKey.trim()).digest("hex").slice(0, 32)}`;
}

function normalizeMetricAccessCredential(value: string): string {
  const credential = value.trim();
  if (!credential) return "";
  if (credential.startsWith("SHA256:")) return credential;
  return metricKeyFingerprint(credential);
}

function inferMetricPatchUpdateType(before: Metric, after: Metric): MetricUpdateType {
  if (before.status !== after.status) return "status";
  if (JSON.stringify(before.read_acl) !== JSON.stringify(after.read_acl) || JSON.stringify(before.write_acl) !== JSON.stringify(after.write_acl)) {
    return "permission";
  }
  if (
    before.current_value !== after.current_value ||
    before.current_value_raw !== after.current_value_raw ||
    before.current_value_as_of !== after.current_value_as_of
  ) {
    return "value";
  }
  if (before.definition_text !== after.definition_text || before.definition_sql !== after.definition_sql || before.name !== after.name) {
    return "definition";
  }
  return "metadata";
}
