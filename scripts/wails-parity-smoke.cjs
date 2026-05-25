const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");

const repoRoot = path.join(__dirname, "..");
const appBinary = path.resolve(
  process.env.SPA_WAILS_APP_BINARY ||
    path.join(repoRoot, "wails", "build", "bin", "spa-wails.app", "Contents", "MacOS", "SPA-Wails")
);
const apiPort = Number(process.env.SPA_WAILS_SMOKE_PORT || 38624);
const apiBase = `http://127.0.0.1:${apiPort}`;
const finderLikePath = "/usr/bin:/bin:/usr/sbin:/sbin";
const npmPath = process.env.SPA_NPM_PATH || execFileSync("which", ["npm"], { encoding: "utf8" }).trim();

main().catch((error) => {
  console.error(`[wails-smoke] ${error.message}`);
  process.exit(1);
});

async function main() {
  if (process.platform !== "darwin") {
    throw new Error("Wails parity smoke currently supports macOS only.");
  }
  if (!fs.existsSync(appBinary)) {
    throw new Error("Missing Wails app binary. Run `npm run wails:build` first.");
  }
  if (findProcesses("SPA-Wails").length > 0) {
    throw new Error("SPA-Wails is already running. Quit it before running the smoke test.");
  }
  if (findProcesses(`src/core/server.ts --port ${apiPort}`).length > 0) {
    throw new Error(`SPA core is already running on smoke port ${apiPort}.`);
  }

  const app = spawn(appBinary, {
    cwd: "/",
    env: {
      ...process.env,
      PATH: finderLikePath,
      SPA_RUNTIME_PROFILE: "",
      SPA_NPM_PATH: npmPath,
      SPA_ROOT: repoRoot,
      SPA_API_PORT: String(apiPort),
      POA_API_PORT: String(apiPort),
      SPA_WAILS_SMOKE_AUTO_QUIT_MS: "5000"
    },
    stdio: ["ignore", "pipe", "pipe"],
    detached: false
  });

  let output = "";
  app.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  app.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  try {
    await waitForHealth();
    await expectJSON("/leads?limit=1");
    await expectJSON("/topics");
    await expectJSON("/projects");
    await expectPetNotifications();
    await waitForNoProcess("SPA-Wails", 15000);
    await waitForNoProcess(`src/core/server.ts --port ${apiPort}`, 15000);
    console.log("[wails-smoke] passed");
  } catch (error) {
    cleanup(app.pid);
    if (output.trim()) {
      console.error(output.trim());
    }
    throw error;
  }
}

async function waitForHealth() {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 15000) {
    try {
      const response = await fetch(`${apiBase}/health`);
      if (response.ok) return;
    } catch {
      // keep polling while the Wails shell starts the local core
    }
    await delay(250);
  }
  throw new Error(`SPA core did not become healthy at ${apiBase}/health`);
}

async function expectJSON(endpoint) {
  const response = await fetch(`${apiBase}${endpoint}`);
  if (!response.ok) {
    throw new Error(`${endpoint} returned HTTP ${response.status}`);
  }
  await response.json();
}

async function expectPetNotifications() {
  const settingsResponse = await fetch(`${apiBase}/settings/product`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pet_enabled: true, pet_persona: "assistant_boy" })
  });
  if (!settingsResponse.ok) {
    throw new Error(`Pet settings patch failed: ${settingsResponse.status}`);
  }

  const reminderResponse = await fetch(`${apiBase}/pet/notifications/feature-reminder`, { method: "POST" });
  if (!reminderResponse.ok) {
    throw new Error(`Pet reminder seed failed: ${reminderResponse.status}`);
  }

  const notificationResponse = await fetch(`${apiBase}/pet/notifications?limit=1`);
  if (!notificationResponse.ok) {
    throw new Error(`Pet notification list failed: ${notificationResponse.status}`);
  }
  const notifications = await notificationResponse.json();
  if (!Array.isArray(notifications) || notifications.length === 0) {
    throw new Error("Expected at least one queued Pet notification");
  }
}

async function waitForNoProcess(pattern, timeoutMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (findProcesses(pattern).length === 0) return;
    await delay(250);
  }
  const matches = findProcesses(pattern);
  throw new Error(`Process pattern still running after quit: ${matches.join("; ")}`);
}

function findProcesses(pattern) {
  try {
    const output = execFileSync("pgrep", ["-fl", pattern], { encoding: "utf8" }).trim();
    if (!output) return [];
    return output
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => !line.includes("wails-parity-smoke.cjs"));
  } catch {
    return [];
  }
}

function cleanup(pid) {
  try {
    if (pid) process.kill(pid, "SIGTERM");
  } catch {
    // process may already be gone
  }
  for (const line of findProcesses(`src/core/server.ts --port ${apiPort}`)) {
    const pid = Number(line.split(/\s+/)[0]);
    if (Number.isFinite(pid)) {
      try {
        process.kill(pid, "SIGTERM");
      } catch {
        // already gone
      }
    }
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
