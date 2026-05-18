#!/usr/bin/env node
import fs from "node:fs";

const DEFAULT_API_BASE = process.env.SPA_API_BASE ?? "http://127.0.0.1:37621";
const ARRAY_OPTIONS = new Set(["tag", "topic", "classification-tag"]);

function printHelp() {
  console.log(`Usage:
  node send-session-to-spa.mjs --tool codex --summary "..." --content "..."
  echo "content" | node send-session-to-spa.mjs --tool claude-code --summary "..."

Options:
  --tool <codex|claude-code>       Agent surface that captured the point.
  --content <text>                 Full content to save. Positional text or stdin also works.
  --summary <text>                 Short summary shown in SPA.
  --project <name>                 Optional SPA project hint.
  --topic <name>                   Optional topic hint. Repeatable.
  --tag <name>                     Optional knowledge tag. Repeatable.
  --classification-tag <name>      Optional classification tag. Repeatable.
  --api-base <url>                 SPA API base. Defaults to ${DEFAULT_API_BASE}.
  --dry-run                        Print endpoint and payload without sending.
  --help                           Show this message.`);
}

function parseArgs(argv) {
  const options = {};
  const positionals = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (token === "--help" || token === "-h") {
      options.help = true;
      continue;
    }

    if (token === "--dry-run") {
      options.dryRun = true;
      continue;
    }

    if (!token.startsWith("--")) {
      positionals.push(token);
      continue;
    }

    const raw = token.slice(2);
    const equalsIndex = raw.indexOf("=");
    const key = equalsIndex === -1 ? raw : raw.slice(0, equalsIndex);
    const inlineValue = equalsIndex === -1 ? undefined : raw.slice(equalsIndex + 1);
    const value = inlineValue ?? argv[index + 1];

    if (value === undefined || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }

    if (inlineValue === undefined) {
      index += 1;
    }

    if (ARRAY_OPTIONS.has(key)) {
      options[key] = [...(options[key] ?? []), value];
    } else {
      options[key] = value;
    }
  }

  return { options, positionals };
}

function normalizeTool(rawTool) {
  const tool = (rawTool ?? "codex").trim().toLowerCase();

  if (tool === "claude") {
    return "claude-code";
  }

  return tool;
}

function readStdin() {
  if (process.stdin.isTTY) {
    return "";
  }

  return fs.readFileSync(0, "utf8").trim();
}

function unique(values) {
  return [...new Set(values.filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim()))];
}

function buildPayload(options, positionals) {
  const stdinContent = options.content ? "" : readStdin();
  const content = (options.content ?? (positionals.join(" ") || stdinContent)).trim();

  if (!content) {
    throw new Error("No content provided. Use --content, positional text, or stdin.");
  }

  const tool = normalizeTool(options.tool);
  const source = options.source ?? `${tool}:session`;
  const captureSurface = tool === "claude-code" ? "claude_code_skill" : `${tool.replace(/[^a-z0-9]+/g, "_")}_skill`;
  const knowledgeTags = unique(["session-capture", tool, ...(options.tag ?? [])]);
  const classificationTags = unique(options["classification-tag"] ?? []);
  const topics = unique(options.topic ?? []);

  return {
    content,
    source,
    summary: options.summary,
    knowledge_tags: knowledgeTags,
    classification_tags: classificationTags,
    project: options.project ?? null,
    topics,
    meta: {
      capture_surface: captureSurface,
      tool,
      session_point_type: options.type ?? "conversation_point",
      captured_at: new Date().toISOString()
    }
  };
}

async function postLead(apiBase, payload) {
  if (typeof fetch !== "function") {
    throw new Error("This script requires Node.js 18 or newer because it uses fetch().");
  }

  const endpoint = `${apiBase.replace(/\/+$/, "")}/leads`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const text = await response.text();
    let body = null;

    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }

    if (!response.ok) {
      throw new Error(`SPA API returned ${response.status}: ${text}`);
    }

    return { endpoint, body };
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`Timed out while posting to ${endpoint}. Is SPA core running?`);
    }

    const message = String(error?.message ?? error);

    if (message.includes("ECONNREFUSED") || message.includes("fetch failed")) {
      throw new Error(`Could not reach SPA at ${endpoint}. Start it with "npm run core" or "npm run dev:fresh".`);
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

try {
  const { options, positionals } = parseArgs(process.argv.slice(2));

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  const apiBase = options["api-base"] ?? DEFAULT_API_BASE;
  const payload = buildPayload(options, positionals);
  const endpoint = `${apiBase.replace(/\/+$/, "")}/leads`;

  if (options.dryRun) {
    console.log(JSON.stringify({ endpoint, payload }, null, 2));
    process.exit(0);
  }

  const result = await postLead(apiBase, payload);
  console.log(JSON.stringify(result.body, null, 2));
} catch (error) {
  console.error(error?.message ?? error);
  process.exit(1);
}
