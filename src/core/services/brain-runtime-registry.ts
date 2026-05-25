import { execFile } from "node:child_process";
import fs from "node:fs";
import type { MemoryStore } from "../db";
import { brainProviderTypes, type BrainRuntimeCapability, type BrainRuntimeRecord } from "../../shared/types";

export interface CommandResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  code: number;
}

export interface BrainRuntimeRegistryDeps {
  now?: () => string;
  runCommand?: (command: string, args: string[], timeoutMs: number) => Promise<CommandResult>;
  appExists?: (name: "Claude" | "Cursor") => boolean;
}

export class BrainRuntimeRegistry {
  private readonly now: () => string;
  private readonly runCommand: (command: string, args: string[], timeoutMs: number) => Promise<CommandResult>;
  private readonly appExists: (name: "Claude" | "Cursor") => boolean;
  private lastScan: BrainRuntimeRecord[] | undefined;

  constructor(private readonly store: MemoryStore, deps: BrainRuntimeRegistryDeps = {}) {
    this.now = deps.now ?? (() => new Date().toISOString());
    this.runCommand = deps.runCommand ?? defaultRunCommand;
    this.appExists = deps.appExists ?? defaultAppExists;
  }

  async scan(): Promise<BrainRuntimeRecord[]> {
    this.lastScan = [this.buildSpaRuntime(), ...this.buildProviderRuntimes(), ...(await this.buildDesktopRuntimes())];
    return this.lastScan;
  }

  scanCached(): BrainRuntimeRecord[] {
    return this.lastScan ?? [this.buildSpaRuntime(), ...this.buildProviderRuntimes()];
  }

  private buildSpaRuntime(): BrainRuntimeRecord {
    return {
      id: "runtime.spa-local",
      kind: "spa_local",
      name: "SPA Local Runtime",
      hostId: "local",
      detectionSource: "wails",
      health: "online",
      capabilities: ["chat", "structured_output", "tool_calling", "mcp", "background_tasks", "local_only"],
      models: [{ id: "model.default", displayName: "Default Brain Provider", providerModelId: "default", default: true }],
      workload: { activeRuns: 0, status: "idle" },
      actions: ["test", "view_logs", "rescan"],
      lastCheckedAt: this.now()
    };
  }

  private buildProviderRuntimes(): BrainRuntimeRecord[] {
    return brainProviderTypes.map((provider) => {
      const config = this.store.getBrainProviderConfig(provider);
      const configured = Boolean(config.base_url.trim() && config.model.trim() && config.api_key.trim());
      const missing = !config.api_key.trim()
        ? "auth_missing"
        : !config.base_url.trim()
          ? "endpoint_unreachable"
          : !config.model.trim()
            ? "model_unavailable"
            : undefined;
      return {
        id: `runtime.provider.${provider}`,
        kind: "brain_provider",
        name: `${provider.toUpperCase()} Provider`,
        provider,
        hostId: "local",
        detectionSource: "config",
        health: configured ? "online" : "not_configured",
        capabilities: providerCapabilities(provider),
        models: config.model.trim()
          ? [{ id: `model.${provider}.${config.model}`, displayName: config.model, providerModelId: config.model, default: config.enabled }]
          : [],
        workload: { activeRuns: 0, status: "idle" },
        actions: ["test", "rescan", config.enabled ? "disable" : "enable"],
        lastCheckedAt: this.now(),
        errorCode: missing
      };
    });
  }

  private async buildDesktopRuntimes(): Promise<BrainRuntimeRecord[]> {
    const configs = [
      {
        id: "runtime.desktop.claude",
        name: "Claude",
        provider: "claude" as const,
        command: "claude",
        args: ["--version"],
        app: "Claude" as const,
        capabilities: ["chat", "filesystem", "coding", "tool_calling"] as BrainRuntimeCapability[]
      },
      {
        id: "runtime.desktop.codex",
        name: "Codex",
        provider: "codex" as const,
        command: "codex",
        args: ["--version"],
        app: undefined,
        capabilities: ["chat", "filesystem", "coding", "tool_calling", "mcp"] as BrainRuntimeCapability[]
      },
      {
        id: "runtime.desktop.cursor",
        name: "Cursor",
        provider: "cursor" as const,
        command: "cursor",
        args: ["--version"],
        app: "Cursor" as const,
        capabilities: ["chat", "filesystem", "coding"] as BrainRuntimeCapability[]
      }
    ];

    return Promise.all(
      configs.map(async (config) => {
        const result = await this.runCommand(config.command, config.args, 3000);
        const appPresent = config.app ? this.appExists(config.app) : false;
        const version = result.stdout.trim().split(/\s+/)[0] || undefined;
        return {
          id: config.id,
          kind: "desktop_agent",
          name: config.name,
          provider: config.provider,
          hostId: "local",
          detectionSource: result.ok ? "cli" : appPresent ? "app" : "cli",
          health: result.ok ? "online" : appPresent ? "not_configured" : "offline",
          capabilities: result.ok ? config.capabilities : [],
          models: result.ok ? [{ id: `model.${config.provider}.default`, displayName: "Default", providerModelId: "default", default: true }] : [],
          version,
          workload: { activeRuns: 0, status: "idle" },
          actions: ["test", "rescan"],
          lastCheckedAt: this.now(),
          errorCode: result.ok ? undefined : "cli_not_found"
        } satisfies BrainRuntimeRecord;
      })
    );
  }
}

function providerCapabilities(provider: string): BrainRuntimeCapability[] {
  return provider === "openai" ? ["chat", "vision", "structured_output", "streaming"] : ["chat", "structured_output", "streaming"];
}

function defaultRunCommand(command: string, args: string[], timeoutMs: number): Promise<CommandResult> {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: timeoutMs }, (error, stdout, stderr) => {
      if (!error) {
        resolve({ ok: true, stdout: String(stdout), stderr: String(stderr), code: 0 });
        return;
      }
      const maybe = error as NodeJS.ErrnoException & { code?: number | string };
      resolve({
        ok: false,
        stdout: String(stdout ?? ""),
        stderr: String(stderr ?? maybe.message ?? ""),
        code: typeof maybe.code === "number" ? maybe.code : 1
      });
    });
  });
}

function defaultAppExists(name: "Claude" | "Cursor"): boolean {
  return fs.existsSync(`/Applications/${name}.app`);
}
