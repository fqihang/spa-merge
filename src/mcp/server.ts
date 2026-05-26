import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MemoryStore } from "../core/db";
import { startOfLocalWeek, toDateInputValue } from "../core/date";
import { mcpQueryMetrics, mcpReadMetricSet, mcpUpdateMetricValue } from "./metrics-tools";
import { entryStatuses, entryTypes, leadCompileTargetTypes, leadStatuses, metricStatuses, threadStatuses, threadTypes } from "../shared/types";

async function main() {
  const store = new MemoryStore();
  const server = new McpServer({
    name: "spa",
    version: "0.1.0"
  });

  server.registerTool(
  "capture_memory",
  {
    title: "Capture memory",
    description: "Save a work note, project update, case, idea, risk, or knowledge gap into the local office memory database.",
    inputSchema: {
      content: z.string().min(1),
      source: z.string().optional(),
      occurred_at: z.string().optional(),
      project: z.string().optional(),
      topics: z.array(z.string()).optional(),
      type: z.enum(entryTypes).optional(),
      status: z.enum(entryStatuses).optional()
    }
  },
  async (input) => {
    const entry = store.createEntry({
      content: input.content,
      source: input.source ?? "mcp",
      occurred_at: input.occurred_at,
      project: input.project,
      topics: input.topics,
      type: input.type,
      status: input.status
    });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(entry, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "capture_lead",
  {
    title: "Capture lead",
    description: "Save a raw lead into SPA Inbox with knowledge tags and classification tags.",
    inputSchema: {
      content: z.string().min(1),
      source: z.string().optional(),
      summary: z.string().optional(),
      knowledge_tags: z.array(z.string()).optional(),
      classification_tags: z.array(z.string()).optional(),
      project: z.string().optional(),
      topics: z.array(z.string()).optional(),
      requested_target_type: z.enum(leadCompileTargetTypes).optional(),
      meta: z.record(z.string(), z.unknown()).optional()
    }
  },
  async (input) => {
    const lead = store.createLead({
      content: input.content,
      source: input.source ?? "mcp",
      summary: input.summary,
      knowledge_tags: input.knowledge_tags,
      classification_tags: input.classification_tags,
      project: input.project,
      topics: input.topics,
      meta: {
        ...(input.meta ?? {}),
        requested_target_type: input.requested_target_type
      }
    });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(lead, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "query_leads",
  {
    title: "Query leads",
    description: "Search SPA Inbox leads by status, source, or text.",
    inputSchema: {
      status: z.enum(leadStatuses).optional(),
      source: z.string().optional(),
      q: z.string().optional(),
      limit: z.number().int().positive().max(100).optional()
    }
  },
  async (input) => {
    const leads = store.listLeads(input);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(leads, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "process_lead",
  {
    title: "Process lead",
    description: "Turn a lead into typed SPA threads such as idea or gap proposals.",
    inputSchema: {
      id: z.string().min(1)
    }
  },
  async (input) => {
    const result = store.processLead(input.id);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "query_threads",
  {
    title: "Query threads",
    description: "Search typed SPA threads such as ideas and gaps.",
    inputSchema: {
      type: z.enum(threadTypes).optional(),
      status: z.enum(threadStatuses).optional(),
      lead_id: z.string().optional(),
      q: z.string().optional(),
      limit: z.number().int().positive().max(100).optional()
    }
  },
  async (input) => {
    const threads = store.listThreads(input);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(threads, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "query_memory",
  {
    title: "Query memory",
    description: "Search local office memory by project, topic, type, status, text, or date range.",
    inputSchema: {
      project: z.string().optional(),
      topic: z.string().optional(),
      type: z.enum(entryTypes).optional(),
      status: z.enum(entryStatuses).optional(),
      q: z.string().optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      limit: z.number().int().positive().max(100).optional()
    }
  },
  async (input) => {
    const entries = store.listEntries(input);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(entries, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "create_weekly_draft",
  {
    title: "Create weekly draft",
    description: "Generate and save a weekly report draft from captured local memories.",
    inputSchema: {
      weekStart: z.string().optional(),
      projects: z.array(z.string()).optional(),
      topics: z.array(z.string()).optional()
    }
  },
  async (input) => {
    const draft = store.createWeeklyDraft({
      weekStart: input.weekStart ?? toDateInputValue(startOfLocalWeek()),
      projects: input.projects,
      topics: input.topics
    });

    return {
      content: [
        {
          type: "text",
          text: draft.draft_markdown
        }
      ]
    };
  }
  );

  server.registerTool(
  "update_memory_status",
  {
    title: "Update memory status",
    description: "Move a captured memory through raw, triaged, confirmed, used, and archived states.",
    inputSchema: {
      id: z.string().min(1),
      status: z.enum(entryStatuses)
    }
  },
  async (input) => {
    const entry = store.updateEntry(input.id, { status: input.status });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(entry, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "metrics_query",
  {
    title: "Query metrics",
    description: "Read Metrics Management metric definitions and current values using an email-bound metric access key and metric ACL checks.",
    inputSchema: {
      access_key: z.string().min(1),
      product_line_key: z.string().optional(),
      domain: z.string().optional(),
      status: z.enum(metricStatuses).optional(),
      q: z.string().optional(),
      limit: z.number().int().positive().max(1000).optional()
    }
  },
  async (input) => {
    const metrics = mcpQueryMetrics(store, input);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(metrics, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "metric_set_read",
  {
    title: "Read metric set",
    description: "Read a Metric Set hierarchy through the same access-key scope and metric ACL policy used by Metrics APIs.",
    inputSchema: {
      access_key: z.string().min(1),
      metric_set_id: z.string().min(1)
    }
  },
  async (input) => {
    const tree = mcpReadMetricSet(store, input);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(tree, null, 2)
        }
      ]
    };
  }
  );

  server.registerTool(
  "metric_value_update",
  {
    title: "Update metric value",
    description: "Update a metric's current value through MCP after enforcing key scope, write ACL, and audit logging.",
    inputSchema: {
      access_key: z.string().min(1),
      metric_id: z.string().min(1),
      current_value: z.string().min(1),
      current_value_raw: z.string().optional(),
      current_value_as_of: z.string().optional(),
      reason: z.string().optional()
    }
  },
  async (input) => {
    const metric = mcpUpdateMetricValue(store, input);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(metric, null, 2)
        }
      ]
    };
  }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);

  process.on("SIGINT", () => {
    store.close();
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    store.close();
    process.exit(0);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
