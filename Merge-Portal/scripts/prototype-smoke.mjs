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
  "topicGroupKey",
  "members",
  'key: "mina"',
  "weeklySections",
  'state: "ready"',
  'state: "weak"',
  'state: "missing"',
  'state: "conflict"',
  "TopicGroupWeeklySynthesis",
  "SignalComment",
  "FeedbackEvent",
  "signalComments",
  "feedbackEvents",
  "pushRouteKey",
  "targetLocalSignalId",
  "portalMergeRequestId",
  "findings_problem_solving",
  "next_week_plan",
  'lane: "weekly"',
  'lane: "signals"',
  'status: "not_pushed"',
  'status: "pushed"',
  'status: "late"',
  'type: "badcase"',
  'type: "idea"',
  "MemberReportPush",
  "DefaultSharedSignal"
];

const requiredUiTranslations = [
  "PIC Weekly Synthesis Cockpit",
  "Synthesis desk navigation",
  "Source Rail",
  "Needs Action",
  "Blockers that prevent this week's synthesis from being ready",
  "Group weekly synthesis draft",
  "SPA makes weekly reports no longer depend on memory",
  "Portal makes weekly reports more than collected documents",
  "Weekly reporting becomes the collaboration merge ritual",
  "action proposals",
  "Topic Group scope",
  "Topic Group",
  "Open Admin settings",
  "Routing tree",
  "Search group key or owner",
  "Topic Group tree",
  "Collapse",
  "Expand",
  "Insert Child",
  "Save",
  "Delete",
  "Merge up target",
  "Topic ID key",
  "Member push keys",
  "Push route",
  "L3 cannot have child Topic Groups",
  "Weekly Template Coverage",
  "Template section coverage matrix",
  "Template section states",
  "Section-specific feedback",
  "Selected source evidence",
  "Weekly pushes",
  "Badcases & Ideas",
  "Child syntheses",
  "Weekly push summary",
  "Recommended next action",
  "Decision chips",
  "More actions",
  "Feedback composer",
  "Feedback Log",
  "Feedback tracking lens",
  "Signal comments",
  "Signal comment feedback",
  "Pull feedback events",
  "Open source signal",
  "Sync details",
  "Compile or archive",
  "Outcome preview",
  "Redaction preview"
];

const requiredAppTerms = [
  "languageOptions",
  "getInitialLanguage",
  "persistLanguage",
  "language-control",
  "setLanguage",
  "topic-disclosure",
  "member-key-table",
  "POST /merge-requests",
  "GET /feedbacks",
  "expandedKeys",
  "aria-expanded",
  "createTranslator"
];

const requiredI18nTerms = [
  "languagePacks",
  "LANGUAGE_STORAGE_KEY",
  "merge-portal.language",
  'code: "zh"',
  'code: "en"',
  'code: "id"',
  '"surface.desk.title"',
  '"source.group.needsAction.label"',
  '"source.group.weekly.description"',
  '"status.review.needsFeedback"',
  '"decision.requestEvidence"',
  '"section.state.conflict"',
  '"feedback.default.requestEvidence"',
  '"admin.members.pushRoute"',
  '"sync.targetLocalSignal"'
];

const requiredDecisionTerms = [
  "TopicGroupWeeklySynthesis section or GroupArtifact",
  "MergeFeedback",
  "ActionProposal",
  "GroupContract",
  "Rejected decision record"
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
