import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const app = readFileSync(join(root, "src/App.tsx"), "utf8");
const data = readFileSync(join(root, "src/data.ts"), "utf8");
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

const requiredUiTerms = [
  "PIC Synthesis Desk",
  "Secondary lenses",
  "Source Rail",
  "Synthesis Canvas",
  "Topic Group scope",
  "Topic Group",
  "Open Admin settings",
  "Routing tree",
  "Search group key or owner",
  "Topic Group tree",
  "topic-disclosure",
  "expandedKeys",
  "aria-expanded",
  "Collapse",
  "Expand",
  "Insert Child",
  "Save",
  "Delete",
  "Merge up target",
  "Topic ID key",
  "Member push keys",
  "Push route",
  "member-key-table",
  "L3 cannot have child Topic Groups",
  "Weekly Template Coverage",
  "Template section coverage matrix",
  "Template section states",
  "Section-specific feedback",
  "Weekly pushes",
  "Badcases & Ideas",
  "Missing / late",
  "Child syntheses",
  "Weekly push summary",
  "Decision chips",
  "Feedback composer",
  "Feedback Tracking",
  "Feedback tracking lens",
  "Outcomes lens",
  "Signal comments",
  "Signal comment feedback",
  "Pull feedback events",
  "Open source signal",
  "POST /merge-requests",
  "GET /feedbacks",
  "Compile or archive",
  "Outcome preview",
  "Redaction preview"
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

for (const term of requiredUiTerms) {
  assert.ok(app.includes(term), `Missing UI invariant: ${term}`);
}

for (const term of requiredDecisionTerms) {
  assert.ok(app.includes(term), `Missing decision outcome invariant: ${term}`);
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
