import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
const requireFromMergePortal = createRequire(new URL("../../Merge-Portal/package.json", import.meta.url));
const { chromium } = requireFromMergePortal("playwright");

const runStamp = process.env.ACCEPTANCE_RUN_STAMP ?? new Date().toISOString().replace(/[:.]/g, "-");
const runCommit = process.env.GIT_COMMIT?.slice(0, 7) ?? "local";
const runId = process.env.ACCEPTANCE_RUN_ID ?? `2026-05-26-main-${runCommit}-${runStamp}-deep-acceptance`;
const artifactDir = process.env.ACCEPTANCE_ARTIFACT_DIR
  ? path.resolve(process.env.ACCEPTANCE_ARTIFACT_DIR)
  : path.join(repoRoot, "test-plans", "runs", `assets-${runId}`);
mkdirSync(artifactDir, { recursive: true });
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const npxCommand = process.platform === "win32" ? "npx.cmd" : "npx";

const screenshots = [];
const steps = [];
const failures = [];
const childProcesses = [];
let cleanupStarted = false;

async function cleanupAndExit(reason, exitCode) {
  if (cleanupStarted) return;
  cleanupStarted = true;
  failures.push(`Process interrupted by ${reason}`);
  await stopProcesses();
  process.exit(exitCode);
}

process.once("SIGINT", () => {
  void cleanupAndExit("SIGINT", 130);
});
process.once("SIGTERM", () => {
  void cleanupAndExit("SIGTERM", 143);
});
process.once("uncaughtException", (error) => {
  console.error(error);
  void cleanupAndExit(`uncaughtException: ${error instanceof Error ? error.message : String(error)}`, 1);
});
process.once("unhandledRejection", (reason) => {
  console.error(reason);
  void cleanupAndExit(`unhandledRejection: ${reason instanceof Error ? reason.message : String(reason)}`, 1);
});

function recordStep(name, status = "passed", detail = "") {
  steps.push({ name, status, detail });
  if (status !== "passed") failures.push(`${name}: ${detail}`);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(address.port));
    });
  });
}

async function waitForUrl(url, label, timeoutMs = 60_000) {
  const startedAt = Date.now();
  let lastError = "";
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.status < 500) return;
      lastError = `${response.status} ${response.statusText}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for ${label} at ${url}: ${lastError}`);
}

function startProcess(label, command, args, env) {
  const logPath = path.join(artifactDir, `${label}.log`);
  const log = createWriteStream(logPath, { flags: "a" });
  let logClosed = false;
  const closeLog = () => {
    if (logClosed) return;
    logClosed = true;
    log.end();
  };
  const child = spawn(command, args, {
    cwd: repoRoot,
    env,
    stdio: ["ignore", "pipe", "pipe"]
  });
  child.stdout.on("data", (chunk) => log.write(chunk));
  child.stderr.on("data", (chunk) => log.write(chunk));
  child.on("error", (error) => {
    failures.push(`${label} spawn failed: ${error.message}`);
    log.write(`\n[error] ${error.stack ?? error.message}\n`);
    closeLog();
  });
  child.on("exit", (code, signal) => {
    if (!logClosed) log.write(`\n[exit] code=${code ?? ""} signal=${signal ?? ""}\n`);
    closeLog();
  });
  childProcesses.push({ child, label, logPath });
  return child;
}

async function stopProcesses() {
  await Promise.all(
    childProcesses.map(
      ({ child }) =>
        new Promise((resolve) => {
          if (child.exitCode !== null || child.signalCode || child.pid === undefined) {
            resolve();
            return;
          }
          const timer = setTimeout(() => {
            child.kill("SIGKILL");
            resolve();
          }, 5_000);
          child.once("exit", () => {
            clearTimeout(timer);
            resolve();
          });
          try {
            child.kill("SIGINT");
          } catch {
            clearTimeout(timer);
            resolve();
          }
        })
    )
  );
}

async function attachPageDiagnostics(page, label) {
  page.on("pageerror", (error) => failures.push(`${label} pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`${label} console.error: ${message.text()}`);
  });
}

async function expectVisibleText(page, text, options = {}) {
  await page.getByText(text, { exact: options.exact ?? true }).first().waitFor({ state: "visible", timeout: options.timeout ?? 15_000 });
}

async function expectNoVisible(locator, label) {
  const count = await locator.count();
  for (let index = 0; index < count; index += 1) {
    if (await locator.nth(index).isVisible()) {
      throw new Error(`${label} should not be visible`);
    }
  }
}

async function clickButton(page, name) {
  await page.getByRole("button", { name: new RegExp(`^${escapeRegex(name)}$`) }).first().click();
}

async function expectInputValue(page, label, expected) {
  const locator = page.getByLabel(label, { exact: true }).last();
  await locator.waitFor({ state: "visible", timeout: 15_000 });
  const value = await locator.inputValue();
  if (value !== expected) {
    throw new Error(`${label} value mismatch. Expected ${JSON.stringify(expected)}, got ${JSON.stringify(value)}`);
  }
}

async function screenshot(page, name) {
  const filePath = path.join(artifactDir, `${name}.png`);
  await page.screenshot({ path: filePath, fullPage: true });
  screenshots.push(filePath);
}

async function runSpaAcceptance(browser, spaUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await attachPageDiagnostics(page, "SPA");
  await page.goto(spaUrl, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "SPA");
  await expectNoVisible(page.getByRole("button", { name: /^Gaps$/ }), "SPA Gaps navigation");
  await clickButton(page, "Settings");
  await clickButton(page, "Brain");
  await expectVisibleText(page, "Agent workbench");
  await expectVisibleText(page, "Codex CLI");
  await expectVisibleText(page, "Claude Code CLI");
  await expectVisibleText(page, "Model API Provider");
  await clickButton(page, "Agents");
  await expectVisibleText(page, "Inbox Compile Agent");
  await expectVisibleText(page, "Skill set");
  await clickButton(page, "Skills");
  await expectVisibleText(page, "Source normalize");
  await expectVisibleText(page, "Topic report draft");
  await screenshot(page, "spa-brain-runtime-agent-skill");
  await context.close();
  recordStep("SPA Brain runtime / agent / skill surface");
}

async function runSpaMergePortalCommunication(browser, spaUrl, mergePortalUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await attachPageDiagnostics(page, "SPA Merge Portal communication");
  await page.goto(spaUrl, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "SPA");

  await clickButton(page, "Settings");
  await clickButton(page, "Integrations");
  await page.getByRole("button", { name: /Merge Portal/ }).first().click();

  const portalDomain = page.getByLabel("Portal Domain", { exact: true }).last();
  await portalDomain.waitFor({ state: "visible", timeout: 15_000 });
  await portalDomain.fill(mergePortalUrl);
  await clickButton(page, "Save Portal Domain");
  await expectVisibleText(page, "Merge Portal domain saved.");

  await page.getByLabel("Route Key", { exact: true }).last().fill("merge-t-payment-processing-payment-processing-jenson");
  await clickButton(page, "Fetch");
  await expectVisibleText(page, "Merge Portal route resolved for Payment Processing.");
  await expectVisibleText(page, "Payment Processing");
  await expectVisibleText(page, "Jenson");
  await expectVisibleText(page, "portal_api");
  await screenshot(page, "spa-merge-portal-pair-preview-communication");

  await context.close();
  recordStep("SPA to Merge Portal pair preview communication");
}

async function runMergePortalDeepLinks(browser, mergePortalUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await attachPageDiagnostics(page, "Merge Portal deep links");

  await page.goto(`${mergePortalUrl}/shopeepay/super-admin?mock=qihang.feng@shopee.com`, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Super Admin");
  await page.getByLabel("Product line admin context").waitFor({ state: "visible", timeout: 15_000 });
  await expectVisibleText(page, "ShopeePay");
  await expectVisibleText(page, "New Domain");
  await expectNoVisible(page.getByRole("heading", { name: /^Topic Desk$/ }), "Topic Desk heading on Super Admin deep link");
  await screenshot(page, "merge-portal-super-admin-deeplink");

  await page.goto(`${mergePortalUrl}/shopeepay/topic-setup?mock=qihang.feng@shopee.com`, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Topic Setup");
  await expectVisibleText(page, "Topic Group");
  await expectVisibleText(page, "New Topic");
  await expectNoVisible(page.getByRole("heading", { name: /^Topic Desk$/ }), "Topic Desk heading on Topic Setup deep link");
  await screenshot(page, "merge-portal-topic-setup-deeplink");

  await context.close();
  recordStep("Merge Portal Super Admin and Topic Setup deep links");
}

async function runMergePortalPersistence(browser, mergePortalUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  const page = await context.newPage();
  await attachPageDiagnostics(page, "Merge Portal persistence");

  await page.goto(`${mergePortalUrl}/shopeepay/super-admin?mock=qihang.feng@shopee.com`, { waitUntil: "domcontentloaded" });
  await page.locator("button.topic-tree-select").filter({ hasText: "Payment Processing" }).first().click();
  await clickButton(page, "New Topic in Domain");
  await page.getByLabel("Topic ID key").fill("payment-processing.risk-ops-ui");
  await page.getByLabel("Name").fill("Payment Processing Risk Ops UI");
  await clickButton(page, "Add contributor");
  await page.getByLabel("Member name").last().fill("Risk Ops UI PIC");
  await page.getByLabel("Member role").last().selectOption("pic");
  const templatePath = path.join(artifactDir, "risk-ops-ui-template.md");
  writeFileSync(templatePath, "Risk Ops UI Weekly\nSignals:\nDecisions:\n");
  await page.getByLabel("Import report template file").setInputFiles(templatePath);
  await clickButton(page, "Save Topic settings");
  await expectVisibleText(page, "Saved Topic Group settings");
  await expectVisibleText(page, "merge-t-payment-processing-risk-ops-ui-risk-ops-ui-pic");

  await page.reload({ waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Super Admin");
  await expectVisibleText(page, "Payment Processing Risk Ops UI");
  await page.locator("button.topic-tree-select").filter({ hasText: "Payment Processing Risk Ops UI" }).first().click();
  await expectInputValue(page, "Topic ID key", "payment-processing.risk-ops-ui");
  await expectInputValue(page, "Name", "Payment Processing Risk Ops UI");
  await expectInputValue(page, "Member name", "Risk Ops UI PIC");
  await expectVisibleText(page, "merge-t-payment-processing-risk-ops-ui-risk-ops-ui-pic");
  await expectInputValue(page, "Template document text", "Risk Ops UI Weekly\nSignals:\nDecisions:\n");
  await screenshot(page, "merge-portal-topic-setup-persistence");
  await context.close();
  recordStep("Merge Portal Topic setup persistence across reload");
}

async function runMergePortalStorageFallback(browser, mergePortalUrl) {
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await context.newPage();
  await attachPageDiagnostics(page, "Merge Portal storage fallback");
  await page.goto(`${mergePortalUrl}/shopeepay/super-admin?mock=qihang.feng@shopee.com`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => window.localStorage.setItem("merge-portal.topicGroups.v1", "{not-json"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Super Admin");
  await expectVisibleText(page, "Payment Processing");
  await screenshot(page, "merge-portal-invalid-storage-fallback");
  await context.close();
  recordStep("Merge Portal invalid Topic setup cache fallback");
}

async function runMergePortalKnowledgeAudit(browser, mergePortalUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  const page = await context.newPage();
  await attachPageDiagnostics(page, "Merge Portal Knowledge Audit");
  await page.goto(`${mergePortalUrl}/shopeepay/reports?mock=Jenson@shopee.com`, { waitUntil: "domcontentloaded" });
  await expectVisibleText(page, "Reports");
  await page.getByRole("button", { name: "Start knowledge distillation" }).first().click();
  await clickButton(page, "Approve as Topic memory");
  await clickButton(page, "Reports");
  await clickButton(page, "Knowledge Audit");
  await expectVisibleText(page, "Knowledge Audit");
  await expectVisibleText(page, "git_submit_topic_memory");
  await expectVisibleText(page, "current/memory.md", { exact: false });
  await screenshot(page, "merge-portal-knowledge-audit-topic-memory-task");
  await context.close();
  recordStep("Merge Portal report distillation to approved Topic memory Git task");
}

async function main() {
  const spaApiPort = await freePort();
  const spaPort = await freePort();
  const mergePortalPort = await freePort();
  const spaApiBase = `http://127.0.0.1:${spaApiPort}`;
  const spaUrl = `http://127.0.0.1:${spaPort}`;
  const mergePortalUrl = `http://127.0.0.1:${mergePortalPort}`;
  const env = {
    ...process.env,
    SPA_API_PORT: String(spaApiPort),
    SPA_DATA_DIR: path.join(artifactDir, "spa-data"),
    SPA_ASSET_DIR: path.join(artifactDir, "spa-assets"),
    VITE_SPA_API_BASE: spaApiBase
  };

  startProcess("spa-core", npmCommand, ["run", "core", "--", "--port", String(spaApiPort)], env);
  startProcess("spa-vite", npxCommand, ["vite", "--host", "127.0.0.1", "--port", String(spaPort), "--strictPort"], env);
  startProcess("merge-portal-vite", npmCommand, ["--prefix", "Merge-Portal", "run", "dev", "--", "--host", "127.0.0.1", "--port", String(mergePortalPort), "--strictPort"], env);

  try {
    await waitForUrl(`${spaApiBase}/health`, "SPA core");
    await waitForUrl(spaUrl, "SPA Vite");
    await waitForUrl(mergePortalUrl, "Merge Portal Vite");

    const browser = await chromium.launch({ headless: true });
    try {
      await runSpaAcceptance(browser, spaUrl);
      await runSpaMergePortalCommunication(browser, spaUrl, mergePortalUrl);
      await runMergePortalDeepLinks(browser, mergePortalUrl);
      await runMergePortalPersistence(browser, mergePortalUrl);
      await runMergePortalStorageFallback(browser, mergePortalUrl);
      await runMergePortalKnowledgeAudit(browser, mergePortalUrl);
    } finally {
      await browser.close();
    }
  } catch (error) {
    recordStep("Playwright acceptance run", "failed", error instanceof Error ? error.stack ?? error.message : String(error));
  } finally {
    await stopProcesses();
  }

  const report = {
    run_id: runId,
    spa_url: spaUrl,
    merge_portal_url: mergePortalUrl,
    artifacts: artifactDir,
    steps,
    screenshots,
    failures
  };
  writeFileSync(path.join(artifactDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);

  if (failures.length > 0) {
    console.error(JSON.stringify(report, null, 2));
    process.exitCode = 1;
    return;
  }

  console.log(JSON.stringify(report, null, 2));
}

await main();
