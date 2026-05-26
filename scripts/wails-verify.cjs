const path = require("node:path");
const { spawnSync } = require("node:child_process");

const repoRoot = path.join(__dirname, "..");
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

const steps = [
  {
    name: "Shell architecture boundary",
    command: npmCmd,
    args: ["run", "shell:guard"],
    cwd: repoRoot
  },
  {
    name: "TypeScript typecheck",
    command: npmCmd,
    args: ["run", "typecheck"],
    cwd: repoRoot
  },
  {
    name: "Unit tests",
    command: npmCmd,
    args: ["run", "test:unit"],
    cwd: repoRoot
  },
  {
    name: "Wails Go tests",
    command: "go",
    args: ["test", "./..."],
    cwd: path.join(repoRoot, "wails")
  },
  {
    name: "Wails Go race tests",
    command: "go",
    args: ["test", "-race", "./..."],
    cwd: path.join(repoRoot, "wails")
  },
  {
    name: "Wails runtime profile harness",
    command: npmCmd,
    args: ["run", "wails:profile:check"],
    cwd: repoRoot
  },
  {
    name: "Wails parity smoke",
    command: npmCmd,
    args: ["run", "wails:smoke"],
    cwd: repoRoot
  },
  {
    name: "Diagnostics harness",
    command: npmCmd,
    args: ["run", "logs:doctor"],
    cwd: repoRoot
  },
  {
    name: "Patch whitespace check",
    command: "git",
    args: ["diff", "--check"],
    cwd: repoRoot
  }
];

for (const step of steps) {
  console.log(`\n[wails-verify] ${step.name}`);
  const result = spawnSync(step.command, step.args, {
    cwd: step.cwd,
    env: process.env,
    stdio: "inherit"
  });
  if (result.status !== 0) {
    console.error(`[wails-verify] failed: ${step.name}`);
    process.exit(result.status ?? 1);
  }
}

console.log("\n[wails-verify] passed");
