const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

function resolveWailsBinary() {
  if (process.env.WAILS_BIN && fs.existsSync(process.env.WAILS_BIN)) {
    return process.env.WAILS_BIN;
  }

  const pathProbe = spawnSync("wails", ["version"], { stdio: "ignore" });
  if (pathProbe.status === 0) {
    return "wails";
  }

  const goPathResult = spawnSync("go", ["env", "GOPATH"], { encoding: "utf8" });
  const goPath = goPathResult.status === 0 ? goPathResult.stdout.trim() : "";
  if (goPath) {
    const binaryName = process.platform === "win32" ? "wails.exe" : "wails";
    const goPathBinary = path.join(goPath, "bin", binaryName);
    if (fs.existsSync(goPathBinary)) {
      return goPathBinary;
    }
  }

  throw new Error("Wails CLI not found. Install Wails or set WAILS_BIN to the CLI path.");
}

const repoRoot = path.join(__dirname, "..");
const wailsDir = path.join(repoRoot, "wails");
const packageJson = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const args = withRuntimeProfileLdflags(process.argv.slice(2));
const wailsBinary = resolveWailsBinary();

function withRuntimeProfileLdflags(args) {
  if (args[0] !== "build") return args;

  const profile = process.env.SPA_WAILS_PROFILE || "local-dev";
  const repoRootB64 = Buffer.from(repoRoot, "utf8").toString("base64");
  const version = process.env.SPA_DMG_VERSION || packageJson.version || "dev";
  const runtimeFlags = [
    `-X main.buildProfile=${profile}`,
    `-X main.buildRepoRootB64=${repoRootB64}`,
    `-X main.buildProductVersion=${version}`
  ].join(" ");

  const next = [...args];
  const ldflagsIndex = next.indexOf("-ldflags");
  if (ldflagsIndex >= 0 && next[ldflagsIndex + 1]) {
    next[ldflagsIndex + 1] = `${next[ldflagsIndex + 1]} ${runtimeFlags}`.trim();
  } else {
    next.splice(1, 0, "-ldflags", runtimeFlags);
  }

  console.log(`[run-wails] runtime profile=${profile}`);
  return next;
}

const result = spawnSync(wailsBinary, args, {
  cwd: wailsDir,
  env: process.env,
  stdio: "inherit"
});

process.exit(result.status ?? 1);
