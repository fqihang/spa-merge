import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type {
  EntryType,
  MergePortalTopicMeta,
  ProjectKind,
  ProjectTopicKey,
  ProjectTopicKeyKind,
  ProjectTopicKeyMatchType
} from "../../shared/types";
import { projectTopicKeyKinds, projectTopicKeyMatchTypes } from "../../shared/types";

// ─── Constants ─────────────────────────────────────────────────────────────────

export const LEGACY_INBOX_PROJECT_NAME = "Inbox";

// ─── Project / name normalization ──────────────────────────────────────────────

export function normalizeProjectName(name: string | null | undefined): string {
  return name?.trim().replace(/\s+/g, " ").slice(0, 80) ?? "";
}

export function normalizeProjectAssignment(name: string | null | undefined): string {
  const normalized = normalizeProjectName(name);
  return normalized && !isLegacyInboxProjectName(normalized) ? normalized : "";
}

export function isLegacyInboxProjectName(name: string): boolean {
  return normalizeProjectName(name).toLocaleLowerCase() === LEGACY_INBOX_PROJECT_NAME.toLocaleLowerCase();
}

// ─── Tag normalization ──────────────────────────────────────────────────────────

export function normalizeTag(name: string): string {
  return name.trim().replace(/^#/, "").replace(/\s+/g, " ").slice(0, 64);
}

export function normalizeTagList(tags: string[]): string[] {
  const normalized = new Map<string, string>();
  for (const tag of tags) {
    const value = normalizeTag(tag);
    if (value) normalized.set(value.toLocaleLowerCase(), value);
  }
  return [...normalized.values()].slice(0, 24);
}

export function normalizeClassificationTags(tags: string[]): string[] {
  return normalizeTagList(tags.filter((tag) => !isLegacyInboxProjectName(tag)));
}

export function buildKnowledgeTags(type: EntryType, topics: string[]): string[] {
  return normalizeTagList([type, ...topics.filter((topic) => !isClassificationLike(topic))]);
}

export function buildClassificationTags(project: string | null | undefined, topics: string[]): string[] {
  return normalizeClassificationTags([project ?? "", ...topics]);
}

export function isClassificationLike(topic: string): boolean {
  return /项目|project|topic|方向|产品|系统|平台/i.test(topic);
}

export function inferProjectKindFromTag(tag: string): ProjectKind {
  return /topic|主题|方向|领域|area/i.test(tag) ? "topic" : "project";
}

// ─── JSON / string utilities ────────────────────────────────────────────────────

export function parseJsonObject(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function parseJsonArray(value: string): unknown[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseStringArray(value: string): string[] {
  return parseJsonArray(value)
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

export function readStringMeta(meta: Record<string, unknown>, key: string): string | undefined {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

export function readStringArrayMeta(meta: Record<string, unknown>, key: string): string[] {
  const value = meta[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0) : [];
}

export function readOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

// ─── Shared DB operations ───────────────────────────────────────────────────────

export function ensureProject(db: Database.Database, name: string, kind: ProjectKind = "project"): string | undefined {
  const normalized = normalizeProjectName(name);
  if (!normalized) return undefined;
  if (isLegacyInboxProjectName(normalized)) return undefined;

  const existing = db.prepare("SELECT id FROM projects WHERE name = ?").get(normalized) as { id: string } | undefined;
  if (existing) return existing.id;

  const now = new Date().toISOString();
  const id = randomUUID();
  db.prepare(
    `INSERT OR IGNORE INTO projects (id, created_at, updated_at, name, description, kind, status)
      VALUES (?, ?, ?, ?, '', ?, 'active')`
  ).run(id, now, now, normalized, kind);
  return id;
}

export function getExistingProject(db: Database.Database, name: string | null | undefined): { id: string; name: string } | undefined {
  const normalized = normalizeProjectAssignment(name);
  if (!normalized) return undefined;
  return db.prepare("SELECT id, name FROM projects WHERE lower(name) = lower(?)").get(normalized) as { id: string; name: string } | undefined;
}

export function filterExistingProjectNames(db: Database.Database, names: string[]): string[] {
  const existing = new Map<string, string>();
  for (const name of normalizeClassificationTags(names)) {
    const project = getExistingProject(db, name);
    if (project) existing.set(project.name.toLocaleLowerCase(), project.name);
  }
  return [...existing.values()].slice(0, 24);
}

export function filterExistingTopicNames(db: Database.Database, names: string[]): string[] {
  const existing = new Map<string, string>();
  for (const name of normalizeTagList(names)) {
    const row = db.prepare("SELECT name FROM topics WHERE lower(name) = lower(?)").get(name) as { name: string } | undefined;
    if (row) existing.set(row.name.toLocaleLowerCase(), row.name);
  }
  return [...existing.values()].slice(0, 12);
}

export function ensureKnowledgeTag(db: Database.Database, name: string, source: "configured" | "free" = "free", description = ""): void {
  const normalized = normalizeTag(name);
  if (!normalized) return;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO knowledge_tags (name, created_at, updated_at, description, source)
      VALUES (?, ?, ?, ?, ?)`
  ).run(normalized, now, now, description, source);
}

// ─── ProjectTopicKey types and helpers ─────────────────────────────────────────

export type ProjectTopicKeyRow = Omit<ProjectTopicKey, "project_name" | "enabled" | "merge_trigger" | "merge_target_key" | "push_route_key" | "portal_topic_meta"> & {
  project_name: string;
  enabled: 0 | 1;
  merge_trigger: 0 | 1;
  merge_target_key: string | null;
  push_route_key: string | null;
  portal_topic_meta_json: string | null;
};

export interface ProjectTopicKeyHints {
  matches: ProjectTopicKey[];
  knowledge_tags: string[];
  classification_tags: string[];
  merge_trigger_keys: string[];
  merge_target_keys: string[];
}

export function hydrateProjectTopicKey(row: ProjectTopicKeyRow): ProjectTopicKey {
  const portalTopicMeta = parsePortalTopicMeta(row.portal_topic_meta_json);
  const { portal_topic_meta_json, ...rest } = row;
  return {
    ...rest,
    enabled: Boolean(row.enabled),
    merge_trigger: Boolean(row.merge_trigger),
    merge_target_key: row.merge_target_key ?? undefined,
    push_route_key: row.push_route_key ?? undefined,
    portal_topic_meta: portalTopicMeta
  };
}

function parsePortalTopicMeta(value: string | null): MergePortalTopicMeta | undefined {
  if (!value) return undefined;
  const parsed = parseJsonObject(value) as Partial<MergePortalTopicMeta>;
  if (!parsed.route_key || !parsed.topic_group_key || !parsed.topic_name || !parsed.member_key) return undefined;
  return { ...parsed, source: "portal_api" } as MergePortalTopicMeta;
}

export function normalizeProjectTopicKey(key: string): string {
  return key.trim().replace(/\s+/g, " ").slice(0, 96);
}

export function normalizeProjectTopicKeyKind(kind?: string): ProjectTopicKeyKind {
  return projectTopicKeyKinds.includes(kind as ProjectTopicKeyKind) ? (kind as ProjectTopicKeyKind) : "project";
}

export function normalizeProjectTopicKeyMatchType(matchType?: string): ProjectTopicKeyMatchType {
  return projectTopicKeyMatchTypes.includes(matchType as ProjectTopicKeyMatchType)
    ? (matchType as ProjectTopicKeyMatchType)
    : "contains";
}

export function listProjectTopicKeys(db: Database.Database, projectId?: string): ProjectTopicKey[] {
  const params: Record<string, unknown> = {};
  const where = projectId ? "WHERE ptk.project_id = @project_id" : "";
  if (projectId) params.project_id = projectId;
  const rows = db
    .prepare(
      `SELECT ptk.*, p.name AS project_name
        FROM project_topic_keys ptk
        JOIN projects p ON p.id = ptk.project_id
        ${where}
        ORDER BY p.name ASC, ptk.kind ASC, ptk.key ASC`
    )
    .all(params) as ProjectTopicKeyRow[];
  return rows.map(hydrateProjectTopicKey);
}

export function matchesProjectTopicKey(content: string, key: ProjectTopicKey): boolean {
  const normalizedContent = content.trim().toLocaleLowerCase();
  const candidates = normalizeTagList([key.key, key.label]).map((item) => item.toLocaleLowerCase());
  if (!normalizedContent || candidates.length === 0) return false;
  if (key.match_type === "exact") {
    return candidates.some((candidate) => normalizedContent === candidate);
  }
  return candidates.some((candidate) => candidate.length > 0 && normalizedContent.includes(candidate));
}

export function inferProjectTopicKeyHints(db: Database.Database, content: string): ProjectTopicKeyHints {
  const allKeys = listProjectTopicKeys(db);
  const matches = allKeys.filter((key) => key.enabled).filter((key) => matchesProjectTopicKey(content, key));
  const knowledgeTags = normalizeTagList(matches.filter((key) => key.kind === "topic").map((key) => key.label || key.key));
  const classificationTags = normalizeClassificationTags(matches.map((key) => key.project_name));
  const mergeTriggerMatches = matches.filter((key) => key.merge_trigger);
  return {
    matches,
    knowledge_tags: knowledgeTags,
    classification_tags: classificationTags,
    merge_trigger_keys: mergeTriggerMatches.map((key) => key.key),
    merge_target_keys: normalizeTagList(mergeTriggerMatches.map((key) => key.merge_target_key ?? "").filter(Boolean))
  };
}

export function mergeLeadMetaWithProjectTopicHints(
  meta: Record<string, unknown>,
  hints: ProjectTopicKeyHints
): Record<string, unknown> {
  if (hints.matches.length === 0) return meta;
  return {
    ...meta,
    project_topic_key_matches: hints.matches.map((match) => ({
      id: match.id,
      key: match.key,
      label: match.label,
      kind: match.kind,
      project_id: match.project_id,
      project_name: match.project_name,
      merge_trigger: match.merge_trigger,
      merge_target_key: match.merge_target_key,
      push_route_key: match.push_route_key
    })),
    merge_trigger: Boolean(meta.merge_trigger) || hints.merge_trigger_keys.length > 0,
    merge_trigger_keys: normalizeTagList([...readStringArrayMeta(meta, "merge_trigger_keys"), ...hints.merge_trigger_keys]),
    merge_target_keys: normalizeTagList([...readStringArrayMeta(meta, "merge_target_keys"), ...hints.merge_target_keys])
  };
}
