import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const app = readFileSync(join(root, "src/App.tsx"), "utf8");
const data = readFileSync(join(root, "src/data.ts"), "utf8");
const i18n = readFileSync(join(root, "src/i18n.ts"), "utf8");
const docs = readFileSync(join(root, "docs/product-brief.md"), "utf8");
const topicDocs = readFileSync(join(root, "docs/topic-groups.md"), "utf8");

const requiredDataTerms = [
  "topicGroups",
  'key: "growth"',
  'key: "growth.checkout"',
  'key: "growth.checkout.refunds"',
  'level: "L1"',
  'level: "L2"',
  'level: "L3"',
  "mergeTargetKey",
  "contributors",
  "subtopic",
  'key: "mina"',
  "provenanceChain",
  'lane: "report"',
  'lane: "signal"',
  'signalKind: "badcase"',
  'signalKind: "idea"',
  'status: "open"',
  'status: "merged_up"',
  'status: "archived"',
  "inboxStatus",
  "pushes",
  "feedbacks",
  "compiledReports",
  "routeKey",
  "sourceKind"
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
  "Upload weekly template"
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
  "pushFeedbacks"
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
  '"push.status.merged_up"',
  '"feedback.title"',
  '"feedback.mergeUp.button"',
  '"compile.section.title"',
  '"compile.generate"',
  '"compile.attachedSignals"',
  '"admin.contributors.pushRoute"',
  '"admin.template.prompt"'
];

const requiredDecisionTerms = [];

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
  assert.ok(data.includes(term), `Missing data invariant: ${term}`);
}

for (const term of requiredUiTranslations) {
  assert.ok(i18n.includes(term), `Missing UI translation invariant: ${term}`);
}

for (const term of requiredAppTerms) {
  assert.ok(app.includes(term), `Missing app wiring invariant: ${term}`);
}

for (const term of requiredI18nTerms) {
  assert.ok(i18n.includes(term), `Missing i18n invariant: ${term}`);
}

for (const term of requiredDecisionTerms) {
  assert.ok(i18n.includes(term), `Missing decision outcome invariant: ${term}`);
}

for (const term of prohibitedAppTerms) {
  assert.ok(!app.includes(term), `Deprecated Activity app invariant still present: ${term}`);
}

for (const term of prohibitedI18nTerms) {
  assert.ok(!i18n.includes(term), `Deprecated Activity translation invariant still present: ${term}`);
}

assert.ok(
  docs.includes("Member weekly report pushes") &&
    docs.includes("Default-shared badcase and idea signals"),
  "Product brief must state the two primary input lanes"
);

assert.ok(
  docs.includes("Topic Group keys") &&
    docs.includes("maximum depth L3") &&
    docs.includes("Accepted material can merge upward"),
  "Product brief must state Topic Group key routing and layered merge"
);

assert.ok(
  docs.includes("Signal-Native Feedback") &&
    docs.includes("Pull feedback events") &&
    docs.includes("Re-pushing a compiled output requires explicit member approval"),
  "Product brief must state signal-native feedback and bounded SPA pull/compile behavior"
);

assert.ok(
  docs.includes("PIC Synthesis Desk") &&
    docs.includes("Signals") &&
    docs.includes("source lane") &&
    docs.includes("Feedback") &&
    docs.includes("tracking lens"),
  "Product brief must state the user-story-led PIC Synthesis Desk IA"
);

assert.ok(
    topicDocs.includes("Topic Group keys must be unique") &&
    topicDocs.includes("V0 does not support L4") &&
    topicDocs.includes("classic collapsible L1/L2/L3 tree") &&
    topicDocs.includes("Disclosure arrows for expand/collapse") &&
    topicDocs.includes("Delete a Topic Group only after its children are removed"),
  "Topic Group doc must state unique keys, max depth, tree/settings layout, and CRUD guards"
);

console.log("Prototype smoke checks passed.");
