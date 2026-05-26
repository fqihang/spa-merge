#!/usr/bin/env node

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");

const repoRoot = path.join(__dirname, "..");
const mode = process.argv[2] || "doctor";
const logDir = resolveLogDir();
const shellLog = path.join(logDir, "spa-shell.jsonl");
const coreLog = path.join(logDir, "spa-core.jsonl");

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});

async function main() {
  if (mode === "paths") {
    printPaths();
    return;
  }
  if (mode === "doctor") {
    printDoctor();
    return;
  }
  if (mode === "tail") {
    tailLogs();
    return;
  }
  if (mode === "bundle") {
    createBundle();
    return;
  }
  console.error("Usage: node scripts/spa-logs.cjs <paths|doctor|tail|bundle>");
  process.exit(1);
}

function printPaths() {
  console.log(`Log directory: ${logDir}`);
  console.log(`Shell log: ${shellLog}`);
  console.log(`Core log: ${coreLog}`);
}

function printDoctor() {
  printPaths();
  console.log("");
  console.log("Log files:");
  for (const filePath of [shellLog, coreLog]) {
    const stat = safeStat(filePath);
    console.log(`  ${path.basename(filePath)}: ${stat ? `${stat.size} bytes, modified ${stat.mtime.toISOString()}` : "missing"}`);
  }
  console.log("");
  console.log("Current SPA processes:");
  const processes = findProcesses("SPA-Wails|src/core/server.ts --port|\\.tmp/SPA\\.app|Electron.app/Contents/MacOS/Electron");
  if (processes.length === 0) {
    console.log("  none");
  } else {
    for (const item of processes) console.log(`  ${item}`);
  }
  console.log("");
  console.log("Recent warnings/errors:");
  const issues = [...readRecentIssues(shellLog, 6), ...readRecentIssues(coreLog, 10)].sort((a, b) => a.ts.localeCompare(b.ts)).slice(-12);
  if (issues.length === 0) {
    console.log("  none");
  } else {
    for (const issue of issues) {
      const fields = issue.fields ? ` ${JSON.stringify(issue.fields)}` : "";
      console.log(`  ${issue.ts} ${issue.source}/${issue.module} ${issue.level} ${issue.event}${fields}`);
    }
  }
}

function tailLogs() {
  fs.mkdirSync(logDir, { recursive: true });
  for (const filePath of [shellLog, coreLog]) {
    if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, "", "utf8");
  }
  const child = spawn("tail", ["-n", "80", "-f", shellLog, coreLog], {
    stdio: "inherit"
  });
  child.on("exit", (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

function createBundle() {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*$/, "Z");
  const bundleDir = path.join(repoRoot, ".tmp", `spa-debug-bundle-${stamp}`);
  const archivePath = `${bundleDir}.tar.gz`;
  fs.rmSync(bundleDir, { recursive: true, force: true });
  fs.mkdirSync(bundleDir, { recursive: true });
  copyIfExists(shellLog, path.join(bundleDir, "spa-shell.jsonl"));
  copyIfExists(coreLog, path.join(bundleDir, "spa-core.jsonl"));
  writeFile(path.join(bundleDir, "processes.txt"), findProcesses("SPA-Wails|src/core/server.ts --port|\\.tmp/SPA\\.app|Electron.app/Contents/MacOS/Electron").join("\n"));
  writeFile(path.join(bundleDir, "ports.txt"), safeExec("lsof", ["-nP", "-iTCP:37621", "-iTCP:37622", "-iTCP:37623", "-iTCP:38624", "-sTCP:LISTEN"]));
  writeFile(path.join(bundleDir, "git-status.txt"), safeExec("git", ["status", "--short"], repoRoot));
  writeFile(path.join(bundleDir, "package-scripts.json"), JSON.stringify(readPackageScripts(), null, 2));
  writeFile(
    path.join(bundleDir, "environment.txt"),
    [
      `timestamp=${new Date().toISOString()}`,
      `repo=${repoRoot}`,
      `log_dir=${logDir}`,
      `platform=${process.platform}`,
      `node=${process.version}`,
      `SPA_API_PORT=${process.env.SPA_API_PORT || ""}`,
      `POA_API_PORT=${process.env.POA_API_PORT || ""}`,
      `SPA_ROOT=${process.env.SPA_ROOT || ""}`
    ].join("\n")
  );
  safeExec("tar", ["-czf", archivePath, "-C", path.dirname(bundleDir), path.basename(bundleDir)]);
  console.log(`Debug bundle: ${archivePath}`);
}

function resolveLogDir() {
  const configured = process.env.SPA_LOG_DIR?.trim();
  if (configured) return path.resolve(configured.replace(/^~(?=$|\/|\\)/, os.homedir()));
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Logs", "SPA");
  return path.join(os.homedir(), ".spa", "logs");
}

function readRecentIssues(filePath, limit) {
  if (!fs.existsSync(filePath)) return [];
  return fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(-400)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return undefined;
      }
    })
    .filter((record) => record && (record.level === "warn" || record.level === "error"))
    .slice(-limit);
}

function findProcesses(pattern) {
  const output = safeExec("pgrep", ["-fl", pattern]);
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !line.includes("spa-logs.cjs"));
}

function readPackageScripts() {
  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
    return packageJson.scripts || {};
  } catch {
    return {};
  }
}

function copyIfExists(source, target) {
  if (!fs.existsSync(source)) return;
  fs.copyFileSync(source, target);
}

function writeFile(filePath, content) {
  fs.writeFileSync(filePath, `${content.trim()}\n`, "utf8");
}

function safeStat(filePath) {
  try {
    return fs.statSync(filePath);
  } catch {
    return undefined;
  }
}

function safeExec(command, args, cwd = repoRoot) {
  try {
    return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch (error) {
    return error.stdout?.toString?.() || "";
  }
}
