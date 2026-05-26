#!/usr/bin/env node

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.join(__dirname, "..");

const legacyElectronPaths = ["src/electron/", "scripts/run-spa-electron.cjs", ".tmp/SPA.app/"];
const wailsShellPaths = [
  "wails/",
  "scripts/run-wails.cjs",
  "scripts/wails-parity-smoke.cjs",
  "scripts/wails-verify.cjs",
  "scripts/prepare-wails-assets.cjs",
  "src/renderer/shell-bridge.ts"
];

const allowLegacyElectronEdit = process.env.SPA_ALLOW_LEGACY_ELECTRON_EDIT === "1";
const allowDualShellEdit = process.env.SPA_ALLOW_DUAL_SHELL_EDIT === "1";
const allowLegacyElectronApp = process.env.SPA_ALLOW_LEGACY_ELECTRON_APP === "1";
const legacyElectronAppPath = path.join(repoRoot, ".tmp", "SPA.app");

const changedPaths = readChangedPaths();
const legacyTouched = changedPaths.filter((filePath) => matchesAny(filePath, legacyElectronPaths));
const wailsTouched = changedPaths.filter((filePath) => matchesAny(filePath, wailsShellPaths));
const errors = [];

if (legacyTouched.length > 0 && !allowLegacyElectronEdit) {
  errors.push(
    [
      "Legacy Electron shell files are frozen.",
      "Future shell work should target Wails + Go. If this is an explicit Electron hotfix/removal, rerun with SPA_ALLOW_LEGACY_ELECTRON_EDIT=1.",
      `Touched Electron paths: ${legacyTouched.join(", ")}`
    ].join("\n")
  );
}

if (fs.existsSync(legacyElectronAppPath) && !allowLegacyElectronApp) {
  errors.push(
    [
      "Generated legacy Electron app bundle still exists.",
      "Remove it with `npm run dev:clean` so macOS cannot relaunch the stale Electron default window.",
      `Bundle path: ${legacyElectronAppPath}`
    ].join("\n")
  );
}

if (legacyTouched.length > 0 && wailsTouched.length > 0 && !allowDualShellEdit) {
  errors.push(
    [
      "This change touches both legacy Electron and Wails shell files.",
      "Avoid dual-maintaining shell behavior. Split the work, or rerun with SPA_ALLOW_DUAL_SHELL_EDIT=1 only for an explicit migration/removal change.",
      `Touched Wails paths: ${wailsTouched.join(", ")}`
    ].join("\n")
  );
}

const packageJson = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
for (const scriptName of ["dev", "dev:app", "dev:fresh"]) {
  const script = packageJson.scripts?.[scriptName] || "";
  if (/run-spa-electron|dev:electron/i.test(script)) {
    errors.push(`package.json script "${scriptName}" must not launch the legacy Electron shell by default.`);
  }
}

if (errors.length > 0) {
  console.error(`\n[shell-boundary] failed\n\n${errors.join("\n\n")}\n`);
  process.exit(1);
}

console.log(`[shell-boundary] passed (${changedPaths.length} changed path${changedPaths.length === 1 ? "" : "s"} checked)`);

function readChangedPaths() {
  const paths = new Set();
  for (const item of git(["diff", "--name-only", "--diff-filter=ACMRTUXB", "HEAD"])) paths.add(item);
  for (const item of git(["ls-files", "--others", "--exclude-standard"])) paths.add(item);
  return [...paths].sort();
}

function git(args) {
  try {
    return execFileSync("git", args, { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function matchesAny(filePath, prefixes) {
  return prefixes.some((prefix) => filePath === prefix.replace(/\/$/, "") || filePath.startsWith(prefix));
}
