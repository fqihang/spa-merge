#!/usr/bin/env node

const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const appRoot = path.resolve(__dirname, "..");
const legacyElectronWrapperPath = path.join(appRoot, ".tmp", "SPA.app");
const vitePort = Number(process.env.SPA_VITE_PORT || 5173);
const corePort = Number(process.env.SPA_API_PORT || process.env.POA_API_PORT || 37621);
const coreHost = process.env.SPA_API_HOST || process.env.POA_API_HOST || "127.0.0.1";
const currentPid = process.pid;
const cwdCache = new Map();

const mode = process.argv[2] || "doctor";
const dryRun = process.argv.includes("--dry-run");

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});

async function main() {
  if (mode === "doctor") {
    printDoctor();
    return;
  }

  if (mode === "clean") {
    await cleanTargets({ dryRun });
    return;
  }

  if (mode === "fresh") {
    await cleanTargets({ dryRun: false });
    await startDev();
    return;
  }

  console.error(`Unknown mode: ${mode}`);
  console.error("Usage: node scripts/spa-dev-control.cjs <doctor|clean|fresh> [--dry-run]");
  process.exit(1);
}

function printDoctor() {
  const report = buildReport();

  console.log("SPA dev doctor");
  console.log(`Workspace: ${appRoot}`);
  console.log(`Expected renderer: http://127.0.0.1:${vitePort}`);
  console.log(`Expected core API: http://127.0.0.1:${corePort}`);
  console.log("");

  printListeners(report);
  printTargets(report);
  printWarnings(report);
}

async function cleanTargets(options) {
  const report = buildReport();
  printTargets(report);
  printBlockingListeners(report);

  if (report.targets.length === 0) {
    console.log("No SPA workspace dev processes matched for cleanup.");
  } else if (options.dryRun) {
    console.log("Dry run only. No processes were terminated.");
  } else {
    console.log("Sending SIGTERM to matched SPA dev processes...");
    for (const target of sortedTargetsForKill(report.targets)) {
      sendSignal(target.pid, "SIGTERM");
    }

    await delay(1200);

    const stillAlive = report.targets.filter((target) => isAlive(target.pid));
    if (stillAlive.length > 0) {
      console.log("Some processes survived SIGTERM. Sending SIGKILL...");
      for (const target of sortedTargetsForKill(stillAlive)) {
        sendSignal(target.pid, "SIGKILL");
      }
    }

    await delay(300);
    const survivors = report.targets.filter((target) => isAlive(target.pid));
    if (survivors.length > 0) {
      console.log("Cleanup completed with survivors:");
      for (const survivor of survivors) {
        console.log(formatTarget(survivor));
      }
      process.exitCode = 1;
      return;
    }
  }

  cleanLegacyElectronWrapper(options);
  console.log("Cleanup complete.");
}

async function startDev() {
  console.log("Starting SPA web dev app...");
  const apiHostForBrowser = coreHost === "0.0.0.0" ? "127.0.0.1" : coreHost;
  const env = {
    ...process.env,
    NODE_OPTIONS: mergeNodeOptions(process.env.NODE_OPTIONS, "--max-old-space-size=8192"),
    VITE_SPA_API_BASE: process.env.VITE_SPA_API_BASE || `http://${apiHostForBrowser}:${corePort}`
  };
  const child = spawn("npm", ["run", "dev:web"], {
    cwd: appRoot,
    env,
    stdio: "inherit",
    shell: process.platform === "win32"
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

function mergeNodeOptions(current, option) {
  if (!current || current.trim().length === 0) return option;
  if (current.split(/\s+/).includes(option)) return current;
  return `${current} ${option}`;
}

function buildReport() {
  const processes = readProcesses();
  const byPid = new Map(processes.map((processInfo) => [processInfo.pid, processInfo]));
  const listeners = [vitePort, corePort].map((port) => ({
    port,
    pids: getListeningPids(port),
    processes: getListeningPids(port).map((pid) => byPid.get(pid) || readProcess(pid)).filter(Boolean)
  }));
  const targetMap = new Map();

  for (const processInfo of processes) {
    const reason = classifySpaProcess(processInfo);
    if (reason) addTarget(targetMap, processInfo, reason);
  }

  for (const listener of listeners) {
    for (const processInfo of listener.processes) {
      if (isSpaRootProcess(processInfo) && processInfo.pid !== currentPid) {
        addTarget(targetMap, processInfo, `listening on SPA dev port ${listener.port}`);
      }
    }
  }

  const targets = [...targetMap.values()].sort((a, b) => a.pid - b.pid);
  const warnings = buildWarnings(processes, listeners, targets);

  return { processes, listeners, targets, warnings };
}

function addTarget(targetMap, processInfo, reason) {
  if (processInfo.pid === currentPid) return;
  const existing = targetMap.get(processInfo.pid);
  if (existing) {
    existing.reasons.add(reason);
    return;
  }
  targetMap.set(processInfo.pid, {
    ...processInfo,
    cwd: getProcessCwd(processInfo.pid),
    reasons: new Set([reason])
  });
}

function classifySpaProcess(processInfo) {
  const command = processInfo.command;

  if (command.includes("scripts/spa-dev-control.cjs")) return undefined;
  if (command.includes(path.join(appRoot, ".tmp", "SPA.app", "Contents")) || command.includes(".tmp/SPA.app/Contents")) {
    return "SPA Electron app wrapper";
  }
  if (command.includes(path.join(appRoot, "wails", "build", "bin", "spa-wails.app", "Contents", "MacOS", "SPA-Wails"))) {
    return "SPA Wails app";
  }
  if (command.includes("scripts/run-spa-electron.cjs") && isSpaRootProcess(processInfo)) return "SPA Electron launcher";
  if (command.includes("node_modules/.bin/concurrently") && command.includes("run-spa-electron.cjs") && isSpaRootProcess(processInfo)) {
    return "SPA dev supervisor";
  }
  if (command.includes("node_modules/.bin/vite") && isExactRootCwd(processInfo)) return "SPA Vite renderer";
  if (command.includes("src/core/server.ts") && isSpaRootProcess(processInfo)) return "SPA core API";
  return undefined;
}

function isSpaRootProcess(processInfo) {
  if (isExactRootCwd(processInfo)) return true;
  if (processInfo.command.includes(path.join(appRoot, ".tmp", "SPA.app"))) return true;
  if (processInfo.command.includes(path.join(appRoot, "wails", "build", "bin", "spa-wails.app"))) return true;
  if (processInfo.command.includes(path.join(appRoot, "scripts", "run-spa-electron.cjs"))) return true;
  if (processInfo.command.includes(path.join(appRoot, "src", "core", "server.ts"))) return true;
  return false;
}

function isExactRootCwd(processInfo) {
  return getProcessCwd(processInfo.pid) === appRoot;
}

function readProcesses() {
  const output = execText("ps", ["-axo", "pid=,ppid=,command="]);
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(\d+)\s+(\d+)\s+(.*)$/);
      if (!match) return undefined;
      return {
        pid: Number(match[1]),
        ppid: Number(match[2]),
        command: match[3]
      };
    })
    .filter(Boolean);
}

function readProcess(pid) {
  const output = execText("ps", ["-p", String(pid), "-o", "pid=,ppid=,command="]).trim();
  if (!output) return undefined;
  const match = output.match(/^(\d+)\s+(\d+)\s+(.*)$/);
  if (!match) return undefined;
  return {
    pid: Number(match[1]),
    ppid: Number(match[2]),
    command: match[3]
  };
}

function getListeningPids(port) {
  return uniqueNumbers(execText("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]).split(/\s+/));
}

function getProcessCwd(pid) {
  if (cwdCache.has(pid)) return cwdCache.get(pid);
  const output = execText("lsof", ["-a", "-p", String(pid), "-d", "cwd", "-Fn"]);
  const line = output.split(/\r?\n/).find((item) => item.startsWith("n"));
  const cwd = line ? line.slice(1) : "";
  cwdCache.set(pid, cwd);
  return cwd;
}

function buildWarnings(processes, listeners, targets) {
  const warnings = [];
  const targetPids = new Set(targets.map((target) => target.pid));
  const viteProcesses = processes.filter((processInfo) => processInfo.command.includes("node_modules/.bin/vite") && isExactRootCwd(processInfo));
  const unexpectedVite = viteProcesses.filter((processInfo) => {
    const match = processInfo.command.match(/--port\s+(\d+)/);
    return match && Number(match[1]) !== vitePort;
  });

  for (const processInfo of unexpectedVite) {
    warnings.push(`Vite appears to be running on an unexpected port: pid ${processInfo.pid}`);
  }

  for (const listener of listeners) {
    for (const processInfo of listener.processes) {
      if (!targetPids.has(processInfo.pid) && !isSpaRootProcess(processInfo)) {
        warnings.push(`Port ${listener.port} is occupied by a non-workspace process: pid ${processInfo.pid}`);
      }
    }
  }

  for (const processInfo of processes) {
    const reason = classifySpaProcess(processInfo);
    if (reason && processInfo.ppid === 1) {
      warnings.push(`${reason} is orphaned under launchd: pid ${processInfo.pid}`);
    }
  }

  return [...new Set(warnings)];
}

function printListeners(report) {
  console.log("Port listeners:");
  for (const listener of report.listeners) {
    if (listener.processes.length === 0) {
      console.log(`  ${listener.port}: none`);
      continue;
    }
    for (const processInfo of listener.processes) {
      const owner = processOwnerLabel(processInfo);
      console.log(`  ${listener.port}: pid ${processInfo.pid} (${owner}) ${shortCommand(processInfo.command)}`);
    }
  }
  console.log("");
}

function processOwnerLabel(processInfo) {
  if (isSpaRootProcess(processInfo)) return "spa-root";
  const cwd = getProcessCwd(processInfo.pid);
  if (cwd.startsWith(`${appRoot}${path.sep}`)) return "subproject";
  return "external";
}

function printTargets(report) {
  console.log("Matched SPA dev processes:");
  if (report.targets.length === 0) {
    console.log("  none");
    console.log("");
    return;
  }
  for (const target of report.targets) {
    console.log(formatTarget(target));
  }
  console.log("");
}

function printBlockingListeners(report) {
  const targetPids = new Set(report.targets.map((target) => target.pid));
  const blockers = [];
  for (const listener of report.listeners) {
    for (const processInfo of listener.processes) {
      if (!targetPids.has(processInfo.pid)) {
        blockers.push({ port: listener.port, processInfo });
      }
    }
  }
  if (blockers.length === 0) return;

  console.log("Port listeners that will not be terminated:");
  for (const blocker of blockers) {
    console.log(`  ${blocker.port}: pid ${blocker.processInfo.pid} ${shortCommand(blocker.processInfo.command)}`);
  }
  console.log("");
}

function printWarnings(report) {
  if (report.warnings.length === 0) {
    console.log("No drift warnings detected.");
    return;
  }
  console.log("Drift warnings:");
  for (const warning of report.warnings) {
    console.log(`  - ${warning}`);
  }
}

function formatTarget(target) {
  return [
    `  pid ${target.pid} ppid ${target.ppid}: ${[...target.reasons].join("; ")}`,
    `    cwd: ${target.cwd || "unknown"}`,
    `    cmd: ${shortCommand(target.command)}`
  ].join("\n");
}

function shortCommand(command) {
  return command.length > 180 ? `${command.slice(0, 177)}...` : command;
}

function sortedTargetsForKill(targets) {
  return [...targets].sort((a, b) => b.pid - a.pid);
}

function sendSignal(pid, signal) {
  try {
    process.kill(pid, signal);
  } catch {
    // Process already exited.
  }
}

function cleanLegacyElectronWrapper(options) {
  if (!fs.existsSync(legacyElectronWrapperPath)) return;
  if (options.dryRun) {
    console.log(`Legacy Electron wrapper would be removed: ${legacyElectronWrapperPath}`);
    return;
  }
  fs.rmSync(legacyElectronWrapperPath, { recursive: true, force: true });
  console.log(`Removed legacy Electron wrapper: ${legacyElectronWrapperPath}`);
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function execText(command, args) {
  try {
    return execFileSync(command, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    });
  } catch {
    return "";
  }
}

function uniqueNumbers(values) {
  return [...new Set(values.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0))];
}
