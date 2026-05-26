import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const app = readFileSync(join(root, "src/App.tsx"), "utf8");
const api = readFileSync(join(root, "src/api.ts"), "utf8");
const data = readFileSync(join(root, "src/data.ts"), "utf8");
const i18n = readFileSync(join(root, "src/i18n.ts"), "utf8");
const portalEvents = readFileSync(join(root, "src/portal-events.ts"), "utf8");
const docs = readFileSync(join(root, "docs/product-brief.md"), "utf8");
const topicDocs = readFileSync(join(root, "docs/topic-groups.md"), "utf8");
const reportPath = join(root, "..", ".tmp", "merge-portal-smoke-report.json");
const checks = [];
let reportWritten = false;

function check(name, condition, message = name) {
  checks.push({
    name,
    ok: Boolean(condition),
    checkedAt: new Date().toISOString()
  });
  assert.ok(condition, message);
}

function writeSmokeReport(status) {
  reportWritten = true;
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(
    reportPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        status,
        checkedFiles: [
          "src/App.tsx",
          "src/api.ts",
          "src/data.ts",
          "src/i18n.ts",
          "src/portal-events.ts",
          "docs/product-brief.md",
          "docs/topic-groups.md"
        ],
        checks
      },
      null,
      2
    )}\n`
  );
}

process.on("exit", (code) => {
  if (!reportWritten) writeSmokeReport(code === 0 ? "passed" : "failed");
});

const requiredDataTerms = [
  "productLines",
  "topicGroups",
  'key: "shopeepay"',
  'key: "dp"',
  'key: "payment-processing"',
  'key: "acquire-services"',
  'key: "merchant-services"',
  'key: "promotion"',
  'level: "L1"',
  "contributors",
  'role: "pic"',
  "inboxStatus",
  "pushes",
  "feedbacks",
  "compiledReports",
  "publishedReports",
  "knowledgeDistillationPromptConfigs",
  "syncSubtopicContributors"
];

const requiredUiTranslations = [
  "Topic Desk",
  "Topic Setup",
  "Super Admin",
  "Topic Group",
  "Configure Topic",
  "Open Topic setup",
  "Open Super Admin",
  "Routing tree",
  "Search group key or owner",
  "Topic Group tree",
  "Collapse",
  "Expand",
  "Insert Child",
  "Save",
  "Delete",
  "Topic ID key",
  "Contributors",
  "Weekly report template",
  "Push route",
  "Parent change would exceed the 3-level Topic limit",
  "L3 cannot have child Topic Groups",
  "Compiled Report Draft",
  "Attached signals",
  "Merge Up",
  "Merge Up to",
  "Comments",
  "Write a comment",
  "Propagates to upstream",
  "Pending pull",
  "No reports in this Topic yet",
  "No signals in this Topic yet",
  "My Work",
  "Topic Review",
  "Proposal",
  "Interesting",
  "Save revision",
  "Import file"
];

const requiredAppTerms = [
  "languageOptions",
  "getInitialLanguage",
  "persistLanguage",
  "language-control",
  "setLanguage",
  "topic-disclosure",
  "member-key-table",
  "template-section",
  "topic-setup-view",
  "super-admin-view",
  "expandedKeys",
  "aria-expanded",
  "createTranslator",
  "inboxTab",
  "compiledReport",
  "provenanceChain",
  "pushFeedbacks",
  "deskMode",
  "topicActor",
  "onQuickFeedback",
  "onCreateRevision",
  "createUsageLink",
  "saveKnowledgePromptConfig",
  "promptConfigVersion"
];

const requiredI18nTerms = [
  "languagePacks",
  "LANGUAGE_STORAGE_KEY",
  "merge-portal.language",
  'code: "zh"',
  'code: "en"',
  'code: "id"',
  '"surface.desk.title"',
  '"surface.topicSetup.title"',
  '"surface.superAdmin.title"',
  '"topicSetup.open"',
  '"superAdmin.open"',
  '"inbox.tab.reports"',
  '"inbox.tab.signals"',
  '"push.status.open"',
  '"push.status.proposal"',
  '"push.status.merged_up"',
  '"desk.mode.myWork"',
  '"desk.mode.topicReview"',
  '"feedback.kind.interesting"',
  '"revision.signal.label"',
  '"feedback.title"',
  '"feedback.mergeUp.button"',
  '"compile.section.title"',
  '"compile.generate"',
  '"compile.attachedSignals"',
  '"admin.contributors.pushRoute"',
  '"admin.template.prompt"',
  '"knowledge.prompt.title"',
  '"knowledge.prompt.version"',
  '"knowledge.prompt.systemPrompt"'
];

const requiredDecisionTerms = [];

const requiredDiagnosticTerms = [
  "PortalEvent",
  "PortalApiError",
  "PORTAL_EVENT_STORAGE_KEY",
  "createPortalRequestId",
  "recordPortalEvent",
  "listPortalEvents"
];

const requiredApiDiagnosticTerms = [
  "merge_request.create",
  "feedback.pull",
  "route.resolve",
  "unassigned_route_key",
  "invalid_route_key",
  "route_key_required"
];

const prohibitedAppTerms = [
  "ActivitySurface",
  "ActivityTab",
  'surface === "activity"'
];

const prohibitedI18nTerms = [
  '"surface.activity.title"',
  '"nav.activity"',
  '"activity.received"'
];

for (const term of requiredDataTerms) {
  check(`data includes ${term}`, data.includes(term), `Missing data invariant: ${term}`);
}

for (const term of requiredUiTranslations) {
  check(`i18n includes ${term}`, i18n.includes(term), `Missing UI translation invariant: ${term}`);
}

for (const term of requiredAppTerms) {
  check(`app includes ${term}`, app.includes(term), `Missing app wiring invariant: ${term}`);
}

for (const term of requiredI18nTerms) {
  check(`i18n includes ${term}`, i18n.includes(term), `Missing i18n invariant: ${term}`);
}

for (const term of requiredDecisionTerms) {
  check(`decision includes ${term}`, i18n.includes(term), `Missing decision outcome invariant: ${term}`);
}

for (const term of requiredDiagnosticTerms) {
  check(`portal events include ${term}`, portalEvents.includes(term), `Missing diagnostic invariant: ${term}`);
}

for (const term of requiredApiDiagnosticTerms) {
  check(`api diagnostics include ${term}`, api.includes(term), `Missing API diagnostic invariant: ${term}`);
}

for (const term of prohibitedAppTerms) {
  check(`app excludes ${term}`, !app.includes(term), `Deprecated Activity app invariant still present: ${term}`);
}

for (const term of prohibitedI18nTerms) {
  check(`i18n excludes ${term}`, !i18n.includes(term), `Deprecated Activity translation invariant still present: ${term}`);
}

check(
  "report publish shows queued async Git submit",
  i18n.includes("Git sync queued") || i18n.includes("Git 提交已入队"),
  "Report publish surface must show queued async Git submit state"
);

check(
  "report publish exposes knowledge distillation",
  i18n.includes("Start knowledge distillation") || i18n.includes("启动知识沉淀"),
  "Report publish surface must expose manual knowledge distillation entry"
);

check(
  "prototype excludes Memory Index API",
  !app.includes("Memory Index API") && !api.includes("Memory Index API") && !i18n.includes("Memory Index API"),
  "V0 must not expose a Memory Index API in the prototype"
);

check(
  "prototype excludes raw signal Git export feature",
  !app.includes("raw signals to Git") && !i18n.includes("raw signals to Git"),
  "V0 must not present raw signal export to Git as a feature"
);

check(
  "docs state two primary input lanes",
  docs.includes("Member weekly report pushes") &&
    docs.includes("Default-shared badcase and idea signals"),
  "Product brief must state the two primary input lanes"
);

check(
  "docs state Topic Group routing and layered merge",
  docs.includes("Topic Group keys") &&
    docs.includes("maximum depth L3") &&
    docs.includes("source contribution stays a `proposal`") &&
    docs.includes("usage/provenance links"),
  "Product brief must state Topic Group key routing and proposal-based layered merge"
);

check(
  "docs state signal-native feedback behavior",
  docs.includes("Signal-Native Feedback") &&
    docs.includes("Pull feedback events") &&
    docs.includes("peer members can comment directly") &&
    docs.includes("Re-pushing a compiled output requires explicit member approval"),
  "Product brief must state signal-native feedback and bounded SPA pull/compile behavior"
);

check(
  "docs state Topic Desk IA",
  docs.includes("Topic Desk") &&
    docs.includes("My Work") &&
    docs.includes("Topic Review") &&
    docs.includes("reports and signals") &&
    docs.includes("feedback events, usage links, and provenance links"),
  "Product brief must state the current Topic Desk IA"
);

check(
  "topic docs state tree and CRUD guards",
    topicDocs.includes("Topic Group keys must be unique") &&
    topicDocs.includes("V0 does not support L4") &&
    topicDocs.includes("classic collapsible L1/L2/L3 tree") &&
    topicDocs.includes("Disclosure arrows for expand/collapse") &&
    topicDocs.includes("Delete a Topic Group only after its children are removed"),
  "Topic Group doc must state unique keys, max depth, tree/settings layout, and CRUD guards"
);

writeSmokeReport("passed");

console.log(`Prototype smoke checks passed. Report: ${reportPath}`);
