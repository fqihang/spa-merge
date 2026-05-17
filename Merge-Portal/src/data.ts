import type { FeedbackEvent, ReviewItem, SignalComment, TopicGroup } from "./types";

export const topicGroups: TopicGroup[] = [
  {
    id: "tg-l1-growth",
    key: "growth",
    name: "Growth Platform",
    level: "L1",
    pic: "Ralph",
    memberCount: 12,
    members: [
      { id: "mem-ralph", key: "ralph", name: "Ralph", role: "PIC", active: true },
      { id: "mem-lena", key: "lena", name: "Lena", role: "Member", active: true },
      { id: "mem-mina", key: "mina", name: "Mina", role: "Member", active: true }
    ],
    description: "Top-level group for growth, conversion, and lifecycle work.",
    weeklyStatus: { pushed: 7, missing: 2, late: 1, needsFeedback: 2 }
  },
  {
    id: "tg-l2-checkout",
    key: "growth.checkout",
    name: "Checkout",
    level: "L2",
    parentKey: "growth",
    pic: "Mina",
    memberCount: 5,
    members: [
      { id: "mem-mina-checkout", key: "mina", name: "Mina", role: "PIC", active: true },
      { id: "mem-owen-checkout", key: "owen", name: "Owen", role: "Member", active: true },
      { id: "mem-aria-checkout", key: "aria", name: "Aria", role: "Member", active: true }
    ],
    description: "Checkout funnel, payment, refund, and order-state work.",
    mergeTargetKey: "growth",
    weeklyStatus: { pushed: 2, missing: 1, late: 1, needsFeedback: 0 }
  },
  {
    id: "tg-l2-search",
    key: "growth.search",
    name: "Search",
    level: "L2",
    parentKey: "growth",
    pic: "Kai",
    memberCount: 4,
    members: [
      { id: "mem-kai-search", key: "kai", name: "Kai", role: "PIC", active: true },
      { id: "mem-jules-search", key: "jules", name: "Jules", role: "Member", active: true }
    ],
    description: "Search relevance, ranking experiments, and query quality.",
    mergeTargetKey: "growth",
    weeklyStatus: { pushed: 2, missing: 0, late: 1, needsFeedback: 1 }
  },
  {
    id: "tg-l2-ops",
    key: "growth.ops",
    name: "Growth Ops",
    level: "L2",
    parentKey: "growth",
    pic: "Noah",
    memberCount: 3,
    members: [
      { id: "mem-noah-ops", key: "noah", name: "Noah", role: "PIC", active: true },
      { id: "mem-ivy-ops", key: "ivy", name: "Ivy", role: "Member", active: true }
    ],
    description: "Operating rhythm, weekly report completion, and team rituals.",
    mergeTargetKey: "growth",
    weeklyStatus: { pushed: 3, missing: 0, late: 0, needsFeedback: 0 }
  },
  {
    id: "tg-l3-refunds",
    key: "growth.checkout.refunds",
    name: "Refunds",
    level: "L3",
    parentKey: "growth.checkout",
    pic: "Aria",
    memberCount: 3,
    members: [
      { id: "mem-aria-refunds", key: "aria", name: "Aria", role: "PIC", active: true },
      { id: "mem-mika-refunds", key: "mika", name: "Mika", role: "Member", active: true }
    ],
    description: "Refund risk, manual reconciliation, and post-order badcases.",
    mergeTargetKey: "growth.checkout",
    weeklyStatus: { pushed: 1, missing: 1, late: 0, needsFeedback: 1 }
  },
  {
    id: "tg-l3-reminders",
    key: "growth.ops.reminders",
    name: "Report Reminders",
    level: "L3",
    parentKey: "growth.ops",
    pic: "Noah",
    memberCount: 2,
    members: [
      { id: "mem-noah-reminders", key: "noah", name: "Noah", role: "PIC", active: true },
      { id: "mem-lena-reminders", key: "lena", name: "Lena", role: "Member", active: true }
    ],
    description: "Operational reminders for weekly report push completion.",
    mergeTargetKey: "growth.ops",
    weeklyStatus: { pushed: 2, missing: 0, late: 0, needsFeedback: 0 }
  }
];

export const reviewItems: ReviewItem[] = [
  {
    id: "wr-001",
    lane: "weekly",
    type: "weekly_report",
    title: "Project Atlas weekly summary",
    summary: "Checkout stability improved, but evidence for the refund-risk item is thin.",
    contributor: "Mina",
    project: "Project Atlas",
    topicGroupKey: "growth.checkout",
    topicGroupPath: "Growth Platform / Checkout",
    pushRouteKey: "growth.checkout/mina",
    portalMergeRequestId: "mr-wr-001",
    targetLocalSignalId: "spa-report-atlas-2026-w20",
    week: "2026-W20",
    status: "pushed",
    pushedAt: "Fri 16:42",
    confidence: "Medium",
    evidenceQuality: "Partial",
    redactionState: "Ready",
    whyItMatters: "The risk may affect next week's release decision.",
    source: {
      type: "MemberReportPush",
      id: "MRP-2026-W20-MINA",
      path: "local-spa://reports/atlas/2026-W20"
    },
    weeklySections: [
      {
        key: "metrics",
        label: "Progress / metrics",
        state: "ready",
        direction: "Checkout stability",
        summary: "Two checkout stability fixes shipped and reduced repeat error reports.",
        evidence: "Partial",
        sourceMembers: ["Mina"],
        sourceReports: ["MRP-2026-W20-MINA"],
        feedbackPrompt: "Please add before/after metric movement for checkout stability.",
        mergeOutput: "TopicGroupWeeklySynthesis"
      },
      {
        key: "next_week_plan",
        label: "Next week plan / target",
        state: "accepted",
        direction: "Refund risk follow-up",
        summary: "Next week target is to validate refund-risk impact before release review.",
        evidence: "Strong",
        sourceMembers: ["Mina"],
        sourceReports: ["MRP-2026-W20-MINA"],
        feedbackPrompt: "Please keep the next-week target tied to a measurable release decision.",
        mergeOutput: "TopicGroupWeeklySynthesis"
      },
      {
        key: "findings_problem_solving",
        label: "Findings / problem solving",
        state: "weak",
        direction: "Refund risk",
        summary: "Refund-risk concern is based on one support thread and needs more evidence.",
        evidence: "Weak",
        sourceMembers: ["Mina"],
        sourceReports: ["MRP-2026-W20-MINA"],
        feedbackPrompt:
          "Please add analysis, solution option, and at least one concrete evidence link for the refund-risk finding.",
        mergeOutput: "MergeFeedback"
      },
      {
        key: "reusable_conclusion",
        label: "Reusable conclusion",
        state: "missing",
        direction: "Checkout release quality",
        summary: "No positive or negative reusable conclusion has been stated yet.",
        evidence: "Missing",
        sourceMembers: ["Mina"],
        sourceReports: ["MRP-2026-W20-MINA"],
        feedbackPrompt:
          "Please state whether this week's checkout work produced a reusable positive or negative conclusion.",
        mergeOutput: "MergeFeedback"
      }
    ],
    visiblePreview:
      "Checkout stability improved after two fixes. Refund-risk evidence is currently based on one support thread and needs stronger examples.",
    hiddenFields: [],
    history: ["Pushed by Mina", "Auto-tagged: risk, release, evidence-gap"]
  },
  {
    id: "wr-002",
    lane: "weekly",
    type: "weekly_report",
    title: "Search relevance weekly summary",
    summary: "Late push. Includes progress and one open dependency on ranking data.",
    contributor: "Kai",
    project: "Search",
    topicGroupKey: "growth.search",
    topicGroupPath: "Growth Platform / Search",
    pushRouteKey: "growth.search/kai",
    portalMergeRequestId: "mr-wr-002",
    targetLocalSignalId: "spa-report-search-2026-w20",
    week: "2026-W20",
    status: "late",
    pushedAt: "Sat 09:18",
    confidence: "Medium",
    evidenceQuality: "Partial",
    redactionState: "Ready",
    whyItMatters: "The ranking-data dependency may block the next experiment.",
    source: {
      type: "MemberReportPush",
      id: "MRP-2026-W20-KAI",
      path: "local-spa://reports/search/2026-W20"
    },
    weeklySections: [
      {
        key: "this_week_progress",
        label: "This week progress",
        state: "ready",
        direction: "Search relevance",
        summary: "Offline checks for the relevance experiment are complete.",
        evidence: "Partial",
        sourceMembers: ["Kai"],
        sourceReports: ["MRP-2026-W20-KAI"],
        feedbackPrompt: "Please link the offline check result so it can be reused in synthesis.",
        mergeOutput: "TopicGroupWeeklySynthesis"
      },
      {
        key: "next_week_plan",
        label: "Next week plan / target",
        state: "conflict",
        direction: "Ranking data dependency",
        summary: "Next step depends on ranking data, but owner and expected unblock date are unclear.",
        evidence: "Weak",
        sourceMembers: ["Kai"],
        sourceReports: ["MRP-2026-W20-KAI"],
        feedbackPrompt:
          "Please clarify the ranking data owner, unblock date, and the fallback plan if it slips.",
        mergeOutput: "MergeFeedback"
      },
      {
        key: "key_insights",
        label: "Key insights / thinking",
        state: "weak",
        direction: "Experiment direction",
        summary: "The update says ranking data is blocking, but does not explain the direction change.",
        evidence: "Weak",
        sourceMembers: ["Kai"],
        sourceReports: ["MRP-2026-W20-KAI"],
        feedbackPrompt:
          "Please add the cognitive update or direction decision caused by the ranking data dependency.",
        mergeOutput: "MergeFeedback"
      }
    ],
    visiblePreview:
      "Search relevance experiment finished offline checks. Ranking data dependency remains unresolved.",
    hiddenFields: [],
    history: ["Pushed late by Kai", "PIC follow-up suggested"]
  },
  {
    id: "wr-003",
    lane: "weekly",
    type: "weekly_report",
    title: "Growth weekly report missing",
    summary: "No report has been pushed for the selected week.",
    contributor: "Lena",
    project: "Growth",
    topicGroupKey: "growth",
    topicGroupPath: "Growth Platform",
    pushRouteKey: "growth/lena",
    portalMergeRequestId: "mr-wr-003",
    targetLocalSignalId: "spa-report-growth-2026-w20",
    week: "2026-W20",
    status: "not_pushed",
    confidence: "Low",
    evidenceQuality: "Missing",
    redactionState: "Ready",
    whyItMatters: "The PIC cannot synthesize group progress without this input.",
    source: {
      type: "MemberReportPush",
      id: "MRP-2026-W20-LENA",
      path: "local-spa://reports/growth/2026-W20"
    },
    weeklySections: [
      {
        key: "metrics",
        label: "Progress / metrics",
        state: "missing",
        direction: "Growth Platform",
        summary: "No metric update has been pushed for the selected week.",
        evidence: "Missing",
        sourceMembers: ["Lena"],
        sourceReports: ["MRP-2026-W20-LENA"],
        feedbackPrompt: "Please push this week's progress and metrics for Growth Platform.",
        mergeOutput: "MergeFeedback"
      },
      {
        key: "pic_thinking",
        label: "PIC thinking",
        state: "missing",
        direction: "Growth Platform",
        summary: "No PIC thinking report is available for this direction.",
        evidence: "Missing",
        sourceMembers: ["Lena"],
        sourceReports: ["MRP-2026-W20-LENA"],
        feedbackPrompt: "Please add current thinking, cognitive updates, and todo for your direction.",
        mergeOutput: "MergeFeedback"
      }
    ],
    visiblePreview: "No report pushed.",
    hiddenFields: [],
    history: ["Expected Friday 18:00", "No push received"]
  },
  {
    id: "sig-001",
    lane: "signals",
    type: "badcase",
    title: "Badcase: repeated manual reconciliation",
    summary:
      "Support had to reconcile three order states manually after an integration timeout.",
    contributor: "Aria",
    project: "Project Atlas",
    topicGroupKey: "growth.checkout.refunds",
    topicGroupPath: "Growth Platform / Checkout / Refunds",
    pushRouteKey: "growth.checkout.refunds/aria",
    portalMergeRequestId: "mr-sig-001",
    targetLocalSignalId: "spa-signal-badcase-17",
    status: "new",
    confidence: "Medium",
    evidenceQuality: "Weak",
    redactionState: "Private fields hidden",
    whyItMatters:
      "This may indicate a process gap and should become group-visible if evidence is added.",
    source: {
      type: "DefaultSharedSignal",
      id: "SIG-BADCASE-17",
      path: "local-spa://signals/badcase/17"
    },
    visiblePreview:
      "Support manually reconciled several order states after an integration timeout. Customer identifiers are hidden.",
    hiddenFields: ["customer_name", "order_id"],
    history: ["Submitted as default-shared badcase", "PII masked automatically"]
  },
  {
    id: "sig-002",
    lane: "signals",
    type: "idea",
    title: "Idea: report push reminders",
    summary:
      "Show missing weekly pushes earlier on Friday so PIC feedback starts before the weekly meeting.",
    contributor: "Noah",
    project: "Group Ops",
    topicGroupKey: "growth.ops.reminders",
    topicGroupPath: "Growth Platform / Report Reminders",
    pushRouteKey: "growth.ops.reminders/noah",
    portalMergeRequestId: "mr-sig-002",
    targetLocalSignalId: "spa-signal-idea-09",
    status: "new",
    confidence: "High",
    evidenceQuality: "Strong",
    redactionState: "Ready",
    whyItMatters:
      "This directly supports the two-lane MVP and reduces PIC follow-up cost.",
    source: {
      type: "DefaultSharedSignal",
      id: "SIG-IDEA-09",
      path: "local-spa://signals/idea/09"
    },
    visiblePreview:
      "Add Friday afternoon push reminders for members who have not submitted weekly reports.",
    hiddenFields: [],
    history: ["Submitted as default-shared idea", "Linked to weekly push lane"]
  },
  {
    id: "sig-003",
    lane: "signals",
    type: "idea",
    title: "Duplicate: export group digest",
    summary:
      "Suggests a digest export that overlaps with an accepted report feature.",
    contributor: "Mina",
    project: "Group Ops",
    topicGroupKey: "growth",
    topicGroupPath: "Growth Platform",
    pushRouteKey: "growth/mina",
    portalMergeRequestId: "mr-sig-003",
    targetLocalSignalId: "spa-signal-idea-02",
    status: "rejected",
    confidence: "High",
    evidenceQuality: "Strong",
    redactionState: "Ready",
    whyItMatters:
      "The idea is useful but duplicates an existing accepted direction.",
    source: {
      type: "DefaultSharedSignal",
      id: "SIG-IDEA-02",
      path: "local-spa://signals/idea/02"
    },
    visiblePreview: "Export a digest of accepted group weekly signals.",
    hiddenFields: [],
    history: ["Submitted as default-shared idea", "Marked duplicate by PIC"]
  }
];

export const signalComments: SignalComment[] = [
  {
    id: "sc-001",
    targetReviewItemId: "wr-001",
    targetSectionKey: "findings_problem_solving",
    authorName: "Ralph",
    authorMemberKey: "ralph",
    authorRole: "PIC",
    body: "Please add one concrete refund-risk case plus the analysis and solution option before this section rolls up.",
    createdAt: "2026-05-16 18:12",
    visibility: "private_to_contributor",
    requestedNextStep: "add_evidence",
    emitsFeedbackEvent: true
  },
  {
    id: "sc-002",
    targetReviewItemId: "wr-002",
    targetSectionKey: "next_week_plan",
    authorName: "Mina",
    authorMemberKey: "mina",
    authorRole: "PIC",
    body: "Clarify the ranking data owner and unblock date. Without that, this cannot become a next-week target.",
    createdAt: "2026-05-16 19:05",
    visibility: "private_to_contributor",
    requestedNextStep: "clarify_owner",
    emitsFeedbackEvent: true
  },
  {
    id: "sc-003",
    targetReviewItemId: "sig-001",
    authorName: "Owen",
    authorMemberKey: "owen",
    authorRole: "Peer",
    body: "This looks real, but please attach the integration timeout log so we can tell whether it is one-off or systemic.",
    createdAt: "2026-05-16 20:16",
    visibility: "private_to_contributor",
    requestedNextStep: "attach_log",
    emitsFeedbackEvent: true
  },
  {
    id: "sc-004",
    targetReviewItemId: "sig-002",
    authorName: "Mina",
    authorMemberKey: "mina",
    authorRole: "PIC",
    body: "Good direction. Compile this into a reminder rule proposal with Friday 15:00 as the default trigger.",
    createdAt: "2026-05-16 20:44",
    visibility: "group_visible",
    requestedNextStep: "compile_idea",
    emitsFeedbackEvent: true
  },
  {
    id: "sc-005",
    targetReviewItemId: "sig-003",
    authorName: "Ralph",
    authorMemberKey: "ralph",
    authorRole: "PIC",
    body: "PIC note: duplicate of accepted group digest direction. Keep it archived for provenance.",
    createdAt: "2026-05-16 21:10",
    visibility: "pic_note",
    emitsFeedbackEvent: false
  }
];

export const feedbackEvents: FeedbackEvent[] = [
  {
    id: "fb-001",
    targetReviewItemId: "wr-001",
    targetSectionKey: "findings_problem_solving",
    targetLocalSignalId: "spa-report-atlas-2026-w20",
    portalMergeRequestId: "mr-wr-001",
    topicGroupKey: "growth.checkout",
    pushRouteKey: "growth.checkout/mina",
    authorName: "Ralph",
    authorMemberKey: "ralph",
    authorRole: "PIC",
    commentBody:
      "Please add one concrete refund-risk case plus the analysis and solution option before this section rolls up.",
    requestedNextStep: "add_evidence",
    visibility: "private_to_contributor",
    createdAt: "2026-05-16 18:12",
    cursor: "cursor-2026-w20-001",
    status: "pending_pull"
  },
  {
    id: "fb-002",
    targetReviewItemId: "wr-002",
    targetSectionKey: "next_week_plan",
    targetLocalSignalId: "spa-report-search-2026-w20",
    portalMergeRequestId: "mr-wr-002",
    topicGroupKey: "growth.search",
    pushRouteKey: "growth.search/kai",
    authorName: "Mina",
    authorMemberKey: "mina",
    authorRole: "PIC",
    commentBody:
      "Clarify the ranking data owner and unblock date. Without that, this cannot become a next-week target.",
    requestedNextStep: "clarify_owner",
    visibility: "private_to_contributor",
    createdAt: "2026-05-16 19:05",
    cursor: "cursor-2026-w20-002",
    status: "pending_pull"
  },
  {
    id: "fb-003",
    targetReviewItemId: "sig-001",
    targetLocalSignalId: "spa-signal-badcase-17",
    portalMergeRequestId: "mr-sig-001",
    topicGroupKey: "growth.checkout.refunds",
    pushRouteKey: "growth.checkout.refunds/aria",
    authorName: "Owen",
    authorMemberKey: "owen",
    authorRole: "Peer",
    commentBody:
      "This looks real, but please attach the integration timeout log so we can tell whether it is one-off or systemic.",
    requestedNextStep: "attach_log",
    visibility: "private_to_contributor",
    createdAt: "2026-05-16 20:16",
    cursor: "cursor-2026-w20-003",
    status: "pulled"
  },
  {
    id: "fb-004",
    targetReviewItemId: "sig-002",
    targetLocalSignalId: "spa-signal-idea-09",
    portalMergeRequestId: "mr-sig-002",
    topicGroupKey: "growth.ops.reminders",
    pushRouteKey: "growth.ops.reminders/noah",
    authorName: "Mina",
    authorMemberKey: "mina",
    authorRole: "PIC",
    commentBody:
      "Good direction. Compile this into a reminder rule proposal with Friday 15:00 as the default trigger.",
    requestedNextStep: "compile_idea",
    visibility: "group_visible",
    createdAt: "2026-05-16 20:44",
    cursor: "cursor-2026-w20-004",
    status: "compiled",
    compileOutcome: "New idea draft: Friday push reminder rule with PIC override and member-local acknowledgement."
  }
];
