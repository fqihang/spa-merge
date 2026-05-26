import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type {
  InboundAttachment,
  InboundMessage,
  InboundMessageFilters,
  InboundMessageInput,
  InboundMessageStatus,
  InboundRouteInput,
  InboundRouteMode,
  InboundRouteOutcome,
  InboundRouteResult,
  Lead,
  LeadFilters,
  LeadInput,
  LeadStatus
} from "../../shared/types";
import { inboundMessageStatuses, inboundRouteModes } from "../../shared/types";
import { classifyEntry } from "../classifier";
import {
  buildClassificationTags,
  buildKnowledgeTags,
  ensureKnowledgeTag,
  filterExistingProjectNames,
  filterExistingTopicNames,
  getExistingProject,
  inferProjectTopicKeyHints,
  mergeLeadMetaWithProjectTopicHints,
  normalizeProjectAssignment,
  normalizeTagList,
  parseJsonArray,
  parseJsonObject,
  readOptionalString
} from "./helpers";

// ─── Row types ──────────────────────────────────────────────────────────────────

type LeadRow = Omit<Lead, "meta" | "knowledge_tags" | "classification_tags"> & { meta_json: string };

type InboundMessageRow = Omit<
  InboundMessage,
  "source_id" | "sender" | "attachments" | "raw_payload" | "dedupe_key" | "route_outcome" | "result_kind" | "result_id" | "error"
> & {
  source_id: string | null;
  sender: string | null;
  attachments_json: string;
  raw_payload_json: string;
  dedupe_key: string | null;
  route_outcome: InboundRouteOutcome | null;
  result_kind: string | null;
  result_id: string | null;
  error: string | null;
};

// ─── Patch interface ────────────────────────────────────────────────────────────

export interface LeadPatch {
  raw_content?: string;
  summary?: string;
  status?: LeadStatus;
  source?: string;
  knowledge_tags?: string[];
  classification_tags?: string[];
  meta?: Record<string, unknown>;
}

// ─── Private hydration helpers ──────────────────────────────────────────────────

function hydrateLead(db: Database.Database, row: LeadRow): Lead {
  const knowledgeTags = db
    .prepare("SELECT tag FROM lead_knowledge_tags WHERE lead_id = ? ORDER BY tag ASC")
    .all(row.id) as Array<{ tag: string }>;
  const classificationTags = db
    .prepare(
      `SELECT p.name
        FROM lead_project_tags lpt
        JOIN projects p ON p.id = lpt.project_id
        WHERE lpt.lead_id = ? AND lower(trim(p.name)) != 'inbox'
        ORDER BY p.name ASC`
    )
    .all(row.id) as Array<{ name: string }>;

  const { meta_json, ...rest } = row;
  return {
    ...rest,
    meta: parseJsonObject(meta_json),
    knowledge_tags: knowledgeTags.map((tag) => tag.tag),
    classification_tags: classificationTags.map((tag) => tag.name)
  };
}

function replaceLeadKnowledgeTags(db: Database.Database, leadId: string, tags: string[]): void {
  db.prepare("DELETE FROM lead_knowledge_tags WHERE lead_id = ?").run(leadId);
  const insert = db.prepare("INSERT OR IGNORE INTO lead_knowledge_tags (lead_id, tag) VALUES (?, ?)");
  for (const tag of tags) {
    ensureKnowledgeTag(db, tag, "free");
    insert.run(leadId, tag);
  }
}

function replaceLeadClassificationTags(db: Database.Database, leadId: string, tags: string[]): void {
  db.prepare("DELETE FROM lead_project_tags WHERE lead_id = ?").run(leadId);
  const insert = db.prepare("INSERT OR IGNORE INTO lead_project_tags (lead_id, project_id) VALUES (?, ?)");
  for (const tag of filterExistingProjectNames(db, tags)) {
    const project = getExistingProject(db, tag);
    if (project) insert.run(leadId, project.id);
  }
}

// ─── Inbound message helpers ────────────────────────────────────────────────────

function hydrateInboundMessage(row: InboundMessageRow): InboundMessage {
  const { source_id, sender, attachments_json, raw_payload_json, dedupe_key, route_outcome, result_kind, result_id, error, ...rest } = row;
  return {
    ...rest,
    source_id: source_id ?? undefined,
    sender: sender ?? undefined,
    attachments: normalizeInboundAttachments(parseJsonArray(attachments_json)),
    raw_payload: parseJsonObject(raw_payload_json),
    dedupe_key: dedupe_key ?? undefined,
    route_outcome: route_outcome ?? undefined,
    result_kind: result_kind ?? undefined,
    result_id: result_id ?? undefined,
    error: error ?? undefined
  };
}

function normalizeInboundRouteMode(value?: string): InboundRouteMode {
  return inboundRouteModes.includes(value as InboundRouteMode) ? (value as InboundRouteMode) : "capture";
}

function normalizeInboundMessageStatus(value?: string): InboundMessageStatus {
  return inboundMessageStatuses.includes(value as InboundMessageStatus) ? (value as InboundMessageStatus) : "received";
}

function normalizeInboundAttachments(value: unknown): InboundAttachment[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const source = item as Record<string, unknown>;
    return [
      {
        kind: readOptionalString(source.kind),
        filename: readOptionalString(source.filename),
        mime_type: readOptionalString(source.mime_type),
        url: readOptionalString(source.url),
        local_path: readOptionalString(source.local_path),
        meta: source.meta && typeof source.meta === "object" && !Array.isArray(source.meta) ? (source.meta as Record<string, unknown>) : undefined
      }
    ];
  });
}

function inboundLeadSource(inbound: InboundMessage): string {
  if (inbound.source_type === "telegram") return "im:telegram";
  if (inbound.source_type === "qq-bot") return "im:qq-bot";
  if (inbound.source_type.startsWith("im:")) return inbound.source_type;
  if (inbound.source_type.startsWith("inbound:")) return inbound.source_type;
  return `inbound:${inbound.source_type}`;
}

function summarizeInboundForLead(inbound: InboundMessage): string {
  const attachmentKinds = inbound.attachments.map((attachment) => attachment.kind).filter(Boolean).join(", ");
  return attachmentKinds ? `Captured ${attachmentKinds} from ${inbound.source_type}` : `Captured message from ${inbound.source_type}`;
}

// ─── Public API ─────────────────────────────────────────────────────────────────

export function createLead(db: Database.Database, input: LeadInput): Lead {
  if (!input.content?.trim()) {
    throw new Error("lead content is required");
  }

  const classification = classifyEntry({
    content: input.content,
    source: input.source,
    project: input.project,
    topics: input.topics
  });
  const now = new Date().toISOString();
  const id = randomUUID();
  const keyHints = inferProjectTopicKeyHints(db, input.content);
  const existingTopics = filterExistingTopicNames(db, input.topics ?? classification.topics);
  const knowledgeTags = normalizeTagList([
    ...(input.knowledge_tags ?? []),
    ...buildKnowledgeTags(classification.type, existingTopics),
    ...keyHints.knowledge_tags
  ]);
  const classificationTags = filterExistingProjectNames(db, [
    ...(input.classification_tags ?? []),
    ...buildClassificationTags(input.project ?? classification.project, existingTopics),
    ...keyHints.classification_tags
  ]);
  const lead: Lead = {
    id,
    created_at: now,
    updated_at: now,
    source: input.source?.trim() || "manual",
    raw_content: input.content.trim(),
    summary: input.summary?.trim() || classification.summary,
    status: input.status ?? "inbox",
    meta: mergeLeadMetaWithProjectTopicHints(input.meta ?? {}, keyHints),
    knowledge_tags: knowledgeTags,
    classification_tags: classificationTags
  };

  const transaction = db.transaction(() => {
    db.prepare(
      `INSERT INTO leads (id, created_at, updated_at, source, raw_content, summary, status, meta_json)
        VALUES (@id, @created_at, @updated_at, @source, @raw_content, @summary, @status, @meta_json)`
    ).run({ ...lead, meta_json: JSON.stringify(lead.meta) });
    replaceLeadKnowledgeTags(db, lead.id, lead.knowledge_tags);
    replaceLeadClassificationTags(db, lead.id, lead.classification_tags);
  });

  transaction();
  return lead;
}

export function listLeads(db: Database.Database, filters: LeadFilters = {}): Lead[] {
  const clauses: string[] = [];
  const params: Record<string, unknown> = {
    limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
  };

  if (filters.status) {
    clauses.push("status = @status");
    params.status = filters.status;
  }
  if (filters.source) {
    clauses.push("source = @source");
    params.source = filters.source;
  }
  const project = normalizeProjectAssignment(filters.project);
  if (project) {
    clauses.push(`EXISTS (
      SELECT 1
      FROM lead_project_tags lpt
      JOIN projects p ON p.id = lpt.project_id
      WHERE lpt.lead_id = leads.id
        AND p.name = @project
        AND lower(trim(p.name)) != 'inbox'
    )`);
    params.project = project;
  }
  if (filters.q) {
    clauses.push("(raw_content LIKE @q OR summary LIKE @q)");
    params.q = `%${filters.q}%`;
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db.prepare(`SELECT * FROM leads ${where} ORDER BY created_at DESC LIMIT @limit`).all(params) as LeadRow[];
  return rows.map((row) => hydrateLead(db, row));
}

export function updateLead(db: Database.Database, id: string, patch: LeadPatch): Lead {
  const existing = getLead(db, id);
  if (!existing) {
    throw new Error(`lead not found: ${id}`);
  }

  const updated: Lead = {
    ...existing,
    updated_at: new Date().toISOString(),
    source: patch.source?.trim() || existing.source,
    raw_content: patch.raw_content?.trim() || existing.raw_content,
    summary: patch.summary?.trim() || existing.summary,
    status: patch.status ?? existing.status,
    meta: patch.meta ?? existing.meta,
    knowledge_tags: patch.knowledge_tags ? normalizeTagList(patch.knowledge_tags) : existing.knowledge_tags,
    classification_tags: patch.classification_tags ? filterExistingProjectNames(db, patch.classification_tags) : existing.classification_tags
  };

  const transaction = db.transaction(() => {
    db.prepare(
      `UPDATE leads
        SET updated_at = @updated_at,
            source = @source,
            raw_content = @raw_content,
            summary = @summary,
            status = @status,
            meta_json = @meta_json
        WHERE id = @id`
    ).run({ ...updated, meta_json: JSON.stringify(updated.meta) });
    replaceLeadKnowledgeTags(db, updated.id, updated.knowledge_tags);
    replaceLeadClassificationTags(db, updated.id, updated.classification_tags);
  });

  transaction();
  return updated;
}

export function getLead(db: Database.Database, id: string): Lead | undefined {
  const row = db.prepare("SELECT * FROM leads WHERE id = ?").get(id) as LeadRow | undefined;
  return row ? hydrateLead(db, row) : undefined;
}

export function createInboundMessage(db: Database.Database, input: InboundMessageInput): InboundMessage {
  const sourceType = input.source_type?.trim();
  if (!sourceType) {
    throw new Error("source_type is required");
  }

  const dedupeKey = input.dedupe_key?.trim();
  if (dedupeKey) {
    const existing = getInboundMessageByDedupeKey(db, dedupeKey);
    if (existing) return existing;
  }

  const now = new Date().toISOString();
  const inbound: InboundMessage = {
    id: randomUUID(),
    created_at: now,
    updated_at: now,
    received_at: input.received_at?.trim() || now,
    source_type: sourceType,
    source_id: input.source_id?.trim() || undefined,
    sender: input.sender?.trim() || undefined,
    route_mode: normalizeInboundRouteMode(input.route_mode),
    body: input.body?.trim() || "",
    attachments: normalizeInboundAttachments(input.attachments),
    raw_payload: input.raw_payload ?? {},
    dedupe_key: dedupeKey || undefined,
    status: normalizeInboundMessageStatus(input.status),
    route_outcome: undefined,
    result_kind: undefined,
    result_id: undefined,
    error: undefined
  };

  db.prepare(
    `INSERT INTO inbound_messages (
      id, created_at, updated_at, received_at, source_type, source_id, sender, route_mode,
      body, attachments_json, raw_payload_json, dedupe_key, status, route_outcome, result_kind, result_id, error
    ) VALUES (
      @id, @created_at, @updated_at, @received_at, @source_type, @source_id, @sender, @route_mode,
      @body, @attachments_json, @raw_payload_json, @dedupe_key, @status, NULL, NULL, NULL, NULL
    )`
  ).run({
    ...inbound,
    source_id: inbound.source_id ?? null,
    sender: inbound.sender ?? null,
    attachments_json: JSON.stringify(inbound.attachments),
    raw_payload_json: JSON.stringify(inbound.raw_payload),
    dedupe_key: inbound.dedupe_key ?? null
  });

  return inbound;
}

export function listInboundMessages(db: Database.Database, filters: InboundMessageFilters = {}): InboundMessage[] {
  const clauses: string[] = [];
  const params: Record<string, unknown> = {
    limit: Math.min(Math.max(filters.limit ?? 50, 1), 500)
  };

  if (filters.source_type) {
    clauses.push("source_type = @source_type");
    params.source_type = filters.source_type;
  }
  if (filters.status) {
    clauses.push("status = @status");
    params.status = filters.status;
  }
  if (filters.route_mode) {
    clauses.push("route_mode = @route_mode");
    params.route_mode = filters.route_mode;
  }
  if (filters.q) {
    clauses.push("(body LIKE @q OR sender LIKE @q OR source_id LIKE @q)");
    params.q = `%${filters.q}%`;
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM inbound_messages ${where} ORDER BY received_at DESC, created_at DESC LIMIT @limit`)
    .all(params) as InboundMessageRow[];
  return rows.map(hydrateInboundMessage);
}

export function getInboundMessage(db: Database.Database, id: string): InboundMessage | undefined {
  const row = db.prepare("SELECT * FROM inbound_messages WHERE id = ?").get(id) as InboundMessageRow | undefined;
  return row ? hydrateInboundMessage(row) : undefined;
}

export function getInboundMessageByDedupeKey(db: Database.Database, dedupeKey: string): InboundMessage | undefined {
  const normalized = dedupeKey.trim();
  if (!normalized) return undefined;
  const row = db.prepare("SELECT * FROM inbound_messages WHERE dedupe_key = ?").get(normalized) as InboundMessageRow | undefined;
  return row ? hydrateInboundMessage(row) : undefined;
}

export function updateInboundRouteState(
  db: Database.Database,
  id: string,
  patch: {
    status: InboundMessageStatus;
    route_outcome?: InboundRouteOutcome;
    result_kind?: string;
    result_id?: string;
    error?: string;
  }
): InboundMessage {
  const existing = getInboundMessage(db, id);
  if (!existing) {
    throw new Error(`inbound message not found: ${id}`);
  }

  db.prepare(
    `UPDATE inbound_messages
      SET updated_at = @updated_at,
          status = @status,
          route_outcome = @route_outcome,
          result_kind = @result_kind,
          result_id = @result_id,
          error = @error
      WHERE id = @id`
  ).run({
    id,
    updated_at: new Date().toISOString(),
    status: patch.status,
    route_outcome: patch.route_outcome ?? null,
    result_kind: patch.result_kind?.trim() || null,
    result_id: patch.result_id?.trim() || null,
    error: patch.error?.trim() || null
  });

  return getInboundMessage(db, id) as InboundMessage;
}

export function routeInboundMessage(db: Database.Database, id: string, input: InboundRouteInput = {}): InboundRouteResult {
  const inbound = getInboundMessage(db, id);
  if (!inbound) {
    throw new Error(`inbound message not found: ${id}`);
  }

  const routeMode = normalizeInboundRouteMode(input.route_mode ?? inbound.route_mode);
  if (routeMode === "capture") {
    if (inbound.result_kind === "lead" && inbound.result_id) {
      const existingLead = getLead(db, inbound.result_id);
      if (existingLead) return { inbound, lead: existingLead };
    }

    const lead = createLead(db, {
      content: inbound.body || summarizeInboundForLead(inbound),
      source: inboundLeadSource(inbound),
      project: input.project,
      topics: input.topics,
      meta: {
        ...inbound.raw_payload,
        inbound_message_id: inbound.id,
        inbound_source_type: inbound.source_type,
        inbound_source_id: inbound.source_id,
        inbound_sender: inbound.sender,
        inbound_route_mode: routeMode,
        inbound_received_at: inbound.received_at,
        inbound_attachments: inbound.attachments,
        inbound_raw_payload: inbound.raw_payload
      }
    });
    return {
      inbound: updateInboundRouteState(db, inbound.id, {
        status: "routed",
        route_outcome: "lead_created",
        result_kind: "lead",
        result_id: lead.id
      }),
      lead
    };
  }

  if (routeMode === "command_only") {
    return {
      inbound: updateInboundRouteState(db, inbound.id, {
        status: "routed",
        route_outcome: "command_handled"
      })
    };
  }

  if (routeMode === "agent_action") {
    return {
      inbound: updateInboundRouteState(db, inbound.id, {
        status: "routed",
        route_outcome: "agent_action_requested"
      })
    };
  }

  return {
    inbound: updateInboundRouteState(db, inbound.id, {
      status: "ignored",
      route_outcome: "ignored",
      error: "chat routing is not implemented in the local inbound router yet"
    })
  };
}
