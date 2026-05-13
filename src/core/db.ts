import Database from "better-sqlite3";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  BrainConfigResponse,
  BrainLlmProviderConfig,
  BrainLlmProviderPatch,
  BrainPromptConfig,
  BrainPromptKey,
  BrainPromptPatch,
  BrainPromptsResponse,
  BrainProvider,
  CaptureInput,
  Dashboard,
  EntryFilters,
  EntryStatus,
  EntryType,
  Lead,
  LeadFilters,
  LeadInput,
  LeadStatus,
  MemoryEntry,
  Project,
  ProjectAccessGrant,
  ProjectAccessToken,
  ProjectAccessTokenCreated,
  ProjectAccessTokenInput,
  ProjectAccessTokenScope,
  ProjectInput,
  ProjectKind,
  Thread,
  ThreadFilters,
  ThreadInput,
  ThreadStatus,
  ThreadType,
  WeeklyDraft,
  WeeklyDraftInput,
  WeeklyReport,
  WeeklyReportExport,
  WeeklyReportFilters,
  WeeklyReportImportInput,
  WeeklyReportPatch,
  WeeklyTemplate,
  WeeklyTemplateImportInput,
  WeeklyTemplateInput,
  WeeklyTemplateSpaFormat
} from "../shared/types";
import { brainPromptKeys, brainProviderTypes, projectAccessTokenScopes } from "../shared/types";
import { defaultBrainPrompts, defaultBrainProviderConfigs, maskApiKey } from "./brain";
import { classifyEntry, normalizeTopic } from "./classifier";
import { addDays, fromDateInputValue, startOfLocalDay, startOfLocalWeek, toIsoBoundary } from "./date";
import { buildWeeklyDraft } from "./reports";
import { normalizeWeeklyTemplateFormat, parseWeeklyTemplateImport } from "./weekly";

const LEGACY_INBOX_PROJECT_NAME = "Inbox";

type EntryRow = Omit<MemoryEntry, "topics">;
type LeadRow = Omit<Lead, "meta" | "knowledge_tags" | "classification_tags"> & { meta_json: string };
type ThreadRow = Omit<Thread, "lead_id" | "meta" | "knowledge_tags" | "classification_tags"> & {
  lead_id: string | null;
  meta_json: string;
};
type BrainProviderRow = Omit<BrainLlmProviderConfig, "enabled"> & {
  enabled: 0 | 1;
  created_at: string;
  updated_at: string;
};
type BrainPromptRow = BrainPromptConfig & {
  created_at: string;
};
type WeeklyTemplateRow = Omit<WeeklyTemplate, "source_filename" | "spa_format"> & {
  source_filename: string | null;
  spa_format_json: string;
};
type WeeklyReportRow = Omit<
  WeeklyReport,
  "template_id" | "project_names" | "topic_names" | "source_entry_ids" | "content_markdown"
> & {
  template_id: string | null;
  project_names: string;
  topic_names: string;
  source_entry_ids: string;
};
type ProjectAccessTokenRow = Omit<
  ProjectAccessToken,
  "project_name" | "scopes" | "expires_at" | "last_used_at" | "revoked_at"
> & {
  project_name: string;
  token_hash: string;
  scopes_json: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
};

interface EntryPatch {
  raw_content?: string;
  summary?: string;
  project?: string;
  occurred_at?: string;
  type?: EntryType;
  status?: EntryStatus;
  source?: string;
  topics?: string[];
}

interface LeadPatch {
  raw_content?: string;
  summary?: string;
  status?: LeadStatus;
  source?: string;
  knowledge_tags?: string[];
  classification_tags?: string[];
  meta?: Record<string, unknown>;
}

interface ThreadPatch {
  title?: string;
  description?: string;
  problem?: string;
  question?: string;
  answer?: string;
  status?: ThreadStatus;
  knowledge_tags?: string[];
  classification_tags?: string[];
  meta?: Record<string, unknown>;
}

export class MemoryStore {
  private readonly db: Database.Database;

  constructor(dbPath = resolveDbPath()) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.migrate();
  }

  close(): void {
    this.db.close();
  }

  capture(input: CaptureInput): MemoryEntry {
    if (!input.content?.trim()) {
      throw new Error("content is required");
    }

    const now = new Date().toISOString();
    const occurredAt = normalizeOccurredAt(input.occurred_at, now);
    const id = randomUUID();
    const classification = classifyEntry(input);
    this.createLead({
      content: input.content,
      source: input.source ?? "manual",
      summary: classification.summary,
      status: "inbox",
      knowledge_tags: buildKnowledgeTags(classification.type, classification.topics),
      classification_tags: buildClassificationTags(classification.project, classification.topics),
      project: classification.project,
      topics: classification.topics,
      meta: {
        capture_type: classification.type,
        confidence: classification.confidence,
        compatibility_entry: true
      }
    });
    const entry: MemoryEntry = {
      id,
      created_at: now,
      updated_at: now,
      occurred_at: occurredAt,
      source: input.source?.trim() || "manual",
      raw_content: input.content.trim(),
      summary: classification.summary,
      project: classification.project,
      type: classification.type,
      status: classification.status,
      confidence: classification.confidence,
      topics: classification.topics
    };

    const transaction = this.db.transaction(() => {
      this.ensureProject(entry.project);
      this.db
        .prepare(
          `INSERT INTO entries (
            id, created_at, updated_at, occurred_at, source, raw_content, summary, project, type, status, confidence
          ) VALUES (
            @id, @created_at, @updated_at, @occurred_at, @source, @raw_content, @summary, @project, @type, @status, @confidence
          )`
        )
        .run(entry);
      this.replaceTopics(entry.id, entry.topics);
      this.saveFts(entry);
    });

    transaction();
    return entry;
  }

  createLead(input: LeadInput): Lead {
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
    const knowledgeTags = normalizeTagList([
      ...(input.knowledge_tags ?? []),
      ...buildKnowledgeTags(classification.type, classification.topics)
    ]);
    const classificationTags = normalizeClassificationTags([
      ...(input.classification_tags ?? []),
      ...buildClassificationTags(input.project ?? classification.project, input.topics ?? classification.topics)
    ]);
    const lead: Lead = {
      id,
      created_at: now,
      updated_at: now,
      source: input.source?.trim() || "manual",
      raw_content: input.content.trim(),
      summary: input.summary?.trim() || classification.summary,
      status: input.status ?? "inbox",
      meta: input.meta ?? {},
      knowledge_tags: knowledgeTags,
      classification_tags: classificationTags
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO leads (id, created_at, updated_at, source, raw_content, summary, status, meta_json)
            VALUES (@id, @created_at, @updated_at, @source, @raw_content, @summary, @status, @meta_json)`
        )
        .run({ ...lead, meta_json: JSON.stringify(lead.meta) });
      this.replaceLeadKnowledgeTags(lead.id, lead.knowledge_tags);
      this.replaceLeadClassificationTags(lead.id, lead.classification_tags);
    });

    transaction();
    return lead;
  }

  listLeads(filters: LeadFilters = {}): Lead[] {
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
    if (filters.q) {
      clauses.push("(raw_content LIKE @q OR summary LIKE @q)");
      params.q = `%${filters.q}%`;
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db.prepare(`SELECT * FROM leads ${where} ORDER BY created_at DESC LIMIT @limit`).all(params) as LeadRow[];
    return rows.map((row) => this.hydrateLead(row));
  }

  updateLead(id: string, patch: LeadPatch): Lead {
    const existing = this.getLead(id);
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
      classification_tags: patch.classification_tags ? normalizeClassificationTags(patch.classification_tags) : existing.classification_tags
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE leads
            SET updated_at = @updated_at,
                source = @source,
                raw_content = @raw_content,
                summary = @summary,
                status = @status,
                meta_json = @meta_json
            WHERE id = @id`
        )
        .run({ ...updated, meta_json: JSON.stringify(updated.meta) });
      this.replaceLeadKnowledgeTags(updated.id, updated.knowledge_tags);
      this.replaceLeadClassificationTags(updated.id, updated.classification_tags);
    });

    transaction();
    return updated;
  }

  processLead(id: string): { lead: Lead; threads: Thread[] } {
    const lead = this.getLead(id);
    if (!lead) {
      throw new Error(`lead not found: ${id}`);
    }

    const threads: Thread[] = [];
    const lower = lead.raw_content.toLocaleLowerCase();
    const shouldCreateIdea = lead.knowledge_tags.includes("idea") || /idea|想法|可以尝试|建议|proposal/i.test(lower);
    const shouldCreateGap =
      lead.knowledge_tags.includes("gap") || /gap|知识缺口|不清楚|待确认|需要澄清|unknown|\?/i.test(lead.raw_content);

    if (shouldCreateIdea) {
      threads.push(
        this.createThread({
          lead_id: lead.id,
          type: "idea",
          title: lead.summary,
          description: lead.raw_content,
          problem: inferProblemText(lead.raw_content),
          knowledge_tags: lead.knowledge_tags,
          classification_tags: lead.classification_tags,
          meta: { generated_from: "lead_process" }
        })
      );
    }

    if (shouldCreateGap) {
      threads.push(
        this.createThread({
          lead_id: lead.id,
          type: "gap",
          title: lead.summary,
          description: lead.raw_content,
          question: inferQuestionText(lead.raw_content),
          knowledge_tags: lead.knowledge_tags,
          classification_tags: lead.classification_tags,
          meta: { generated_from: "lead_process" }
        })
      );
    }

    const updatedLead = this.updateLead(lead.id, { status: threads.length > 0 ? "threaded" : "triaged" });
    return { lead: updatedLead, threads };
  }

  getLead(id: string): Lead | undefined {
    const row = this.db.prepare("SELECT * FROM leads WHERE id = ?").get(id) as LeadRow | undefined;
    return row ? this.hydrateLead(row) : undefined;
  }

  createThread(input: ThreadInput): Thread {
    const now = new Date().toISOString();
    const id = randomUUID();
    const sourceLead = input.lead_id ? this.getLead(input.lead_id) : undefined;
    const thread: Thread = {
      id,
      created_at: now,
      updated_at: now,
      lead_id: input.lead_id,
      type: input.type,
      title: input.title?.trim() || sourceLead?.summary || `${input.type} thread`,
      description: input.description?.trim() || sourceLead?.raw_content || "",
      problem: input.problem?.trim() || "",
      question: input.question?.trim() || "",
      answer: input.answer?.trim() || "",
      status: input.status ?? "open",
      meta: input.meta ?? {},
      knowledge_tags: normalizeTagList(input.knowledge_tags ?? sourceLead?.knowledge_tags ?? []),
      classification_tags: normalizeClassificationTags(input.classification_tags ?? sourceLead?.classification_tags ?? [])
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO threads (
              id, created_at, updated_at, lead_id, type, title, description, problem, question, answer, status, meta_json
            ) VALUES (
              @id, @created_at, @updated_at, @lead_id, @type, @title, @description, @problem, @question, @answer, @status, @meta_json
            )`
        )
        .run({ ...thread, lead_id: thread.lead_id ?? null, meta_json: JSON.stringify(thread.meta) });
      this.replaceThreadKnowledgeTags(thread.id, thread.knowledge_tags);
      this.replaceThreadClassificationTags(thread.id, thread.classification_tags);
    });

    transaction();
    return thread;
  }

  listThreads(filters: ThreadFilters = {}): Thread[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
    };

    if (filters.type) {
      clauses.push("type = @type");
      params.type = filters.type;
    }
    if (filters.status) {
      clauses.push("status = @status");
      params.status = filters.status;
    }
    if (filters.lead_id) {
      clauses.push("lead_id = @lead_id");
      params.lead_id = filters.lead_id;
    }
    if (filters.q) {
      clauses.push("(title LIKE @q OR description LIKE @q OR problem LIKE @q OR question LIKE @q OR answer LIKE @q)");
      params.q = `%${filters.q}%`;
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db.prepare(`SELECT * FROM threads ${where} ORDER BY updated_at DESC LIMIT @limit`).all(params) as ThreadRow[];
    return rows.map((row) => this.hydrateThread(row));
  }

  updateThread(id: string, patch: ThreadPatch): Thread {
    const existing = this.getThread(id);
    if (!existing) {
      throw new Error(`thread not found: ${id}`);
    }

    const updated: Thread = {
      ...existing,
      updated_at: new Date().toISOString(),
      title: patch.title?.trim() || existing.title,
      description: patch.description?.trim() ?? existing.description,
      problem: patch.problem?.trim() ?? existing.problem,
      question: patch.question?.trim() ?? existing.question,
      answer: patch.answer?.trim() ?? existing.answer,
      status: patch.status ?? existing.status,
      meta: patch.meta ?? existing.meta,
      knowledge_tags: patch.knowledge_tags ? normalizeTagList(patch.knowledge_tags) : existing.knowledge_tags,
      classification_tags: patch.classification_tags ? normalizeClassificationTags(patch.classification_tags) : existing.classification_tags
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE threads
            SET updated_at = @updated_at,
                title = @title,
                description = @description,
                problem = @problem,
                question = @question,
                answer = @answer,
                status = @status,
                meta_json = @meta_json
            WHERE id = @id`
        )
        .run({ ...updated, meta_json: JSON.stringify(updated.meta) });
      this.replaceThreadKnowledgeTags(updated.id, updated.knowledge_tags);
      this.replaceThreadClassificationTags(updated.id, updated.classification_tags);
    });

    transaction();
    return updated;
  }

  getThread(id: string): Thread | undefined {
    const row = this.db.prepare("SELECT * FROM threads WHERE id = ?").get(id) as ThreadRow | undefined;
    return row ? this.hydrateThread(row) : undefined;
  }

  listEntries(filters: EntryFilters = {}): MemoryEntry[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
    };

    if (filters.project) {
      clauses.push("e.project = @project");
      params.project = filters.project;
    }
    if (filters.type) {
      clauses.push("e.type = @type");
      params.type = filters.type;
    }
    if (filters.status) {
      clauses.push("e.status = @status");
      params.status = filters.status;
    }
    if (filters.topic) {
      clauses.push("EXISTS (SELECT 1 FROM entry_topics et WHERE et.entry_id = e.id AND et.topic = @topic)");
      params.topic = filters.topic;
    }
    if (filters.from) {
      clauses.push("e.created_at >= @from");
      params.from = filters.from;
    }
    if (filters.to) {
      clauses.push("e.created_at <= @to");
      params.to = filters.to;
    }
    if (filters.occurred_from) {
      clauses.push("COALESCE(e.occurred_at, e.created_at) >= @occurred_from");
      params.occurred_from = filters.occurred_from;
    }
    if (filters.occurred_to) {
      clauses.push("COALESCE(e.occurred_at, e.created_at) <= @occurred_to");
      params.occurred_to = filters.occurred_to;
    }
    if (filters.q) {
      clauses.push("(e.raw_content LIKE @q OR e.summary LIKE @q OR e.project LIKE @q)");
      params.q = `%${filters.q}%`;
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT e.* FROM entries e ${where} ORDER BY e.created_at DESC LIMIT @limit`)
      .all(params) as EntryRow[];

    return rows.map((row) => this.hydrate(row));
  }

  updateEntry(id: string, patch: EntryPatch): MemoryEntry {
    const existing = this.getEntry(id);
    if (!existing) {
      throw new Error(`entry not found: ${id}`);
    }

    const updated: MemoryEntry = {
      ...existing,
      updated_at: new Date().toISOString(),
      occurred_at: normalizeOccurredAt(patch.occurred_at, existing.occurred_at),
      source: patch.source?.trim() || existing.source,
      raw_content: patch.raw_content?.trim() || existing.raw_content,
      summary: patch.summary?.trim() || existing.summary,
      project: patch.project?.trim() || existing.project,
      type: patch.type ?? existing.type,
      status: patch.status ?? existing.status,
      topics: patch.topics?.map(normalizeTopic).filter(Boolean) ?? existing.topics
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE entries
            SET updated_at = @updated_at,
                occurred_at = @occurred_at,
                source = @source,
                raw_content = @raw_content,
                summary = @summary,
                project = @project,
                type = @type,
                status = @status
            WHERE id = @id`
        )
        .run(updated);
      this.ensureProject(updated.project);
      this.replaceTopics(updated.id, updated.topics);
      this.saveFts(updated);
    });

    transaction();
    return updated;
  }

  getDashboard(): Dashboard {
    const today = toIsoBoundary(startOfLocalDay());
    const week = toIsoBoundary(startOfLocalWeek());

    return {
      todayCount: this.countLeads("created_at >= ?", today),
      inboxCount: this.countLeads("status = ?", "inbox"),
      weekCount: this.countLeads("created_at >= ?", week),
      projectCount: this.countProjects(),
      openGaps: this.countThreads("type = ? AND status != ?", "gap", "archived"),
      casesCount: this.count("type IN ('badcase', 'goodcase')")
    };
  }

  listProjects(): Project[] {
    return this.db
      .prepare(
        `SELECT
            p.id,
            p.created_at,
            p.updated_at,
            p.name,
            p.description,
            p.kind,
            p.status,
            COUNT(e.id) AS entry_count,
            MAX(e.created_at) AS latest_entry_at
          FROM projects p
          LEFT JOIN entries e ON e.project = p.name
          WHERE lower(trim(p.name)) != 'inbox'
          GROUP BY p.id
          ORDER BY
            COALESCE(MAX(e.created_at), p.updated_at) DESC`
      )
      .all() as Project[];
  }

  createProject(input: ProjectInput): Project {
    const name = normalizeProjectName(input.name);
    if (!name) {
      throw new Error("project name is required");
    }
    if (isLegacyInboxProjectName(name)) {
      throw new Error("Inbox is a workflow state, not a project");
    }
    if (this.getProjectByName(name)) {
      throw new Error(`project already exists: ${name}`);
    }

    const now = new Date().toISOString();
    const id = randomUUID();

    this.db
      .prepare(
        `INSERT INTO projects (id, created_at, updated_at, name, description, kind, status)
          VALUES (@id, @created_at, @updated_at, @name, @description, @kind, @status)`
      )
      .run({
        id,
        created_at: now,
        updated_at: now,
        name,
        description: input.description?.trim() ?? "",
        kind: input.kind ?? "project",
        status: input.status ?? "active"
      });

    return this.getProject(id) as Project;
  }

  updateProject(id: string, patch: Partial<ProjectInput>): Project {
    const existing = this.getProject(id);
    if (!existing) {
      throw new Error(`project not found: ${id}`);
    }

    const nextName = patch.name === undefined ? existing.name : normalizeProjectName(patch.name);
    if (!nextName) {
      throw new Error("project name is required");
    }
    if (isLegacyInboxProjectName(nextName)) {
      throw new Error("Inbox is a workflow state, not a project");
    }
    const duplicate = this.getProjectByName(nextName);
    if (duplicate && duplicate.id !== id) {
      throw new Error(`project already exists: ${nextName}`);
    }

    const updated = {
      id,
      updated_at: new Date().toISOString(),
      name: nextName,
      description: patch.description?.trim() ?? existing.description,
      kind: patch.kind ?? existing.kind,
      status: patch.status ?? existing.status
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE projects
            SET updated_at = @updated_at,
                name = @name,
                description = @description,
                kind = @kind,
                status = @status
            WHERE id = @id`
        )
        .run(updated);

      if (existing.name !== nextName) {
        this.db.prepare("UPDATE entries SET project = ?, updated_at = ? WHERE project = ?").run(nextName, updated.updated_at, existing.name);
        this.rebuildFtsForProject(nextName);
      }
    });

    transaction();
    return this.getProject(id) as Project;
  }

  deleteProject(id: string): void {
    const existing = this.getProject(id);
    if (!existing) {
      throw new Error(`project not found: ${id}`);
    }

    const now = new Date().toISOString();
    const transaction = this.db.transaction(() => {
      this.db.prepare("UPDATE entries SET project = ?, updated_at = ? WHERE project = ?").run(LEGACY_INBOX_PROJECT_NAME, now, existing.name);
      this.db.prepare("DELETE FROM projects WHERE id = ?").run(id);
      this.rebuildFtsForProject(LEGACY_INBOX_PROJECT_NAME);
    });

    transaction();
  }

  getProject(id: string): Project | undefined {
    return this.listProjects().find((project) => project.id === id);
  }

  getProjectByName(name: string): Project | undefined {
    const normalized = normalizeProjectName(name);
    return this.listProjects().find((project) => project.name === normalized);
  }

  listTopics(): Array<{ name: string; count: number }> {
    return this.db
      .prepare(
        `SELECT topic AS name, COUNT(*) AS count
          FROM entry_topics
          GROUP BY topic
          ORDER BY count DESC, topic ASC`
      )
      .all() as Array<{ name: string; count: number }>;
  }

  createWeeklyDraft(input: WeeklyDraftInput): WeeklyDraft {
    const weekStart = fromDateInputValue(input.weekStart);
    const weekEndExclusive = addDays(weekStart, 7);
    const entries = this.listEntries({
      from: toIsoBoundary(weekStart),
      to: toIsoBoundary(weekEndExclusive),
      limit: 500
    }).filter((entry) => {
      const projectMatch = !input.projects?.length || input.projects.includes(entry.project);
      const topicMatch = !input.topics?.length || input.topics.some((topic) => entry.topics.includes(topic));
      return projectMatch && topicMatch;
    });

    const draft = buildWeeklyDraft(input, entries);
    const id = randomUUID();

    this.db
      .prepare(
        `INSERT INTO weekly_reports (
          id, week_start, week_end, title, draft_markdown, status, source_entry_ids, created_at, updated_at
        ) VALUES (
          @id, @week_start, @week_end, @title, @draft_markdown, @status, @source_entry_ids, @created_at, @updated_at
        )`
      )
      .run({
        ...draft,
        id,
        source_entry_ids: JSON.stringify(draft.source_entry_ids),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

    return { ...draft, id };
  }

  getBrainConfig(): BrainConfigResponse {
    return {
      providers: this.readBrainProviders(true)
    };
  }

  updateBrainConfig(patches: Partial<Record<BrainProvider, BrainLlmProviderPatch>>): BrainConfigResponse {
    const now = new Date().toISOString();
    const save = this.db.prepare(
      `INSERT INTO brain_llm_providers (
        provider, base_url, api_key, model, temperature, max_tokens, enabled, created_at, updated_at
      ) VALUES (
        @provider, @base_url, @api_key, @model, @temperature, @max_tokens, @enabled, @created_at, @updated_at
      )
      ON CONFLICT(provider) DO UPDATE SET
        base_url = excluded.base_url,
        api_key = excluded.api_key,
        model = excluded.model,
        temperature = excluded.temperature,
        max_tokens = excluded.max_tokens,
        enabled = excluded.enabled,
        updated_at = excluded.updated_at`
    );

    const transaction = this.db.transaction(() => {
      for (const provider of brainProviderTypes) {
        const patch = patches[provider];
        if (!patch) continue;

        const existing = this.getBrainProviderConfig(provider);
        const apiKey = patch.api_key?.trim() ? patch.api_key.trim() : existing.api_key;
        const next: BrainLlmProviderConfig = {
          provider,
          base_url: patch.base_url === undefined ? existing.base_url : patch.base_url.trim(),
          api_key: apiKey,
          model: patch.model === undefined ? existing.model : patch.model.trim(),
          temperature: patch.temperature ?? existing.temperature,
          max_tokens: patch.max_tokens ?? existing.max_tokens,
          enabled: patch.enabled ?? existing.enabled
        };

        save.run({
          ...next,
          enabled: next.enabled ? 1 : 0,
          created_at: now,
          updated_at: now
        });
      }
    });

    transaction();
    return this.getBrainConfig();
  }

  getBrainProviderConfig(provider: BrainProvider): BrainLlmProviderConfig {
    const row = this.db.prepare("SELECT * FROM brain_llm_providers WHERE provider = ?").get(provider) as BrainProviderRow | undefined;
    return row ? hydrateBrainProvider(row) : { ...defaultBrainProviderConfigs[provider] };
  }

  getBrainPrompts(): BrainPromptsResponse {
    const rows = this.db.prepare("SELECT * FROM brain_prompts").all() as BrainPromptRow[];
    const byKey = new Map(rows.map((row) => [row.key, row]));
    const prompts = {} as Record<BrainPromptKey, BrainPromptConfig>;

    for (const key of brainPromptKeys) {
      const row = byKey.get(key);
      const defaults = defaultBrainPrompts[key];
      prompts[key] = row
        ? hydrateBrainPrompt(row)
        : {
            key,
            label: defaults.label,
            prompt: defaults.prompt,
            default_prompt: defaults.prompt,
            updated_at: new Date(0).toISOString()
          };
    }

    return { prompts };
  }

  updateBrainPrompts(patches: BrainPromptPatch): BrainPromptsResponse {
    const now = new Date().toISOString();
    const save = this.db.prepare(
      `INSERT INTO brain_prompts (key, label, prompt, default_prompt, created_at, updated_at)
        VALUES (@key, @label, @prompt, @default_prompt, @created_at, @updated_at)
        ON CONFLICT(key) DO UPDATE SET
          prompt = excluded.prompt,
          updated_at = excluded.updated_at`
    );

    const transaction = this.db.transaction(() => {
      for (const key of brainPromptKeys) {
        const prompt = patches[key];
        if (prompt === undefined) continue;

        const defaults = defaultBrainPrompts[key];
        save.run({
          key,
          label: defaults.label,
          prompt,
          default_prompt: defaults.prompt,
          created_at: now,
          updated_at: now
        });
      }
    });

    transaction();
    return this.getBrainPrompts();
  }

  getEntry(id: string): MemoryEntry | undefined {
    const row = this.db.prepare("SELECT * FROM entries WHERE id = ?").get(id) as EntryRow | undefined;
    return row ? this.hydrate(row) : undefined;
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS entries (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        occurred_at TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'manual',
        raw_content TEXT NOT NULL,
        summary TEXT NOT NULL,
        project TEXT NOT NULL DEFAULT 'Inbox',
        type TEXT NOT NULL DEFAULT 'note',
        status TEXT NOT NULL DEFAULT 'raw',
        confidence REAL NOT NULL DEFAULT 0.4
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        name TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'project',
        status TEXT NOT NULL DEFAULT 'active'
      );

      CREATE TABLE IF NOT EXISTS knowledge_tags (
        name TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'free'
      );

      CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'manual',
        raw_content TEXT NOT NULL,
        summary TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'inbox',
        meta_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS lead_knowledge_tags (
        lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        tag TEXT NOT NULL REFERENCES knowledge_tags(name) ON DELETE CASCADE,
        PRIMARY KEY (lead_id, tag)
      );

      CREATE TABLE IF NOT EXISTS lead_project_tags (
        lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        PRIMARY KEY (lead_id, project_id)
      );

      CREATE TABLE IF NOT EXISTS threads (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        lead_id TEXT REFERENCES leads(id) ON DELETE SET NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        problem TEXT NOT NULL DEFAULT '',
        question TEXT NOT NULL DEFAULT '',
        answer TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        meta_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS thread_knowledge_tags (
        thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
        tag TEXT NOT NULL REFERENCES knowledge_tags(name) ON DELETE CASCADE,
        PRIMARY KEY (thread_id, tag)
      );

      CREATE TABLE IF NOT EXISTS thread_project_tags (
        thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        PRIMARY KEY (thread_id, project_id)
      );

      CREATE TABLE IF NOT EXISTS topics (
        name TEXT PRIMARY KEY
      );

      CREATE TABLE IF NOT EXISTS entry_topics (
        entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
        topic TEXT NOT NULL REFERENCES topics(name) ON DELETE CASCADE,
        PRIMARY KEY (entry_id, topic)
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
        id UNINDEXED,
        raw_content,
        summary,
        project,
        topics,
        tokenize = 'unicode61'
      );

      CREATE TABLE IF NOT EXISTS weekly_reports (
        id TEXT PRIMARY KEY,
        week_start TEXT NOT NULL,
        week_end TEXT NOT NULL,
        title TEXT NOT NULL,
        draft_markdown TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        source_entry_ids TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_llm_providers (
        provider TEXT PRIMARY KEY,
        base_url TEXT NOT NULL DEFAULT '',
        api_key TEXT NOT NULL DEFAULT '',
        model TEXT NOT NULL DEFAULT '',
        temperature REAL NOT NULL DEFAULT 0.2,
        max_tokens INTEGER NOT NULL DEFAULT 1200,
        enabled INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_prompts (
        key TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        prompt TEXT NOT NULL,
        default_prompt TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_entries_created_at ON entries(created_at);
      CREATE INDEX IF NOT EXISTS idx_entries_project ON entries(project);
      CREATE INDEX IF NOT EXISTS idx_entries_status ON entries(status);
      CREATE INDEX IF NOT EXISTS idx_entries_type ON entries(type);
      CREATE INDEX IF NOT EXISTS idx_projects_name ON projects(name);
      CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
      CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
      CREATE INDEX IF NOT EXISTS idx_leads_source ON leads(source);
      CREATE INDEX IF NOT EXISTS idx_threads_type ON threads(type);
      CREATE INDEX IF NOT EXISTS idx_threads_status ON threads(status);
    `);

    this.ensureColumn("projects", "kind", "TEXT NOT NULL DEFAULT 'project'");
    this.ensureColumn("entries", "occurred_at", "TEXT NOT NULL DEFAULT ''");
    this.backfillEntryOccurredAt();
    this.db.exec("CREATE INDEX IF NOT EXISTS idx_projects_kind ON projects(kind)");
    this.removeLegacyInboxProject();
    this.seedProjectsFromEntries();
    this.seedConfiguredKnowledgeTags();
    this.seedBrainDefaults();
  }

  private readBrainProviders(maskSecrets: true): BrainConfigResponse["providers"];
  private readBrainProviders(maskSecrets: false): Record<BrainProvider, BrainLlmProviderConfig>;
  private readBrainProviders(maskSecrets: boolean): BrainConfigResponse["providers"] | Record<BrainProvider, BrainLlmProviderConfig> {
    const rows = this.db.prepare("SELECT * FROM brain_llm_providers").all() as BrainProviderRow[];
    const byProvider = new Map(rows.map((row) => [row.provider, row]));
    const providers = {} as BrainConfigResponse["providers"] | Record<BrainProvider, BrainLlmProviderConfig>;

    for (const provider of brainProviderTypes) {
      const row = byProvider.get(provider);
      const config = row ? hydrateBrainProvider(row) : defaultBrainProviderConfigs[provider];
      providers[provider] = maskSecrets
        ? {
            ...config,
            api_key: maskApiKey(config.api_key),
            configured: Boolean(config.api_key.trim())
          }
        : config;
    }

    return providers;
  }

  private replaceTopics(entryId: string, topics: string[]): void {
    this.db.prepare("DELETE FROM entry_topics WHERE entry_id = ?").run(entryId);

    const insertTopic = this.db.prepare("INSERT OR IGNORE INTO topics (name) VALUES (?)");
    const insertEntryTopic = this.db.prepare("INSERT OR IGNORE INTO entry_topics (entry_id, topic) VALUES (?, ?)");

    for (const topic of topics) {
      insertTopic.run(topic);
      insertEntryTopic.run(entryId, topic);
    }
  }

  private replaceLeadKnowledgeTags(leadId: string, tags: string[]): void {
    this.db.prepare("DELETE FROM lead_knowledge_tags WHERE lead_id = ?").run(leadId);
    const insert = this.db.prepare("INSERT OR IGNORE INTO lead_knowledge_tags (lead_id, tag) VALUES (?, ?)");
    for (const tag of tags) {
      this.ensureKnowledgeTag(tag, "free");
      insert.run(leadId, tag);
    }
  }

  private replaceLeadClassificationTags(leadId: string, tags: string[]): void {
    this.db.prepare("DELETE FROM lead_project_tags WHERE lead_id = ?").run(leadId);
    const insert = this.db.prepare("INSERT OR IGNORE INTO lead_project_tags (lead_id, project_id) VALUES (?, ?)");
    for (const tag of normalizeClassificationTags(tags)) {
      const projectId = this.ensureProject(tag, inferProjectKindFromTag(tag));
      if (projectId) insert.run(leadId, projectId);
    }
  }

  private replaceThreadKnowledgeTags(threadId: string, tags: string[]): void {
    this.db.prepare("DELETE FROM thread_knowledge_tags WHERE thread_id = ?").run(threadId);
    const insert = this.db.prepare("INSERT OR IGNORE INTO thread_knowledge_tags (thread_id, tag) VALUES (?, ?)");
    for (const tag of tags) {
      this.ensureKnowledgeTag(tag, "free");
      insert.run(threadId, tag);
    }
  }

  private replaceThreadClassificationTags(threadId: string, tags: string[]): void {
    this.db.prepare("DELETE FROM thread_project_tags WHERE thread_id = ?").run(threadId);
    const insert = this.db.prepare("INSERT OR IGNORE INTO thread_project_tags (thread_id, project_id) VALUES (?, ?)");
    for (const tag of normalizeClassificationTags(tags)) {
      const projectId = this.ensureProject(tag, inferProjectKindFromTag(tag));
      if (projectId) insert.run(threadId, projectId);
    }
  }

  private saveFts(entry: MemoryEntry): void {
    this.db.prepare("DELETE FROM entries_fts WHERE id = ?").run(entry.id);
    this.db
      .prepare("INSERT INTO entries_fts (id, raw_content, summary, project, topics) VALUES (?, ?, ?, ?, ?)")
      .run(entry.id, entry.raw_content, entry.summary, entry.project, entry.topics.join(" "));
  }

  private rebuildFtsForProject(project: string): void {
    const entries = this.listEntries({ project, limit: 500 });
    for (const entry of entries) {
      this.saveFts(entry);
    }
  }

  private hydrateLead(row: LeadRow): Lead {
    const knowledgeTags = this.db
      .prepare("SELECT tag FROM lead_knowledge_tags WHERE lead_id = ? ORDER BY tag ASC")
      .all(row.id) as Array<{ tag: string }>;
    const classificationTags = this.db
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

  private hydrateThread(row: ThreadRow): Thread {
    const knowledgeTags = this.db
      .prepare("SELECT tag FROM thread_knowledge_tags WHERE thread_id = ? ORDER BY tag ASC")
      .all(row.id) as Array<{ tag: string }>;
    const classificationTags = this.db
      .prepare(
        `SELECT p.name
          FROM thread_project_tags tpt
          JOIN projects p ON p.id = tpt.project_id
          WHERE tpt.thread_id = ? AND lower(trim(p.name)) != 'inbox'
          ORDER BY p.name ASC`
      )
      .all(row.id) as Array<{ name: string }>;

    const { meta_json, lead_id, ...rest } = row;
    return {
      ...rest,
      lead_id: lead_id ?? undefined,
      meta: parseJsonObject(meta_json),
      knowledge_tags: knowledgeTags.map((tag) => tag.tag),
      classification_tags: classificationTags.map((tag) => tag.name)
    };
  }

  private hydrate(row: EntryRow): MemoryEntry {
    const topics = this.db
      .prepare("SELECT topic FROM entry_topics WHERE entry_id = ? ORDER BY topic ASC")
      .all(row.id) as Array<{ topic: string }>;
    return {
      ...row,
      topics: topics.map((topic) => topic.topic)
    };
  }

  private count(where: string, ...values: unknown[]): number {
    const row = this.db.prepare(`SELECT COUNT(*) AS count FROM entries WHERE ${where}`).get(...values) as { count: number };
    return Number(row.count);
  }

  private countLeads(where: string, ...values: unknown[]): number {
    const row = this.db.prepare(`SELECT COUNT(*) AS count FROM leads WHERE ${where}`).get(...values) as { count: number };
    return Number(row.count);
  }

  private countThreads(where: string, ...values: unknown[]): number {
    const row = this.db.prepare(`SELECT COUNT(*) AS count FROM threads WHERE ${where}`).get(...values) as { count: number };
    return Number(row.count);
  }

  private countProjects(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS count FROM projects WHERE lower(trim(name)) != 'inbox'").get() as { count: number };
    return Number(row.count);
  }

  private ensureProject(name: string, kind: ProjectKind = "project"): string | undefined {
    const normalized = normalizeProjectName(name);
    if (!normalized) return undefined;
    if (isLegacyInboxProjectName(normalized)) return undefined;

    const existing = this.db.prepare("SELECT id FROM projects WHERE name = ?").get(normalized) as { id: string } | undefined;
    if (existing) {
      return existing.id;
    }

    const now = new Date().toISOString();
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT OR IGNORE INTO projects (id, created_at, updated_at, name, description, kind, status)
          VALUES (?, ?, ?, ?, '', ?, 'active')`
      )
      .run(id, now, now, normalized, kind);
    return id;
  }

  private ensureKnowledgeTag(name: string, source: "configured" | "free" = "free", description = ""): void {
    const normalized = normalizeTag(name);
    if (!normalized) return;

    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT OR IGNORE INTO knowledge_tags (name, created_at, updated_at, description, source)
          VALUES (?, ?, ?, ?, ?)`
      )
      .run(normalized, now, now, description, source);
  }

  private seedProjectsFromEntries(): void {
    const rows = this.db
      .prepare("SELECT DISTINCT project FROM entries WHERE project IS NOT NULL AND project != '' AND lower(trim(project)) != 'inbox'")
      .all() as Array<{ project: string }>;
    const transaction = this.db.transaction(() => {
      for (const row of rows) {
        this.ensureProject(row.project);
      }
    });
    transaction();
  }

  private seedConfiguredKnowledgeTags(): void {
    const configured: Array<[string, string]> = [
      ["progress", "Work progress, delivery, rollout, or measurable result."],
      ["risk", "Potential blocker, dependency, concern, or operational risk."],
      ["idea", "A proposal, product thought, improvement idea, or opportunity."],
      ["gap", "Incomplete information, clarification need, or knowledge gap."],
      ["badcase", "A failure case, painful example, regression, or lesson source."],
      ["goodcase", "A successful case, reusable pattern, or positive example."],
      ["decision", "A decision, alignment, conclusion, or chosen direction."],
      ["todo", "A follow-up action or next planned step."],
      ["note", "General contextual information."]
    ];
    for (const [name, description] of configured) {
      this.ensureKnowledgeTag(name, "configured", description);
    }
  }

  private seedBrainDefaults(): void {
    const now = new Date().toISOString();
    const insertProvider = this.db.prepare(
      `INSERT OR IGNORE INTO brain_llm_providers (
        provider, base_url, api_key, model, temperature, max_tokens, enabled, created_at, updated_at
      ) VALUES (
        @provider, @base_url, @api_key, @model, @temperature, @max_tokens, @enabled, @created_at, @updated_at
      )`
    );
    const insertPrompt = this.db.prepare(
      `INSERT OR IGNORE INTO brain_prompts (key, label, prompt, default_prompt, created_at, updated_at)
        VALUES (@key, @label, @prompt, @default_prompt, @created_at, @updated_at)`
    );

    const transaction = this.db.transaction(() => {
      for (const provider of brainProviderTypes) {
        const config = defaultBrainProviderConfigs[provider];
        insertProvider.run({
          ...config,
          enabled: config.enabled ? 1 : 0,
          created_at: now,
          updated_at: now
        });
      }

      for (const key of brainPromptKeys) {
        const defaults = defaultBrainPrompts[key];
        insertPrompt.run({
          key,
          label: defaults.label,
          prompt: defaults.prompt,
          default_prompt: defaults.prompt,
          created_at: now,
          updated_at: now
        });
      }
    });

    transaction();
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const columns = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!columns.some((item) => item.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  private backfillEntryOccurredAt(): void {
    this.db.prepare("UPDATE entries SET occurred_at = created_at WHERE occurred_at = ''").run();
  }

  private removeLegacyInboxProject(): void {
    this.db.prepare("DELETE FROM projects WHERE lower(trim(name)) = 'inbox'").run();
  }
}

function normalizeProjectName(name: string): string {
  return name.trim().replace(/\s+/g, " ").slice(0, 80);
}

function isLegacyInboxProjectName(name: string): boolean {
  return normalizeProjectName(name).toLocaleLowerCase() === LEGACY_INBOX_PROJECT_NAME.toLocaleLowerCase();
}

function normalizeOccurredAt(value: string | undefined, fallback: string): string {
  return value?.trim() || fallback;
}

function normalizeTag(name: string): string {
  return name.trim().replace(/^#/, "").replace(/\s+/g, " ").slice(0, 64);
}

function normalizeTagList(tags: string[]): string[] {
  const normalized = new Map<string, string>();
  for (const tag of tags) {
    const value = normalizeTag(tag);
    if (value) normalized.set(value.toLocaleLowerCase(), value);
  }
  return [...normalized.values()].slice(0, 24);
}

function normalizeClassificationTags(tags: string[]): string[] {
  return normalizeTagList(tags.filter((tag) => !isLegacyInboxProjectName(tag)));
}

function buildKnowledgeTags(type: EntryType, topics: string[]): string[] {
  return normalizeTagList([type, ...topics.filter((topic) => !isClassificationLike(topic))]);
}

function buildClassificationTags(project: string, topics: string[]): string[] {
  return normalizeClassificationTags([project, ...topics].filter(Boolean));
}

function isClassificationLike(topic: string): boolean {
  return /项目|project|topic|方向|产品|系统|平台/i.test(topic);
}

function inferProjectKindFromTag(tag: string): ProjectKind {
  return /topic|主题|方向|领域|area/i.test(tag) ? "topic" : "project";
}

function parseJsonObject(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function hydrateBrainProvider(row: BrainProviderRow): BrainLlmProviderConfig {
  return {
    provider: row.provider,
    base_url: row.base_url,
    api_key: row.api_key,
    model: row.model,
    temperature: Number(row.temperature),
    max_tokens: Number(row.max_tokens),
    enabled: Boolean(row.enabled)
  };
}

function hydrateBrainPrompt(row: BrainPromptRow): BrainPromptConfig {
  return {
    key: row.key,
    label: row.label,
    prompt: row.prompt,
    default_prompt: row.default_prompt,
    updated_at: row.updated_at
  };
}

function inferProblemText(content: string): string {
  const firstSentence = content.split(/[。.!?\n]/).map((item) => item.trim()).find(Boolean);
  return firstSentence ? `围绕「${firstSentence.slice(0, 80)}」形成可推进的方案。` : "";
}

function inferQuestionText(content: string): string {
  if (content.includes("?") || content.includes("？")) {
    return content.split(/\n/).find((line) => /[?？]/.test(line))?.trim() ?? "这里需要补充哪些关键信息？";
  }
  return "这里需要 human 补充哪些事实、边界或决策信息？";
}

export function resolveDbPath(): string {
  if (process.env.SPA_DB_PATH || process.env.POA_DB_PATH) {
    return process.env.SPA_DB_PATH || process.env.POA_DB_PATH || "";
  }

  return path.join(os.homedir(), "Library", "Application Support", "SPA", "memory.sqlite");
}
