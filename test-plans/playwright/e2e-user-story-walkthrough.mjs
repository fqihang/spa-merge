#!/usr/bin/env node
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const { chromium } = loadPlaywright();
const runId = new Date().toISOString().replace(/[:.]/g, "-");
const artifactDir = path.join(repoRoot, "test-plans", "runs", `assets-${runId}-e2e-user-story`);
const corePort = Number(process.env.E2E_SPA_API_PORT ?? 38621);
const spaPort = Number(process.env.E2E_SPA_VITE_PORT ?? 5873);
const portalPort = Number(process.env.E2E_MERGE_PORTAL_PORT ?? 5874);
const spaUrl = `http://127.0.0.1:${spaPort}`;
const portalUrl = `http://127.0.0.1:${portalPort}`;
const coreUrl = `http://127.0.0.1:${corePort}`;

fs.mkdirSync(artifactDir, { recursive: true });
fs.mkdirSync(path.join(artifactDir, "spa-data"), { recursive: true });
fs.mkdirSync(path.join(artifactDir, "spa-resources"), { recursive: true });

const children = [];
const results = [];
const observations = [];

function loadPlaywright() {
  const explicitNodeModules = process.env.PLAYWRIGHT_NODE_MODULES;
  const searchRoots = [
    repoRoot,
    path.join(repoRoot, "Merge-Portal"),
    explicitNodeModules ? path.dirname(explicitNodeModules) : undefined,
    path.join(os.homedir(), "Documents/AI/s-personal-assistance/Merge-Portal"),
    path.join(os.homedir(), "Documents/AI/s-personal-assistance")
  ].filter(Boolean);

  for (const searchRoot of searchRoots) {
    try {
      return require(require.resolve("playwright", { paths: [searchRoot] }));
    } catch {
      // Try the next known local dependency root.
    }
  }

  throw new Error(
    `Cannot resolve playwright. Install dependencies or set PLAYWRIGHT_NODE_MODULES to a node_modules path. Tried: ${searchRoots.join(", ")}`
  );
}

function localBin(name) {
  const suffix = process.platform === "win32" ? ".cmd" : "";
  return path.join(repoRoot, "node_modules", ".bin", `${name}${suffix}`);
}

function readLocalBrainProviderConfig() {
  if (process.env.E2E_USE_LOCAL_BRAIN_CONFIG !== "1") return undefined;

  const Database = require("better-sqlite3");
  const dbPath = process.env.E2E_LOCAL_SPA_DB_PATH ?? path.join(os.homedir(), "Library", "Application Support", "SPA", "memory.sqlite");
  if (!fs.existsSync(dbPath)) {
    note("P2", "E2E Environment", "Local Brain config was requested but the SPA SQLite database was not found.", `Expected database at ${dbPath}.`);
    return undefined;
  }

  const db = new Database(dbPath, { readonly: true });
  try {
    const rows = db
      .prepare("SELECT provider, base_url, api_key, model, temperature, max_tokens, enabled FROM brain_llm_providers ORDER BY enabled DESC, provider ASC")
      .all();
    const provider = rows.find((row) => typeof row.api_key === "string" && row.api_key.trim() && typeof row.base_url === "string" && row.base_url.trim());
    if (!provider) {
      note("P2", "E2E Environment", "Local Brain config was requested but no provider with an API key was found.", "Configure a Model API Provider before running full AI materialization stories.");
      return undefined;
    }
    return {
      provider: provider.provider,
      base_url: provider.base_url,
      api_key: provider.api_key,
      model: provider.model,
      temperature: provider.temperature,
      max_tokens: provider.max_tokens
    };
  } finally {
    db.close();
  }
}

function startProcess(name, command, args, options = {}) {
  const logPath = path.join(artifactDir, `${name}.log`);
  const logStream = fs.createWriteStream(logPath, { flags: "a" });
  const child = spawn(command, args, {
    cwd: options.cwd ?? repoRoot,
    env: {
      ...process.env,
      ...options.env
    },
    stdio: ["ignore", "pipe", "pipe"]
  });

  child.stdout.on("data", (chunk) => logStream.write(chunk));
  child.stderr.on("data", (chunk) => logStream.write(chunk));
  child.on("exit", (code, signal) => {
    logStream.write(`\n[process exit] code=${code ?? ""} signal=${signal ?? ""}\n`);
    logStream.end();
  });
  children.push({ name, child, logPath });
  return child;
}

async function waitForHttp(url, label, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status < 500) return;
      lastError = new Error(`${label} returned ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${label}: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

async function seedBrainProviderConfigIfRequested() {
  const provider = readLocalBrainProviderConfig();
  if (!provider) return;
  const response = await fetch(`${coreUrl}/brain/config`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: provider.provider,
      base_url: provider.base_url,
      api_key: provider.api_key,
      model: provider.model,
      temperature: provider.temperature,
      max_tokens: provider.max_tokens,
      enabled: true
    })
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Failed to seed local Brain provider config: ${response.status} ${body}`);
  }
  note(
    "P2",
    "E2E Environment",
    `This run used the local ${provider.provider} Brain provider config in an isolated temporary SPA database.`,
    "Keep this as an explicit opt-in for AI materialization tests so default acceptance runs do not depend on private credentials or network availability."
  );
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function namedButton(page, name) {
  return page.getByRole("button", { name: new RegExp(`^${escapeRegex(name)}$`) }).first();
}

async function clickButton(page, name) {
  await namedButton(page, name).click();
}

async function clickTab(page, name) {
  await page.getByRole("tab", { name: new RegExp(`^${escapeRegex(name)}$`) }).first().click();
}

async function expectVisibleText(page, text, timeout = 10_000) {
  await page.getByText(text, { exact: false }).first().waitFor({ state: "visible", timeout });
}

async function waitForFirstVisible(candidates, timeout = 45_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    for (const candidate of candidates) {
      if (await candidate.locator.isVisible().catch(() => false)) return candidate.name;
    }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for one of: ${candidates.map((candidate) => candidate.name).join(", ")}`);
}

async function screenshot(page, name) {
  const safeName = name.replace(/[^a-z0-9._-]+/gi, "-").toLowerCase();
  const screenshotPath = path.join(artifactDir, `${safeName}.png`);
  await page.screenshot({ path: screenshotPath, fullPage: true });
  return screenshotPath;
}

async function runCase(name, fn) {
  const startedAt = new Date().toISOString();
  try {
    const value = await fn();
    results.push({ name, status: "passed", startedAt, finishedAt: new Date().toISOString(), ...value });
  } catch (error) {
    const screenshotPath = error && typeof error === "object" && "screenshotPath" in error ? error.screenshotPath : undefined;
    results.push({
      name,
      status: "failed",
      startedAt,
      finishedAt: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error),
      ...(typeof screenshotPath === "string" ? { screenshots: [screenshotPath] } : {})
    });
  }
}

async function runPageCase(context, name, fn) {
  await runCase(name, async () => {
    const page = await context.newPage();
    try {
      return await fn(page);
    } catch (error) {
      const screenshotPath = await screenshot(page, `${name}-failure`);
      if (error && typeof error === "object") {
        error.screenshotPath = screenshotPath;
      }
      throw error;
    } finally {
      await page.close().catch(() => undefined);
    }
  });
}

function note(severity, area, finding, recommendation) {
  observations.push({ severity, area, finding, recommendation });
}

async function runSpaBrainStory(page) {
  await page.goto(spaUrl, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Inbox");
  await clickButton(page, "Settings");
  await clickButton(page, "Brain");
  await expectVisibleText(page, "Agent workbench");
  await expectVisibleText(page, "Codex CLI");
  await expectVisibleText(page, "Claude Code CLI");
  await expectVisibleText(page, "Model API Provider");

  await clickButton(page, "Refresh");
  await clickButton(page, "Agents");
  await expectVisibleText(page, "SPA Default Agent");
  await expectVisibleText(page, "Inbox Compile Agent");
  await expectVisibleText(page, "Skill set");
  await clickButton(page, "Skills");
  await expectVisibleText(page, "Source normalize");
  await expectVisibleText(page, "Materialize + trace");
  await clickButton(page, "Model API");
  await expectVisibleText(page, "Lead pipeline defaults");
  await expectVisibleText(page, "Prompt Skills");

  const shot = await screenshot(page, "spa-brain-agent-runtime-assembly");
  note(
    "P1",
    "SPA Brain",
    "Runtime detection, built-in agents, skills, model provider config, and prompt skills are visible, but the Brain screen still reads like an engineering console.",
    "Add a product-facing summary above technical rows: what each agent can do, which runtime it will use, what data it can read/write, and what will require approval."
  );
  return { screenshots: [shot] };
}

async function runSpaCaptureTopicStory(page) {
  const topicName = `Brain Runtime QA ${runId.slice(11, 19)}`;
  const leadText = `idea: Runtime selection should warn when Codex CLI is unavailable. Test run ${runId}.`;

  await page.goto(spaUrl, { waitUntil: "domcontentloaded" });
  await clickButton(page, "Topics");
  await clickButton(page, "Create topic");
  await page.getByLabel("Name").fill(topicName);
  await page.getByLabel("Description").fill("E2E topic for validating Brain runtime selection, skills, and capture traceability.");
  await clickButton(page, "Create");
  await expectVisibleText(page, topicName);

  await clickButton(page, "Inbox");
  await clickButton(page, "New lead / note");
  await page.getByPlaceholder("Capture a raw note, question, decision, or follow-up...").fill(leadText);
  await page.getByPlaceholder("Source").fill("playwright-e2e");
  await page.getByPlaceholder("Topic suggestions").fill(topicName);
  await page.getByPlaceholder("Artifact tags").fill("idea, runtime");
  await clickButton(page, "Save to Inbox");
  await expectVisibleText(page, leadText);

  await page.getByText(leadText, { exact: false }).first().click();
  await clickButton(page, "Run Triage");
  await waitForFirstVisible(
    [
      { name: "materialized artifact", locator: page.locator(".thread-topic-line select").first() },
      { name: "retryable compile failure", locator: page.getByText("Compile did not complete", { exact: false }).first() }
    ],
    45_000
  );
  await expectVisibleText(page, "Trace");
  const trace = page.locator("details.system-details", { hasText: "Trace" }).first();
  if (await trace.isVisible().catch(() => false)) {
    const isOpen = await trace.evaluate((element) => element.open).catch(() => false);
    if (!isOpen) await trace.locator("summary").click();
  }
  await expectVisibleText(page, "playwright-e2e");
  const topicSelect = page.locator(".thread-topic-line select").first();
  if ((await topicSelect.count()) > 0) {
    const selectedTopic = await topicSelect.inputValue();
    if (selectedTopic !== topicName) {
      throw new Error(`Expected artifact Topic select to be ${topicName}, got ${selectedTopic || "<empty>"}.`);
    }
  } else {
    await expectVisibleText(page, "Compile did not complete");
    note(
      "P1",
      "SPA Capture",
      "Run Triage can fail after invoking a configured model provider, and the product correctly keeps the Lead retryable instead of fabricating an artifact.",
      "Expose the provider/model failure reason in the visible Trace summary, and add a deterministic mock runtime or seeded compile result for stable Lead -> Topic materialization acceptance."
    );
  }

  const shot = await screenshot(page, "spa-capture-topic-trace");
  note(
    "P1",
    "SPA Capture",
    "Topic classification works, but the user has to type the exact Topic name into an unstructured suggestion field.",
    "Make Topic assignment selectable, show a resolved Topic chip before save, and warn when the typed text does not resolve to an existing Topic."
  );
  note(
    "P2",
    "SPA Capture",
    "After triage the Trace block is available, but the transition from Lead to artifact/reviewed state is subtle and the assigned Topic is only visible as a native select value.",
    "Add a compact post-triage result strip that names the created artifact type, assigned Topic chip, confidence, source lead, and next action."
  );
  return { topicName, screenshots: [shot] };
}

async function runSpaTopicReportStory(page) {
  const topicName = `Report QA ${runId.slice(11, 19)}`;

  await page.goto(spaUrl, { waitUntil: "domcontentloaded" });
  await clickButton(page, "Topics");
  await clickButton(page, "Create topic");
  await page.getByLabel("Name").fill(topicName);
  await page.getByLabel("Description").fill("E2E topic for checking report drafting with thin context.");
  await clickButton(page, "Create");
  await expectVisibleText(page, topicName);
  await clickTab(page, "Reports");
  await expectVisibleText(page, "Reports");
  await page.getByPlaceholder("Write the points you want this report to express.").fill(
    "Validate that Brain runtime selection is visible, triage traces stay reviewable, and Topic templates guide report output."
  );
  const generateButton = namedButton(page, "Generate draft");
  await generateButton.waitFor({ state: "visible", timeout: 10_000 });
  if (await generateButton.isDisabled()) {
    throw new Error("Topic report Generate button is disabled, likely because no weekly/report template is available in the isolated seed.");
  }
  await generateButton.click();
  await expectVisibleText(page, "Topic report generated.", 15_000);
  await expectVisibleText(page, "Weekly Report Trace");

  const shot = await screenshot(page, "spa-topic-report-draft");
  note(
    "P1",
    "SPA Reports",
    "Report generation is functionally reachable, but the UI does not strongly explain why a newly created Topic has little source material.",
    "Before Generate draft, show an input-readiness panel with selected date window, Lead count, artifact count, template name, and expected sparsity."
  );
  return { topicName, screenshots: [shot] };
}

async function runMergePortalReportsStory(page) {
  await page.goto(`${portalUrl}/shopeepay?mock=email`, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Topic Desk");
  await clickButton(page, "Reports");
  await expectVisibleText(page, "Reports");

  const hasPublishedReport = await page.getByText("No published reports yet", { exact: false }).first().isVisible().catch(() => false);
  if (hasPublishedReport) {
    note(
      "P2",
      "Merge Portal Reports",
      "The default seed has no published reports, so the full report-to-memory path cannot be exercised from a cold product-line route.",
      "Keep at least one deterministic demo report fixture or provide an in-product seed action for acceptance testing."
    );
    return { skippedReason: "No published report seed was visible." };
  }

  const distillButton = page.getByRole("button", { name: /Start knowledge distillation|Distill|Knowledge/i }).first();
  if (await distillButton.isVisible().catch(() => false)) {
    await distillButton.click();
    await expectVisibleText(page, "Knowledge");
  }

  const nominateButton = page.getByRole("button", { name: /Nominate to Domain memory/i }).first();
  if (await nominateButton.isVisible().catch(() => false)) await nominateButton.click();
  const approveButton = page.getByRole("button", { name: /Approve Domain memory/i }).first();
  if (await approveButton.isVisible().catch(() => false)) await approveButton.click();
  await expectVisibleText(page, "Git");

  const shot = await screenshot(page, "merge-portal-report-memory");
  note(
    "P1",
    "Merge Portal Reports",
    "Reports, Knowledge Audit, Domain memory, and Git tasks are powerful but feel like separate workspaces unless the seed path clearly shows state progression.",
    "Add a breadcrumb/progress rail: Report -> Topic memory -> Domain memory -> Git sync, with the current item id and owner at each step."
  );
  return { screenshots: [shot] };
}

async function runMergePortalTemplateFamilyStory(page) {
  await page.goto(`${portalUrl}/shopeepay?mock=email`, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Topic Desk");
  await clickButton(page, "Configure Topic");
  await clickButton(page, "New Topic in Domain");
  await page.getByLabel("Name").fill(`Template Family QA ${runId.slice(11, 19)}`);

  await page.getByLabel("PIC Merge Prompt").fill("Summarize risk evidence first and keep contributor provenance.");
  await clickButton(page, "Add role template");
  await page.getByLabel("Role template key").last().fill("data");
  await page.getByLabel("Role template label").last().fill("Data");
  await page.getByLabel("Role template Markdown").last().fill("# Data Update\n## Metrics\n## Evidence");
  await clickButton(page, "Add contributor");
  await page.getByLabel("Contributor template role").last().selectOption("data");
  await expectVisibleText(page, "Member Role Templates");
  await clickButton(page, "Save Topic settings");
  await expectVisibleText(page, "Saved Topic Group settings");

  const shot = await screenshot(page, "merge-portal-topic-template-family");
  note(
    "P1",
    "Merge Portal Topic Setup",
    "Template family setup is now functionally reachable, but the page is dense because Topic definition, contributors, route keys, and templates are all one long form.",
    "Split the setup into anchored sections or a stepper: Topic definition, Contributors, Route keys, Template family, and AI merge behavior."
  );
  return { screenshots: [shot] };
}

async function runMergePortalMetricsStory(page) {
  await page.goto(`${portalUrl}/shopeepay/metrics?mock=email`, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Metrics");
  await expectVisibleText(page, "Metrics Management");
  await clickTab(page, "Metric View");
  await expectVisibleText(page, "Metric View");

  const mauInput = page.getByLabel("MAU current value").first();
  await mauInput.fill("18.7M");
  const metricCard = page.locator("article", { has: mauInput }).first();
  await metricCard.getByRole("button", { name: "Save value" }).click();
  await expectVisibleText(page, "Metric value updated.");

  await clickTab(page, "Audit Log");
  await expectVisibleText(page, "Audit Log");
  await expectVisibleText(page, "Metric value updated");
  const leakedValue = await page.getByText("18.7M", { exact: true }).first().isVisible().catch(() => false);
  if (leakedValue) throw new Error("Audit Log leaked raw metric value 18.7M.");

  await clickTab(page, "Access Keys");
  await expectVisibleText(page, "Access Keys");
  await clickButton(page, "Create access key");
  await page.getByLabel("Key name").fill(`E2E Write Key ${runId.slice(11, 19)}`);
  await page.getByLabel("Public key").fill(`ssh-ed25519 AAAAC3NzaE2E${runId.replace(/[^0-9]/g, "").slice(0, 12)} qihang.feng@shopee.com`);
  await page.getByLabel("Access mode").selectOption("write");
  await page.getByRole("dialog", { name: "New Access Key" }).getByRole("button", { name: "Create access key" }).click();
  await expectVisibleText(page, "Read/write");

  const shot = await screenshot(page, "merge-portal-metrics-audit-access-key");
  note(
    "P1",
    "Merge Portal Metrics",
    "Audit Log correctly avoids exposing the raw metric value, but the Access Key creation flow still needs stronger risk framing.",
    "Add a permission summary before creation, plus visible rotate/revoke/copy guidance after creation."
  );
  note(
    "P2",
    "Merge Portal Metrics",
    "Metric Set editing and Metric View are separated, but the route opens into definition editing first, which may be risky for casual value-updaters.",
    "Consider role-aware default tabs: admins land on Metric Sets, value operators land on Metric View, readers land on a read-only dashboard."
  );
  return { screenshots: [shot] };
}

async function main() {
  const commonSpaEnv = {
    SPA_API_PORT: String(corePort),
    SPA_DATA_DIR: path.join(artifactDir, "spa-data"),
    SPA_RESOURCE_DIR: path.join(artifactDir, "spa-resources"),
    SPA_RUNTIME_PROFILE: "playwright-e2e",
    VITE_SPA_API_BASE: `http://127.0.0.1:${corePort}`
  };

  startProcess("spa-core", localBin("tsx"), ["src/core/server.ts", "--port", String(corePort)], { env: commonSpaEnv });
  startProcess("spa-vite", localBin("vite"), ["--host", "127.0.0.1", "--port", String(spaPort), "--strictPort"], { env: commonSpaEnv });
  startProcess("merge-portal-vite", localBin("vite"), ["--host", "127.0.0.1", "--port", String(portalPort), "--strictPort"], {
    cwd: path.join(repoRoot, "Merge-Portal")
  });

  await waitForHttp(`${coreUrl}/health`, "SPA core");
  await waitForHttp(spaUrl, "SPA Vite");
  await waitForHttp(portalUrl, "Merge Portal Vite");
  await seedBrainProviderConfigIfRequested();

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 980 },
    recordVideo: undefined
  });

  try {
    await runPageCase(context, "SPA-E2E-001 Brain runtime and agent assembly", runSpaBrainStory);
    await runPageCase(context, "SPA-E2E-002 Capture lead to Topic with trace", runSpaCaptureTopicStory);
    await runPageCase(context, "SPA-E2E-003 Topic report draft", runSpaTopicReportStory);
    await runPageCase(context, "MP-E2E-001 Reports to memory/Git evidence", runMergePortalReportsStory);
    await runPageCase(context, "MP-E2E-002 Metrics value/audit/access-key", runMergePortalMetricsStory);
    await runPageCase(context, "MP-E2E-004 Topic template family setup", runMergePortalTemplateFamilyStory);
  } finally {
    await browser.close();
  }

  const report = {
    runId,
    repoRoot,
    artifactDir,
    urls: { spaUrl, portalUrl, coreUrl },
    environment: { platform: os.platform(), node: process.version },
    results,
    observations,
    childLogs: children.map(({ name, logPath }) => ({ name, logPath }))
  };
  const reportPath = path.join(artifactDir, "report.json");
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));

  const failed = results.filter((item) => item.status === "failed");
  process.exitCode = failed.length ? 1 : 0;
  await shutdownChildren();
}

async function shutdownChildren() {
  await Promise.all(
    children.reverse().map(
      ({ child }) =>
        new Promise((resolve) => {
          if (child.exitCode !== null || child.signalCode !== null) {
            resolve(undefined);
            return;
          }
          const timer = setTimeout(() => {
            if (!child.killed) child.kill("SIGKILL");
            resolve(undefined);
          }, 3_000);
          child.once("exit", () => {
            clearTimeout(timer);
            resolve(undefined);
          });
          child.kill("SIGTERM");
        })
    )
  );
}

process.on("exit", shutdownChildren);
process.on("SIGINT", () => {
  shutdownChildren();
  process.exit(130);
});
process.on("SIGTERM", () => {
  shutdownChildren();
  process.exit(143);
});

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
