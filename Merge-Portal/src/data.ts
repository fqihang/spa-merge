import { createMergePortalRouteKey } from "./route-key";
import { syncSubtopicContributors } from "./topic-model";
import type { CompiledReport, Feedback, ProductLine, PublishedReport, Push, TopicGroup } from "./types";

export const productLines: ProductLine[] = [
  {
    key: "growth-platform",
    name: "Growth Platform",
    superAdminEmail: "ralph@example.com",
    defaultTopicKey: "growth.checkout"
  },
  {
    key: "seller-platform",
    name: "Seller Platform",
    superAdminEmail: "seller-admin@example.com"
  }
];

const baseTopicGroups: TopicGroup[] = [
  {
    id: "tg-l1-growth",
    productLineKey: "growth-platform",
    key: "growth",
    name: "Growth Platform",
    level: "L1",
    theme: "Growth conversion and lifecycle quality",
    metrics: ["conversion rate", "weekly active buyers"],
    pic: "Ralph",
    memberCount: 12,
    contributors: [
      { id: "mem-ralph", key: "ralph", name: "Ralph", role: "pic", active: true },
      { id: "mem-lena", key: "lena", name: "Lena", role: "member", active: true },
      { id: "mem-mina", key: "mina", name: "Mina", role: "member", active: true }
    ],
    description: "Top-level group for growth, conversion, and lifecycle work.",
    cadence: "weekly",
    inboxStatus: { newReports: 3, newSignals: 2, pendingFeedback: 2 }
  },
  {
    id: "tg-l2-checkout",
    productLineKey: "growth-platform",
    key: "growth.checkout",
    name: "Checkout",
    level: "L2",
    parentKey: "growth",
    theme: "Checkout funnel, payment success, refund risk, and order-state reliability",
    metrics: ["checkout conversion", "payment success rate", "refund-risk incidents"],
    pic: "Mina",
    memberCount: 5,
    contributors: [
      { id: "mem-mina-checkout", key: "mina", name: "Mina", role: "pic", active: true },
      { id: "mem-owen-checkout", key: "owen", name: "Owen", role: "member", active: true },
      { id: "mem-aria-checkout", key: "aria", name: "Aria", role: "member", active: true }
    ],
    description: "Checkout funnel, payment, refund, and order-state work.",
    mergeTargetKey: "growth",
    cadence: "weekly",
    inboxStatus: { newReports: 1, newSignals: 1, pendingFeedback: 1 }
  },
  {
    id: "tg-l2-search",
    productLineKey: "growth-platform",
    key: "growth.search",
    name: "Search",
    level: "L2",
    parentKey: "growth",
    theme: "Search relevance, ranking experiments, and query quality",
    metrics: ["zero-result rate", "search conversion"],
    pic: "Kai",
    memberCount: 4,
    contributors: [
      { id: "mem-kai-search", key: "kai", name: "Kai", role: "pic", active: true },
      { id: "mem-jules-search", key: "jules", name: "Jules", role: "member", active: true }
    ],
    description: "Search relevance, ranking experiments, and query quality.",
    mergeTargetKey: "growth",
    cadence: "weekly",
    inboxStatus: { newReports: 1, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "tg-l2-ops",
    productLineKey: "growth-platform",
    key: "growth.ops",
    name: "Growth Ops",
    level: "L2",
    parentKey: "growth",
    theme: "Operating rhythm and report completion quality",
    metrics: ["report push completion", "late push count"],
    pic: "Noah",
    memberCount: 3,
    contributors: [
      { id: "mem-noah-ops", key: "noah", name: "Noah", role: "pic", active: true },
      { id: "mem-ivy-ops", key: "ivy", name: "Ivy", role: "member", active: true }
    ],
    description: "Operating rhythm, report completion, and team rituals.",
    mergeTargetKey: "growth",
    cadence: "weekly",
    inboxStatus: { newReports: 1, newSignals: 1, pendingFeedback: 0 }
  },
  {
    id: "tg-l3-refunds",
    productLineKey: "growth-platform",
    key: "growth.checkout.refunds",
    name: "Refunds",
    level: "L3",
    parentKey: "growth.checkout",
    theme: "Refund risk, manual reconciliation, and post-order badcases",
    metrics: ["manual reconciliation count", "refund SLA misses"],
    pic: "Aria",
    memberCount: 3,
    contributors: [
      { id: "mem-aria-refunds", key: "aria", name: "Aria", role: "pic", active: true },
      { id: "mem-mika-refunds", key: "mika", name: "Mika", role: "member", active: true }
    ],
    description: "Refund risk, manual reconciliation, and post-order badcases.",
    mergeTargetKey: "growth.checkout",
    cadence: "weekly",
    inboxStatus: { newReports: 0, newSignals: 1, pendingFeedback: 1 }
  },
  {
    id: "tg-l3-reminders",
    productLineKey: "growth-platform",
    key: "growth.ops.reminders",
    name: "Report Reminders",
    level: "L3",
    parentKey: "growth.ops",
    theme: "Report reminder timing and contributor completion",
    metrics: ["Friday missing reports", "reminder response time"],
    pic: "Noah",
    memberCount: 2,
    contributors: [
      { id: "mem-noah-reminders", key: "noah", name: "Noah", role: "pic", active: true },
      { id: "mem-lena-reminders", key: "lena", name: "Lena", role: "member", active: true }
    ],
    description: "Operational reminders for report push completion.",
    mergeTargetKey: "growth.ops",
    cadence: "weekly",
    lifecycleStatus: "completed",
    inboxStatus: { newReports: 0, newSignals: 1, pendingFeedback: 0 }
  }
];

export const topicGroups: TopicGroup[] = syncSubtopicContributors(baseTopicGroups);

export const pushes: Push[] = [
  {
    id: "push-001",
    topicKey: "growth.checkout",
    sourceKind: "member",
    sourceMemberKey: "mina",
    sourceDisplayName: "Mina",
    routeKey: createMergePortalRouteKey("growth.checkout", "mina"),
    lane: "report",
    title: "Checkout report · 2026-W20",
    body: "Checkout stability improved after two fixes. Refund-risk concern is based on one support thread and needs stronger evidence before the release review.",
    detailHtml:
      "<article><h2>Checkout report · 2026-W20</h2><section><h3>Progress</h3><p>Checkout stability improved after two fixes.</p></section><section><h3>Risk</h3><p>Refund-risk concern is based on one support thread and needs stronger evidence before the release review.</p></section></article>",
    detailMarkdown:
      "## Progress\n\nCheckout stability improved after two fixes.\n\n## Risk\n\nRefund-risk concern is based on one support thread and needs stronger evidence before the release review.",
    cadenceWindow: "2026-05-11~2026-05-17",
    provenanceChain: [],
    createdAt: "2026-05-16 17:42",
    status: "open"
  },
  {
    id: "push-002",
    topicKey: "growth.search",
    sourceKind: "member",
    sourceMemberKey: "kai",
    sourceDisplayName: "Kai",
    routeKey: createMergePortalRouteKey("growth.search", "kai"),
    lane: "report",
    title: "Search report · 2026-W20 (late)",
    body: "Search relevance experiment finished offline checks. Ranking data dependency remains unresolved — owner and unblock date unclear.",
    cadenceWindow: "2026-05-11~2026-05-17",
    provenanceChain: [],
    createdAt: "2026-05-17 09:18",
    status: "open"
  },
  {
    id: "push-003",
    topicKey: "growth.checkout.refunds",
    sourceKind: "member",
    sourceMemberKey: "aria",
    sourceDisplayName: "Aria",
    routeKey: createMergePortalRouteKey("growth.checkout.refunds", "aria"),
    lane: "signal",
    signalKind: "badcase",
    title: "Badcase: repeated manual reconciliation",
    body: "Support had to reconcile three order states manually after an integration timeout. Customer identifiers are hidden.",
    detailHtml:
      "<article><h2>Badcase: repeated manual reconciliation</h2><section><h3>Observed problem</h3><p>Support had to reconcile three order states manually after an integration timeout.</p></section><section><h3>Privacy</h3><p>Customer identifiers are hidden.</p></section></article>",
    detailMarkdown:
      "## Observed problem\n\nSupport had to reconcile three order states manually after an integration timeout.\n\n## Privacy\n\nCustomer identifiers are hidden.",
    provenanceChain: [],
    createdAt: "2026-05-16 14:20",
    status: "open"
  },
  {
    id: "push-004",
    topicKey: "growth.ops.reminders",
    sourceKind: "member",
    sourceMemberKey: "noah",
    sourceDisplayName: "Noah",
    routeKey: createMergePortalRouteKey("growth.ops.reminders", "noah"),
    lane: "signal",
    signalKind: "idea",
    title: "Idea: report push reminders",
    body: "Show missing report pushes earlier on Friday so PIC feedback starts before the weekly meeting.",
    provenanceChain: [],
    createdAt: "2026-05-16 15:10",
    status: "merged_up"
  },
  {
    id: "push-005",
    topicKey: "growth.ops",
    sourceKind: "subtopic",
    sourceMemberKey: "growth.ops.reminders",
    sourceDisplayName: "Report Reminders",
    routeKey: createMergePortalRouteKey("growth.ops", "growth.ops.reminders"),
    lane: "signal",
    signalKind: "idea",
    title: "Idea: report push reminders",
    body: "Show missing report pushes earlier on Friday so PIC feedback starts before the weekly meeting.",
    provenanceChain: [
      {
        upstreamPushId: "push-004",
        upstreamTopicKey: "growth.ops.reminders",
        originalAuthorKey: "noah",
        originalAuthorName: "Noah",
        mergedAt: "2026-05-16 20:44",
        mergedByMemberKey: "noah",
        mergedByName: "Noah"
      }
    ],
    createdAt: "2026-05-16 20:44",
    status: "open"
  },
  {
    id: "push-006",
    topicKey: "growth",
    sourceKind: "member",
    sourceMemberKey: "lena",
    sourceDisplayName: "Lena",
    routeKey: createMergePortalRouteKey("growth", "lena"),
    lane: "report",
    title: "Growth report missing · 2026-W20",
    body: "No report has been pushed for this period. The PIC cannot synthesize group progress without this input.",
    cadenceWindow: "2026-05-11~2026-05-17",
    provenanceChain: [],
    createdAt: "2026-05-18 00:00",
    status: "open"
  },
  {
    id: "push-007",
    topicKey: "growth",
    sourceKind: "member",
    sourceMemberKey: "mina",
    sourceDisplayName: "Mina",
    routeKey: createMergePortalRouteKey("growth", "mina"),
    lane: "signal",
    signalKind: "idea",
    title: "Idea: export group digest",
    body: "Suggests a digest export that overlaps with an accepted report feature.",
    provenanceChain: [],
    createdAt: "2026-05-14 11:30",
    status: "archived"
  },
  {
    id: "push-008",
    topicKey: "growth",
    sourceKind: "subtopic",
    sourceMemberKey: "growth.checkout",
    sourceDisplayName: "Checkout",
    routeKey: createMergePortalRouteKey("growth", "growth.checkout"),
    lane: "report",
    title: "Checkout compiled report · 2026-W20",
    body: "Checkout stability improved after two fixes. Refund risk needs follow-up before release review. Next week: validate refund-risk impact.",
    cadenceWindow: "2026-05-11~2026-05-17",
    provenanceChain: [
      {
        upstreamPushId: "push-001",
        upstreamTopicKey: "growth.checkout",
        originalAuthorKey: "mina",
        originalAuthorName: "Mina",
        mergedAt: "2026-05-18 10:00",
        mergedByMemberKey: "mina",
        mergedByName: "Mina"
      }
    ],
    createdAt: "2026-05-18 10:00",
    status: "open"
  }
];

export const feedbacks: Feedback[] = [
  {
    id: "fb-001",
    targetPushId: "push-001",
    targetTopicKey: "growth.checkout",
    authorMemberKey: "ralph",
    authorDisplayName: "Ralph",
    body: "Please add one concrete refund-risk case plus analysis and solution option before this rolls up.",
    kind: "comment",
    visibility: "private",
    propagatesToUpstream: false,
    createdAt: "2026-05-16 18:12",
    pullStatus: "pending"
  },
  {
    id: "fb-002",
    targetPushId: "push-003",
    targetTopicKey: "growth.checkout.refunds",
    authorMemberKey: "owen",
    authorDisplayName: "Owen",
    body: "This looks real, but please attach the integration timeout log so we can tell if it is one-off or systemic.",
    kind: "comment",
    visibility: "private",
    propagatesToUpstream: false,
    createdAt: "2026-05-16 20:16",
    pullStatus: "pulled"
  },
  {
    id: "fb-003",
    targetPushId: "push-004",
    targetTopicKey: "growth.ops.reminders",
    authorMemberKey: "noah",
    authorDisplayName: "Noah",
    body: "Merged up to growth.ops by Noah.",
    kind: "merged_up_notice",
    visibility: "topic_visible",
    propagatesToUpstream: false,
    createdAt: "2026-05-16 20:44",
    pullStatus: "pulled"
  },
  {
    id: "fb-004",
    targetPushId: "push-005",
    targetTopicKey: "growth.ops",
    authorMemberKey: "mina",
    authorDisplayName: "Mina",
    body: "Good direction. Compile this into a reminder rule proposal with Friday 15:00 as the default trigger.",
    kind: "comment",
    visibility: "topic_visible",
    propagatesToUpstream: true,
    createdAt: "2026-05-16 20:44",
    pullStatus: "pending"
  },
  {
    id: "fb-005",
    targetPushId: "push-008",
    targetTopicKey: "growth",
    authorMemberKey: "ralph",
    authorDisplayName: "Ralph",
    body: "Good synthesis. Ask Aria to share more concrete refund-risk cases before we close this.",
    kind: "comment",
    visibility: "topic_visible",
    propagatesToUpstream: true,
    createdAt: "2026-05-18 11:20",
    pullStatus: "pending"
  }
];

export const compiledReports: CompiledReport[] = [
  {
    id: "cr-001",
    topicKey: "growth.checkout",
    cadenceWindow: "2026-05-11~2026-05-17",
    draftBody: "## Checkout Report · 2026-W20\n\nCheckout stability improved after two fixes shipped this week. The primary open item is the refund-risk finding from Mina's report, currently based on one support thread.\n\n**Signals included:** Badcase — repeated manual reconciliation (Aria).\n\n**Next period:** Validate refund-risk impact before release review.",
    attachedPushIds: ["push-001", "push-003"],
    feedbackContextIds: ["fb-001"],
    status: "draft",
    createdAt: "2026-05-18 09:00"
  }
];

export const publishedReports: PublishedReport[] = [
  {
    id: "pub-001",
    productLineKey: "growth-platform",
    domainKey: "growth",
    topicKey: "growth.checkout",
    title: "Checkout final report · 2026-W20",
    periodLabel: "2026-W20",
    periodStart: "2026-05-11",
    periodEnd: "2026-05-17",
    outputAt: "2026-05-18 10:30",
    publishedAt: "2026-05-18 10:34",
    publishedBy: "Mina",
    picContributorKey: "mina",
    status: "published",
    topicLifecycleStatus: "ongoing",
    htmlArtifact:
      "<article class=\"report-artifact\"><header><h2>Checkout final report · 2026-W20</h2><p>Checkout funnel, payment success, refund risk, and order-state reliability.</p></header><section><h3>Progress</h3><p>Checkout stability improved after two fixes shipped this week. Payment success recovered to the expected range after retry logic cleanup.</p></section><section><h3>Risk</h3><p>Refund-risk evidence is still thin. The current concern comes from one support thread and needs two more concrete cases before release review.</p></section><section><h3>Next focus</h3><ul><li>Validate refund-risk impact with Aria.</li><li>Close the payment retry dashboard gap.</li><li>Prepare a small order-state reliability note for the parent Topic.</li></ul></section></article>",
    markdownSource:
      "## Checkout final report · 2026-W20\n\n### Progress\nCheckout stability improved after two fixes shipped this week.\n\n### Risk\nRefund-risk evidence is still thin.\n\n### Next focus\n- Validate refund-risk impact with Aria.\n- Close the payment retry dashboard gap.",
    sourceSystem: "merge_portal",
    version: 1,
    viewUrl: "/growth-platform/reports/report/pub-001"
  },
  {
    id: "pub-002",
    productLineKey: "growth-platform",
    domainKey: "growth",
    topicKey: "growth.search",
    title: "Search relevance report · 2026-W20",
    periodLabel: "2026-W20",
    periodStart: "2026-05-11",
    periodEnd: "2026-05-17",
    outputAt: "2026-05-17 18:20",
    publishedAt: "2026-05-17 18:25",
    publishedBy: "Kai",
    picContributorKey: "kai",
    status: "published",
    topicLifecycleStatus: "ongoing",
    htmlArtifact:
      "<article class=\"report-artifact\"><header><h2>Search relevance report · 2026-W20</h2><p>Ranking experiment offline checks are complete, but the data dependency remains unresolved.</p></header><section><h3>What changed</h3><p>The zero-result review found two query classes that need reranking before the next experiment window.</p></section><section><h3>Open dependency</h3><p>Ranking data owner and unblock date are not yet clear, so this remains the main follow-up for the next period.</p></section></article>",
    markdownSource:
      "## Search relevance report · 2026-W20\n\nRanking experiment offline checks are complete.\n\n### Open dependency\nRanking data owner and unblock date are not yet clear.",
    sourceSystem: "merge_portal",
    version: 1,
    viewUrl: "/growth-platform/reports/report/pub-002"
  },
  {
    id: "pub-003",
    productLineKey: "growth-platform",
    domainKey: "growth",
    topicKey: "growth.ops",
    title: "Growth Ops report · 2026-W20",
    periodLabel: "2026-W20",
    periodStart: "2026-05-11",
    periodEnd: "2026-05-17",
    outputAt: "2026-05-17 16:10",
    publishedAt: "2026-05-17 16:18",
    publishedBy: "Noah",
    picContributorKey: "noah",
    status: "published",
    topicLifecycleStatus: "ongoing",
    htmlArtifact:
      "<article class=\"report-artifact\"><header><h2>Growth Ops report · 2026-W20</h2><p>Report completion improved, but late pushes still block PIC synthesis on Friday afternoon.</p></header><section><h3>Operational finding</h3><p>Earlier reminders create a better merge window than end-of-day reminders.</p></section><section><h3>Decision request</h3><p>Adopt Friday 15:00 as the default reminder trigger for missing report pushes.</p></section></article>",
    markdownSource:
      "## Growth Ops report · 2026-W20\n\nReport completion improved, but late pushes still block PIC synthesis.\n\n### Decision request\nAdopt Friday 15:00 as the default reminder trigger.",
    sourceSystem: "merge_portal",
    version: 1,
    viewUrl: "/growth-platform/reports/report/pub-003"
  },
  {
    id: "pub-004",
    productLineKey: "growth-platform",
    domainKey: "growth",
    topicKey: "growth.ops.reminders",
    title: "Report Reminders closing report · 2026-W20",
    periodLabel: "2026-W20",
    periodStart: "2026-05-11",
    periodEnd: "2026-05-17",
    outputAt: "2026-05-16 20:50",
    publishedAt: "2026-05-16 20:54",
    publishedBy: "Noah",
    picContributorKey: "noah",
    status: "published",
    topicLifecycleStatus: "completed",
    htmlArtifact:
      "<article class=\"report-artifact\"><header><h2>Report Reminders closing report · 2026-W20</h2><p>This subtopic is complete for the current operating rule proposal.</p></header><section><h3>Conclusion</h3><p>Missing report pushes should be surfaced earlier on Friday, then merged into Growth Ops as an operating rule rather than kept as a separate long-running subtopic.</p></section></article>",
    markdownSource:
      "## Report Reminders closing report · 2026-W20\n\nThis subtopic is complete for the current operating rule proposal.",
    sourceSystem: "merge_portal",
    version: 1,
    viewUrl: "/growth-platform/reports/report/pub-004"
  }
];
