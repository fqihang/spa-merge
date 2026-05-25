import assert from "node:assert/strict";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = join(root, "..");
const reportPath = join(repoRoot, ".tmp", "merge-portal-diagnostic-harness-report.json");

const files = {
  api: read("src/api.ts"),
  apiTest: read("src/api.test.ts"),
  app: read("src/App.tsx"),
  auth: read("src/auth.ts"),
  i18n: read("src/i18n.ts"),
  packageJson: read("package.json"),
  portalEvents: read("src/portal-events.ts"),
  readme: read("README.md"),
  requirements: read("../prd/requirements.md")
};

const checkedFiles = Object.values(files).map((file) => file.path);
const checks = [];
let reportWritten = false;

function read(path) {
  return {
    path,
    text: readFileSync(join(root, path), "utf8")
  };
}

function readRepo(path) {
  return readFileSync(join(repoRoot, path), "utf8");
}

function check(name, condition, metadata = {}) {
  checks.push({
    name,
    ok: Boolean(condition),
    checkedAt: new Date().toISOString(),
    ...metadata
  });
  assert.ok(condition, name);
}

function checkIncludes(name, source, term) {
  check(name, source.text.includes(term), { file: source.path, term });
}

function writeReport(status) {
  reportWritten = true;
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(
    reportPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        status,
        checkedFiles,
        checks
      },
      null,
      2
    )}\n`
  );
}

process.on("exit", (code) => {
  if (!reportWritten) writeReport(code === 0 ? "passed" : "failed");
});

const portalEventContractTerms = [
  "export type PortalEventLevel",
  "export type PortalEventCategory",
  "export type PortalEventResult",
  "export type PortalErrorCode",
  "export type PortalEvent",
  "requestId?: string",
  "errorCode?: PortalErrorCode | string",
  "idempotencyKey?: string",
  "sourceSystem?: string",
  "routeKey?: string",
  "topicKey?: string",
  "PORTAL_EVENT_STORAGE_KEY",
  "export class PortalApiError",
  "export function createPortalRequestId",
  "export function recordPortalEvent",
  "export function listPortalEvents",
  "export function clearPortalEvents"
];

const apiEventTerms = [
  "createPortalRequestId",
  "recordPortalEvent",
  "PortalApiError",
  'action: "route.preview"',
  'action: "route.resolve"',
  'action: "merge_request.create"',
  'action: "feedback.pull"',
  'category: "api"',
  'category: "route"',
  'category: "feedback"',
  "idempotencyKey: input.idempotency_key",
  "sourceSystem: \"spa\""
];

const routeErrorCodes = [
  "route_key_required",
  "invalid_route_key",
  "unassigned_route_key",
  "inactive_contributor"
];

const uiAuditTerms = [
  "recordMetricAudit",
  'action: `metric.${input.type}`',
  '"access_key"',
  '"create"',
  '"definition"',
  '"delete"',
  '"hierarchy"',
  '"value"',
  "saveMetricHierarchy",
  'action: "topic_admin.topic.save"',
  'action: "topic_admin.topic.delete"',
  'action: "topic_admin.topic.insert_child"',
  'action: "topic_admin.route_key.copy"',
  'errorCode: "clipboard_write_failed"',
  'setNotice({ key: "admin.notice.routeKeyCopyFailed" })'
];

const authAuditTerms = [
  'action: "auth.session.read"',
  'action: "auth.session.write"',
  'action: "auth.session.clear"',
  'action: "auth.mock.consume"',
  'errorCode: "auth_session_corrupt"'
];

const testCoverageTerms = [
  "clearPortalEvents",
  "listPortalEvents",
  "PortalApiError",
  "unassigned_route_key",
  "invalid_route_key",
  "merge_request.create",
  "feedback.pull",
  "route.resolve"
];

const i18nTerms = [
  '"admin.notice.routeKeyCopyFailed": "Route key copy failed"',
  '"admin.notice.routeKeyCopyFailed": "复制 route key 失败"',
  '"admin.notice.routeKeyCopyFailed": "Gagal menyalin route key"'
];

for (const term of portalEventContractTerms) checkIncludes(`portal event contract includes ${term}`, files.portalEvents, term);
for (const term of apiEventTerms) checkIncludes(`api instrumentation includes ${term}`, files.api, term);
for (const code of routeErrorCodes) {
  checkIncludes(`PortalErrorCode includes ${code}`, files.portalEvents, code);
  checkIncludes(`api emits ${code}`, files.api, code);
}
for (const term of uiAuditTerms) checkIncludes(`UI/admin audit includes ${term}`, files.app, term);
for (const term of authAuditTerms) checkIncludes(`auth audit includes ${term}`, files.auth, term);
for (const term of testCoverageTerms) checkIncludes(`api diagnostics tests include ${term}`, files.apiTest, term);
for (const term of i18nTerms) checkIncludes(`i18n includes ${term}`, files.i18n, term);

checkIncludes("README documents diagnostics", files.readme, "## Diagnostics");
checkIncludes("README documents smoke report", files.readme, "merge-portal-smoke-report.json");
checkIncludes("PRD records Merge Portal diagnostics requirement", files.requirements, "Merge Portal diagnostics requirement");
checkIncludes("package exposes diagnostic harness", files.packageJson, '"harness:diagnostics"');

const sourceFiles = listSourceFiles(join(root, "src"));
const prohibitedPatterns = [
  {
    name: "no swallowed promise catch",
    pattern: /catch\(\(\)\s*=>\s*undefined\)/g
  },
  {
    name: "no silent catch returning null",
    pattern: /catch\s*\{\s*return null;\s*\}/g
  }
];

for (const filePath of sourceFiles) {
  const text = readRepo(relative(repoRoot, filePath));
  for (const prohibited of prohibitedPatterns) {
    const matches = [...text.matchAll(prohibited.pattern)];
    check(`${prohibited.name}: ${relative(root, filePath)}`, matches.length === 0, {
      file: relative(root, filePath),
      matches: matches.length
    });
  }
}

check(
  "portal-events catch blocks stay explicitly scoped",
  countMatches(files.portalEvents.text, /catch\s*\{/g) === 3 &&
    files.portalEvents.text.includes("Diagnostics must never break the product surface.") &&
    files.portalEvents.text.includes("Diagnostics must not introduce user-facing write failures."),
  { file: files.portalEvents.path }
);

writeReport("passed");
console.log(`Merge Portal diagnostic harness passed. Report: ${reportPath}`);

function listSourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(path);
    if (!entry.isFile()) return [];
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

function countMatches(text, pattern) {
  return [...text.matchAll(pattern)].length;
}
