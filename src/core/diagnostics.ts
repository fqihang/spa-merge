import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

export type DiagnosticLevel = "debug" | "info" | "warn" | "error";

export type DiagnosticFields = Record<string, string | number | boolean | null | undefined>;

interface DiagnosticRecord {
  ts: string;
  level: DiagnosticLevel;
  source: "core";
  module: string;
  event: string;
  run_id: string;
  pid: number;
  fields?: DiagnosticFields;
  error?: {
    name?: string;
    message: string;
  };
}

const sensitiveFieldPattern = /(token|secret|password|api[_-]?key|authorization|raw|content|body|prompt)/i;

export function getDiagnosticRunId(): string {
  const existing = process.env.SPA_RUN_ID?.trim();
  if (existing) return existing;
  const generated = `${new Date().toISOString().replace(/[-:.]/g, "").slice(0, 15)}-${process.pid}-${randomUUID().slice(0, 8)}`;
  process.env.SPA_RUN_ID = generated;
  return generated;
}

export function getDiagnosticLogDir(): string {
  const configured = process.env.SPA_LOG_DIR?.trim();
  if (configured) return path.resolve(configured.replace(/^~(?=$|\/|\\)/, os.homedir()));
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Logs", "SPA");
  return path.join(os.homedir(), ".spa", "logs");
}

export function diagnosticLogPath(name = "spa-core.jsonl"): string {
  return path.join(getDiagnosticLogDir(), name);
}

class CoreDiagnosticLogger {
  private readonly runId = getDiagnosticRunId();
  private readonly logPath = diagnosticLogPath();

  log(level: DiagnosticLevel, module: string, event: string, fields?: DiagnosticFields, error?: unknown): void {
    const record: DiagnosticRecord = {
      ts: new Date().toISOString(),
      level,
      source: "core",
      module,
      event,
      run_id: this.runId,
      pid: process.pid
    };
    const safeFields = sanitizeFields(fields);
    if (Object.keys(safeFields).length > 0) record.fields = safeFields;
    const safeError = normalizeError(error);
    if (safeError) record.error = safeError;

    try {
      fs.mkdirSync(path.dirname(this.logPath), { recursive: true });
      fs.appendFileSync(this.logPath, `${JSON.stringify(record)}\n`, "utf8");
    } catch {
      // Diagnostics must never break the product path.
    }
  }

  info(module: string, event: string, fields?: DiagnosticFields): void {
    this.log("info", module, event, fields);
  }

  warn(module: string, event: string, fields?: DiagnosticFields, error?: unknown): void {
    this.log("warn", module, event, fields, error);
  }

  error(module: string, event: string, fields?: DiagnosticFields, error?: unknown): void {
    this.log("error", module, event, fields, error);
  }
}

export const coreLogger = new CoreDiagnosticLogger();

export function timedFields(startedAt: number, fields: DiagnosticFields = {}): DiagnosticFields {
  return {
    ...fields,
    duration_ms: Date.now() - startedAt
  };
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function sanitizeFields(fields: DiagnosticFields | undefined): DiagnosticFields {
  const next: DiagnosticFields = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    if (value === undefined) continue;
    if (sensitiveFieldPattern.test(key)) {
      next[key] = "[redacted]";
      continue;
    }
    next[key] = value;
  }
  return next;
}

function normalizeError(error: unknown): DiagnosticRecord["error"] | undefined {
  if (!error) return undefined;
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message
    };
  }
  return { message: String(error) };
}
