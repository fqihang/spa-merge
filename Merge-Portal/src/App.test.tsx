import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { AUTH_SESSION_STORAGE_KEY } from "./auth";
import { feedbacks, pushes, topicGroups } from "./data";
import { LANGUAGE_STORAGE_KEY } from "./i18n";
import type { Push, TopicContributor } from "./types";

const originalClipboard = navigator.clipboard;

function renderPortal(path = "/shopeepay?mock=email", options: { preserveStorage?: boolean } = {}) {
  if (!options.preserveStorage) window.localStorage.clear();
  window.history.replaceState(null, "", path);
  return {
    user: userEvent.setup(),
    ...render(<App />)
  };
}

function getTopicScopeSelect() {
  return screen.getByLabelText("Topic scope") as HTMLSelectElement;
}

function getAdminTextInput(label: string) {
  return within(screen.getByText(label).closest("label") as HTMLElement).getByRole("textbox");
}

function getTopicSelectButton(name: RegExp) {
  const button = screen
    .getAllByRole("button", { name })
    .find((candidate: HTMLElement) => candidate.classList.contains("topic-tree-select"));
  expect(button).toBeDefined();
  return button as HTMLElement;
}

function getReportsEntryButton() {
  const button = screen
    .getAllByRole("button", { name: "Reports" })
    .find((candidate: HTMLElement) => candidate.classList.contains("reports-entry"));
  expect(button).toBeDefined();
  return button as HTMLElement;
}

function getMetricsEntryButton() {
  const button = screen
    .getAllByRole("button", { name: "Metrics" })
    .find((candidate: HTMLElement) => candidate.classList.contains("metrics-entry"));
  expect(button).toBeDefined();
  return button as HTMLElement;
}

function getDocsEntryButton() {
  const button = screen
    .getAllByRole("button", { name: "Docs" })
    .find((candidate: HTMLElement) => candidate.classList.contains("docs-entry"));
  expect(button).toBeDefined();
  return button as HTMLElement;
}

function getKnowledgeAuditEntryButton() {
  const button = screen
    .getAllByRole("button", { name: /Knowledge Audit/ })
    .find((candidate: HTMLElement) => candidate.classList.contains("knowledge-audit-entry"));
  expect(button).toBeDefined();
  return button as HTMLElement;
}

function getDocsPreviewLink(expectedHref: string) {
  const link = screen.getAllByRole("link").find((candidate) => candidate.getAttribute("href") === expectedHref);
  expect(link).toBeDefined();
  return link as HTMLAnchorElement;
}

function makePortalPush(overrides: Partial<Push>): Push {
  const sourceContributorKey = overrides.sourceContributorKey ?? "jenson";
  const sourceDisplayName = overrides.sourceDisplayName ?? "Jenson";
  const id = overrides.id ?? `push-${sourceContributorKey}`;
  const now = "2026-05-25T10:00:00.000Z";
  return {
    id,
    topicKey: "payment-processing",
    sourceKind: "member",
    sourceContributorKey,
    sourceMemberKey: sourceContributorKey,
    sourceDisplayName,
    routeKey: `merge-t-payment-processing-${sourceContributorKey}`,
    lane: "report",
    title: `${sourceDisplayName} report`,
    body: `${sourceDisplayName} report body`,
    currentArtifact: {
      markdown: `${sourceDisplayName} report body`,
      html: `<section><h2>${sourceDisplayName} report</h2></section>`
    },
    revisions: [],
    usageLinks: [],
    provenanceChain: [],
    createdAt: now,
    updatedAt: now,
    status: "proposal",
    detailHtml: `<section><h2>${sourceDisplayName} report</h2></section>`,
    ...overrides
  };
}

function addPaymentProcessingContributor(contributor: TopicContributor) {
  const paymentDomain = topicGroups.find((group) => group.key === "payment-processing");
  expect(paymentDomain).toBeDefined();
  paymentDomain?.contributors.push(contributor);
}

function addRefundsTopic() {
  topicGroups.push({
    id: "topic-payment-processing-refunds",
    productLineKey: "shopeepay",
    key: "payment-processing.refunds",
    name: "Refunds",
    level: "L2",
    parentKey: "payment-processing",
    theme: "Refund reliability",
    metrics: [],
    pic: "Jenson",
    memberCount: 1,
    contributors: [
      {
        id: "pic-payment-processing-refunds-jenson",
        key: "jenson",
        name: "Jenson",
        email: "Jenson@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "Refund handling and customer recovery.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  });
}

describe("Merge Portal App", () => {
  afterEach(() => {
    pushes.splice(0, pushes.length);
    feedbacks.splice(0, feedbacks.length);
    const paymentDomain = topicGroups.find((group) => group.key === "payment-processing");
    if (paymentDomain) {
      paymentDomain.contributors = paymentDomain.contributors.filter((contributor) => contributor.id !== "member-payment-processing-tara");
    }
    const refundsIndex = topicGroups.findIndex((group) => group.id === "topic-payment-processing-refunds");
    if (refundsIndex >= 0) topicGroups.splice(refundsIndex, 1);
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: originalClipboard
    });
    vi.restoreAllMocks();
  });

  it("shows Google login when no session or mock URL is present", async () => {
    const { user } = renderPortal("/shopeepay");

    expect(screen.getByRole("heading", { level: 1, name: "Sign in to Merge Portal" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByText(/append \?mock=qihang.feng@shopee.com/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Google OAuth client ID is not configured");
  });

  it("accepts mock=email in the URL as completed Google authorization", () => {
    renderPortal("/shopeepay?mock=email");

    expect(window.location.pathname).toBe("/shopeepay");
    expect(window.location.search).toBe("");
    expect(window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toContain("qihang.feng@shopee.com");
    expect(screen.getByRole("button", { name: "Open user page" })).toHaveTextContent("qihang.feng@shopee.com");
  });

  it("shows a simple user page for the authenticated Google identity", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open user page" }));

    expect(screen.getByRole("heading", { level: 1, name: "User" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "User" })).toBeInTheDocument();
    expect(screen.getAllByText("qihang.feng@shopee.com").length).toBeGreaterThan(0);
    expect(screen.getByText("Google OAuth · Mock authorization")).toBeInTheDocument();
    expect(screen.getAllByText("Super admin").length).toBeGreaterThan(0);
  });

  it("opens on ShopeePay with the real Domain seed data and empty cowork lanes", () => {
    renderPortal();

    expect(screen.getByRole("heading", { level: 1, name: "Topic Desk" })).toBeInTheDocument();
    expect(getTopicScopeSelect()).toHaveValue("payment-processing");
    expect(screen.getAllByText("Payment Processing").length).toBeGreaterThan(0);
    expect(screen.getByText("No reports in this Topic yet")).toBeInTheDocument();
    expect(screen.getByLabelText("Compiled Report Draft")).toHaveValue("");
  });

  it("opens Super Admin directly from the product-line deep link", async () => {
    renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com");

    expect(await screen.findByRole("heading", { level: 1, name: "Super Admin" })).toBeInTheDocument();
    expect(screen.getByLabelText("Product line admin context")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New Domain" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "Topic Desk" })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopeepay/super-admin");
  });

  it("opens Topic Setup directly from the product-line deep link", async () => {
    renderPortal("/shopeepay/topic-setup?mock=qihang.feng@shopee.com");

    expect(await screen.findByRole("heading", { level: 1, name: "Topic Setup" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Topic Group" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New Topic" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "Topic Desk" })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopeepay/topic-setup");
  });

  it("persists a newly-created Domain across a reload", async () => {
    const { user, unmount } = renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com");

    await user.click(screen.getByRole("button", { name: "New Domain" }));
    expect(await screen.findByRole("heading", { level: 2, name: "New Domain" })).toBeInTheDocument();
    unmount();

    renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com", { preserveStorage: true });

    expect((await screen.findAllByText("New Domain")).length).toBeGreaterThan(1);
    expect(window.location.pathname).toBe("/shopeepay/super-admin");
  });

  it("falls back to seeded Topic groups when persisted setup cache is invalid", async () => {
    window.localStorage.setItem("merge-portal.topicGroups.v1", "{not valid json");

    renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com", { preserveStorage: true });

    expect(await screen.findByRole("heading", { level: 1, name: "Super Admin" })).toBeInTheDocument();
    expect(screen.getAllByText("Payment Processing").length).toBeGreaterThan(0);
    expect(screen.queryByText("{not valid json")).not.toBeInTheDocument();
  });

  it("merges stored Topic setup overrides with newer seeded Domains", async () => {
    const storedPaymentProcessing = {
      ...topicGroups.find((group) => group.key === "payment-processing"),
      name: "Payment Processing Local Override"
    };
    window.localStorage.setItem("merge-portal.topicGroups.v1", JSON.stringify([storedPaymentProcessing]));

    renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com", { preserveStorage: true });

    expect(await screen.findByText("Payment Processing Local Override")).toBeInTheDocument();
    expect(screen.getByText("Acquire Services")).toBeInTheDocument();
  });

  it("does not claim Topic setup was saved when browser persistence fails", async () => {
    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function setItem(this: Storage, key: string, value: string) {
      if (key === "merge-portal.topicGroups.v1") {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      }
      return originalSetItem.call(this, key, value);
    });
    const { user } = renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com");

    await user.click(getTopicSelectButton(/Payment Processing/));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));
    await user.clear(getAdminTextInput("Name"));
    await user.type(getAdminTextInput("Name"), "Payment Processing Risk Ops");
    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));

    expect(screen.getByText("Couldn't save Topic setup locally. Free browser storage or disable private browsing, then try again.")).toBeInTheDocument();
    expect(screen.queryByText("Saved Topic Group settings")).not.toBeInTheDocument();
  });

  it("defaults Product line super admin to Topic Review and can narrow to My Work", async () => {
    pushes.push(
      makePortalPush({ id: "push-jenson", sourceContributorKey: "jenson", sourceDisplayName: "Jenson" }),
      makePortalPush({ id: "push-ivy", sourceContributorKey: "ivy", sourceDisplayName: "Ivy" })
    );
    const { user } = renderPortal();

    expect(screen.getByRole("button", { name: "Topic Review" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Jenson report")).toBeInTheDocument();
    expect(screen.getByText("Ivy report")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "My Work" }));

    expect(screen.queryByText("Jenson report")).not.toBeInTheDocument();
    expect(screen.queryByText("Ivy report")).not.toBeInTheDocument();
    expect(screen.getByText("No reports in My Work yet")).toBeInTheDocument();
  });

  it("defaults a Topic member to My Work and lets them open Topic Review", async () => {
    addPaymentProcessingContributor({
      id: "member-payment-processing-tara",
      key: "tara",
      name: "Tara",
      email: "tara@shopee.com",
      role: "member",
      active: true
    });
    pushes.push(
      makePortalPush({ id: "push-tara", sourceContributorKey: "tara", sourceDisplayName: "Tara" }),
      makePortalPush({ id: "push-jenson", sourceContributorKey: "jenson", sourceDisplayName: "Jenson" })
    );
    const { user } = renderPortal("/shopeepay?mock=tara@shopee.com");

    expect(screen.getByRole("button", { name: "My Work" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Tara report")).toBeInTheDocument();
    expect(screen.queryByText("Jenson report")).not.toBeInTheDocument();
    expect(screen.getByText("Tara")).toBeInTheDocument();
    expect(screen.getByText("Member")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Topic Review" }));

    expect(screen.getByText("Tara report")).toBeInTheDocument();
    expect(screen.getByText("Jenson report")).toBeInTheDocument();
  });

  it("records Merge Up as usage feedback while keeping the contribution as proposal", async () => {
    addRefundsTopic();
    pushes.push(
      makePortalPush({
        id: "push-refunds-report",
        topicKey: "payment-processing.refunds",
        title: "Refunds weekly report",
        sourceContributorKey: "jenson",
        sourceDisplayName: "Jenson"
      })
    );
    const { user } = renderPortal();

    await user.selectOptions(getTopicScopeSelect(), "payment-processing.refunds");
    await user.click(screen.getByRole("button", { name: /Refunds weekly report/ }));

    expect(screen.getByText("Proposal")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Merge Up" }));

    expect(screen.getByText("Proposal")).toBeInTheDocument();
    expect(screen.getByText("Merged upward to parent Topic.")).toBeInTheDocument();
  });

  it("lets the source contributor directly revise their own signal text", async () => {
    addPaymentProcessingContributor({
      id: "member-payment-processing-tara",
      key: "tara",
      name: "Tara",
      email: "tara@shopee.com",
      role: "member",
      active: true
    });
    pushes.push(
      makePortalPush({
        id: "push-tara-signal",
        sourceContributorKey: "tara",
        sourceDisplayName: "Tara",
        lane: "signal",
        signalKind: "idea",
        title: "Tara signal",
        body: "Original signal body",
        currentArtifact: { markdown: "Original signal body", html: "<article>Original signal body</article>" },
        detailHtml: "<article>Original signal body</article>"
      })
    );
    const { user } = renderPortal("/shopeepay?mock=tara@shopee.com");

    await user.click(screen.getByRole("tab", { name: /Signals/ }));
    await user.click(screen.getByRole("button", { name: /Tara signal/ }));
    const editor = screen.getByLabelText("Edit signal text");
    await user.clear(editor);
    await user.type(editor, "Updated signal body");
    await user.click(screen.getByRole("button", { name: "Save revision" }));

    expect(screen.getAllByText("Updated signal body").length).toBeGreaterThan(0);
    expect(screen.getByText("1 revision")).toBeInTheDocument();
  });

  it("lets a member leave quick feedback on a peer contribution", async () => {
    addPaymentProcessingContributor({
      id: "member-payment-processing-tara",
      key: "tara",
      name: "Tara",
      email: "tara@shopee.com",
      role: "member",
      active: true
    });
    pushes.push(makePortalPush({ id: "push-jenson-peer", sourceContributorKey: "jenson", sourceDisplayName: "Jenson" }));
    const { user } = renderPortal("/shopeepay?mock=tara@shopee.com");

    await user.click(screen.getByRole("button", { name: "Topic Review" }));
    await user.click(screen.getByRole("button", { name: /Jenson report/ }));
    await user.click(screen.getByRole("button", { name: "Interesting" }));

    expect(screen.getAllByText("Interesting").length).toBeGreaterThan(1);
    expect(screen.getByText("Marked as interesting.")).toBeInTheDocument();
  });

  it("derives the DP product-line space from the URL path", async () => {
    renderPortal("/dp?mock=email");

    expect(screen.getByText("No Domain yet")).toBeInTheDocument();
    await waitFor(() => expect(getTopicScopeSelect()).toHaveValue(""));
  });

  it("shows the ShopeePay Domain registry in Super Admin", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));

    expect(screen.getByText("Product line space")).toBeInTheDocument();
    expect(screen.getAllByText("/shopeepay").length).toBeGreaterThan(0);
    expect(screen.getAllByText("qihang.feng@shopee.com").length).toBeGreaterThan(0);
    expect(screen.getByRole("tree", { name: "Domain Topic tree" })).toBeInTheDocument();
    expect(getTopicSelectButton(/Payment Processing/)).toBeInTheDocument();
    expect(getTopicSelectButton(/Acquire Services/)).toBeInTheDocument();
    expect(getTopicSelectButton(/Merchant Services/)).toBeInTheDocument();
    expect(getTopicSelectButton(/Promotion/)).toBeInTheDocument();
  });

  it("opens a Domain detail with PIC contributor email", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Payment Processing/));

    expect(screen.getByRole("heading", { level: 2, name: "Payment Processing" })).toBeInTheDocument();
    expect(screen.getByText("Domain detail")).toBeInTheDocument();
    expect(screen.getByText("Domain PIC")).toBeInTheDocument();
    expect(screen.getByText("Jenson@shopee.com")).toBeInTheDocument();
    expect(screen.getByText("Topics under this Domain")).toBeInTheDocument();
    expect(screen.getByText("No Topic under this Domain yet.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Member name")).not.toBeInTheDocument();
  });

  it("lets Super Admin add a Topic under an existing Domain and generate contributor route keys", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Payment Processing/));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));

    expect(screen.getByText("Draft L2 under payment-processing. Save Topic settings to add it to the tree.")).toBeInTheDocument();
    expect(getAdminTextInput("Topic ID key")).toHaveValue("payment-processing.new-topic");
    expect(screen.getByLabelText("Domain")).toHaveValue("payment-processing");

    await user.click(screen.getByRole("button", { name: "Add contributor" }));
    const memberNames = screen.getAllByLabelText("Member name");
    const memberKeys = screen.getAllByLabelText("Member key");
    await user.type(memberNames[memberNames.length - 1], "Tara");

    expect(memberKeys[memberKeys.length - 1]).toHaveValue("tara");
    expect(screen.getByText(/merge-t-payment-processing-new-topic-tara/)).toBeInTheDocument();

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    await user.click(screen.getByRole("button", { name: "Copy route key for Tara" }));
    expect(writeText).toHaveBeenCalledWith("merge-t-payment-processing-new-topic-tara");

    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
    expect(screen.getByText("Saved Topic Group settings")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
    expect(getTopicSelectButton(/New Topic/)).toBeInTheDocument();
  });

  it("keeps a new Topic out of the Domain tree until settings are saved", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Acquire Services/));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));

    expect(screen.getByText("Draft L2 under acquire-services. Save Topic settings to add it to the tree.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));

    expect(screen.getByText("Discarded unsaved Topic draft")).toBeInTheDocument();
    expect(screen.queryByText("acquire-services.new-topic")).not.toBeInTheDocument();
  });

  it("opens Reports as a top-level product-line reader surface with published report knowledge status", async () => {
    const { user } = renderPortal();

    await user.click(getReportsEntryButton());

    expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopeepay/reports");
    expect(screen.getByRole("table", { name: "Recent 100 reports" })).toBeInTheDocument();
    expect(screen.getByText("Topic directory")).toBeInTheDocument();
    expect(screen.getByText("Payment Processing Weekly Report")).toBeInTheDocument();
    expect(screen.getAllByText("Git sync queued").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Start knowledge distillation" }).length).toBeGreaterThan(0);
  });

  it("lets a Topic PIC see a weekly report with async Git submit queued", async () => {
    const { user } = renderPortal("/shopeepay?mock=Jenson@shopee.com");

    await user.click(getReportsEntryButton());

    expect(await screen.findByText("Payment Processing Weekly Report")).toBeInTheDocument();
    expect(screen.getAllByText("Git sync queued").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Start knowledge distillation" }).length).toBeGreaterThan(0);
  });

  it("keeps published report visible while Git submit is only queued", async () => {
    renderPortal("/shopeepay/reports?mock=Jenson@shopee.com");

    expect(await screen.findByText("Payment Processing Weekly Report")).toBeInTheDocument();
    expect(screen.getAllByText("Git sync queued").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Git commit required|需要 Git commit 成功/i)).not.toBeInTheDocument();
  });

  it("shows Git submit tasks in the Domain Knowledge Audit page", async () => {
    const { user } = renderPortal("/shopeepay?mock=Jenson@shopee.com");

    await user.click(getKnowledgeAuditEntryButton());

    expect(await screen.findByRole("heading", { level: 1, name: "Knowledge Audit" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Knowledge distillation prompt config" })).toBeInTheDocument();
    expect(screen.getByText("Prompt version v1")).toBeInTheDocument();
    expect((screen.getByLabelText("Distillation prompt") as HTMLTextAreaElement).value).toContain("manual PIC action");
    expect(screen.getByText("git_submit_report")).toBeInTheDocument();
    expect(screen.getByText(/topics\/payment-processing\/history\/2026-W21\/report\.md/)).toBeInTheDocument();
  });

  it("saves distillation prompt config and uses the new version for later sessions", async () => {
    const { user } = renderPortal("/shopeepay?mock=Jenson@shopee.com");

    await user.click(getKnowledgeAuditEntryButton());
    const promptInput = await screen.findByLabelText("Distillation prompt");
    await user.clear(promptInput);
    await user.type(promptInput, "Manual scan prompt for payment incidents.");
    await user.click(screen.getByRole("button", { name: "Save prompt config" }));

    expect(screen.getByText("Prompt config saved")).toBeInTheDocument();
    expect(screen.getByText("Prompt version v2")).toBeInTheDocument();

    await user.click(getReportsEntryButton());
    const startButtons = await screen.findAllByRole("button", { name: "Start knowledge distillation" });
    await user.click(startButtons[0]);

    expect(await screen.findByText("Used prompt v2")).toBeInTheDocument();
  });

  it("lets Domain PIC retry a failed Git submit task without unpublishing the report", async () => {
    const { user } = renderPortal("/shopeepay?mock=Jenson@shopee.com&forceFailedGitTask=1");

    await user.click(getKnowledgeAuditEntryButton());
    await user.click(await screen.findByRole("button", { name: "Retry Git submit" }));

    expect(screen.getByText("Git submit re-queued")).toBeInTheDocument();
    await user.click(getReportsEntryButton());
    expect(await screen.findByText("Payment Processing Weekly Report")).toBeInTheDocument();
  });

  it("starts manual Topic knowledge distillation from the report prompt", async () => {
    const { user } = renderPortal("/shopeepay/reports?mock=Jenson@shopee.com");

    const startButtons = await screen.findAllByRole("button", { name: "Start knowledge distillation" });
    await user.click(startButtons[0]);

    expect(await screen.findByRole("heading", { level: 1, name: "Knowledge Audit" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Knowledge experience cards" })).toBeInTheDocument();
    expect(screen.getAllByText(/Payment Processing Weekly Report knowledge card/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Approve as Topic memory" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nominate to Domain memory" })).toBeInTheDocument();
  });

  it("enqueues Topic memory Git submit only after PIC approval", async () => {
    const { user } = renderPortal("/shopeepay/reports?mock=Jenson@shopee.com");

    const startButtons = await screen.findAllByRole("button", { name: "Start knowledge distillation" });
    await user.click(startButtons[0]);
    await user.click(await screen.findByRole("button", { name: "Approve as Topic memory" }));

    expect(screen.getByText("git_submit_topic_memory")).toBeInTheDocument();
    expect(screen.getAllByText(/current\/memory\.md/).length).toBeGreaterThan(0);
  });

  it("keeps nominated Domain memory pending until Domain PIC approves it", async () => {
    const { user } = renderPortal("/shopeepay/reports?mock=Jenson@shopee.com");

    const startButtons = await screen.findAllByRole("button", { name: "Start knowledge distillation" });
    await user.click(startButtons[0]);
    await user.click(await screen.findByRole("button", { name: "Nominate to Domain memory" }));

    expect(screen.getByText("Pending Domain memory candidate")).toBeInTheDocument();
    expect(screen.queryByText("git_submit_domain_memory")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Approve Domain memory" }));

    expect(screen.getByText("git_submit_domain_memory")).toBeInTheDocument();
    expect(screen.getAllByText(/domain-memory\/current\.md/).length).toBeGreaterThan(0);
  });

  it("shows Domain PIC a warning for ongoing Topics without distillation for more than 30 days", async () => {
    renderPortal("/shopeepay/knowledge-audit?mock=Jenson@shopee.com&now=2026-06-30T00:00:00.000Z");

    expect((await screen.findAllByText("No knowledge distillation in 30 days")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Payment Processing").length).toBeGreaterThan(0);
  });

  it("opens Docs as a product-line documentation directory with skill creation blueprints", async () => {
    const { user } = renderPortal();

    await user.click(getDocsEntryButton());

    expect(screen.getByRole("heading", { level: 1, name: "Docs" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopeepay/docs");
    expect(screen.getByRole("heading", { level: 3, name: "Docs directory" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Topic scope")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Interface language")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Product Manifesto" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "SPA Function Guide" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "MCP And Open API Catalog" })).toBeInTheDocument();
    expect(screen.queryByText("Recommended skill names")).not.toBeInTheDocument();
    expect(screen.queryByText("docs/product-manifesto.md")).not.toBeInTheDocument();
    expect(screen.queryByText("Content brief")).not.toBeInTheDocument();
    expect(screen.getByTitle("Product Manifesto preview")).toHaveAttribute("src", "/docs/en/product-manifesto.html");
    expect(getDocsPreviewLink("/docs/en/product-manifesto.html")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "SPA Function Guide" }));

    expect(screen.queryByText("docs/spa-function-guide.md")).not.toBeInTheDocument();
    expect(screen.getByTitle("SPA Function Guide preview")).toHaveAttribute("src", "/docs/en/spa-function-guide.html");
    expect(getDocsPreviewLink("/docs/en/spa-function-guide.html")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "MCP And Open API Catalog" }));

    expect(screen.getByTitle("MCP And Open API Catalog preview")).toHaveAttribute("src", "/docs/en/integration-api-catalog.html");
    expect(getDocsPreviewLink("/docs/en/integration-api-catalog.html")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "/spa-capture Skill Blueprint" }));

    expect(screen.queryByText("docs/skill-spa-capture.md")).not.toBeInTheDocument();
    expect(screen.getByTitle("/spa-capture Skill Blueprint preview")).toHaveAttribute("src", "/docs/en/skill-spa-capture.html");
    expect(getDocsPreviewLink("/docs/en/skill-spa-capture.html")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Interface language"), "zh");

    expect(screen.getByRole("heading", { level: 3, name: "Docs 目录" })).toBeInTheDocument();
    expect(screen.getByTitle("/spa-capture Skill 蓝图 preview")).toHaveAttribute("src", "/docs/zh/skill-spa-capture.html");
    expect(getDocsPreviewLink("/docs/zh/skill-spa-capture.html")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Interface language"), "id");

    expect(screen.getByRole("heading", { level: 3, name: "Direktori Docs" })).toBeInTheDocument();
    expect(screen.getByTitle("Blueprint Skill /spa-capture preview")).toHaveAttribute("src", "/docs/id/skill-spa-capture.html");
    expect(getDocsPreviewLink("/docs/id/skill-spa-capture.html")).toBeInTheDocument();
  });

  it("opens Metrics Management as a first-level product-line module entry", async () => {
    const { user } = renderPortal();

    await user.click(getMetricsEntryButton());

    expect(screen.getByRole("heading", { level: 1, name: "Metrics" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopeepay/metrics");
    expect(screen.queryByLabelText("Topic scope")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Interface language")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Metrics Management" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Metric Sets" })).toBeInTheDocument();
    expect(screen.getByRole("tree", { name: "ShopeePay metrics hierarchy" })).toBeInTheDocument();
    expect(screen.getByText("ShopeePay Growth & PnL")).toBeInTheDocument();
    expect(screen.getAllByDisplayValue("MAU").length).toBeGreaterThan(0);
    const metricSetTree = screen.getByRole("tree", { name: "ShopeePay metrics hierarchy" });
    expect(within(metricSetTree).getByRole("button", { name: "Collapse L1 MAU" })).toBeInTheDocument();
    expect(within(metricSetTree).getByRole("button", { name: "Collapse L1 Overall SPP MTU" })).toBeInTheDocument();
    expect(within(metricSetTree).getByLabelText("MAU key")).toHaveValue("spp_mau");
    expect(within(metricSetTree).getByLabelText("MAU value type")).toHaveValue("compact_number");
    expect(within(metricSetTree).queryByLabelText("MAU business direction")).not.toBeInTheDocument();
    expect(within(metricSetTree).queryByLabelText("MAU L1")).not.toBeInTheDocument();
    expect(within(metricSetTree).queryByLabelText("MAU L2")).not.toBeInTheDocument();
    expect(within(metricSetTree).queryByLabelText("MAU L3")).not.toBeInTheDocument();
    expect(within(metricSetTree).getAllByDisplayValue("Total MTU").length).toBeGreaterThan(0);
    await user.click(within(metricSetTree).getByRole("button", { name: "Collapse L1 Overall SPP MTU" }));
    expect(within(metricSetTree).queryByDisplayValue("Total MTU")).not.toBeInTheDocument();
    await user.click(within(metricSetTree).getByRole("button", { name: "Expand L1 Overall SPP MTU" }));
    expect(within(metricSetTree).getAllByDisplayValue("Total MTU").length).toBeGreaterThan(0);
    expect(within(metricSetTree).queryByDisplayValue("Off-eco P2M ADTPV / Offline")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("MAU value")).not.toBeInTheDocument();
    await user.click(within(metricSetTree).getByRole("button", { name: "Save MAU" }));
    expect(screen.getByText("Metric definition saved.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create Metric Set" }));
    expect(screen.getByRole("dialog", { name: "Create Metric Set" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Metric Set name"), "ShopeePay Risk Metrics");
    await user.clear(screen.getByLabelText("Metric Set admin"));
    await user.type(screen.getByLabelText("Metric Set admin"), "risk.admin@shopee.com");
    await user.clear(screen.getByLabelText("Owner"));
    await user.type(screen.getByLabelText("Owner"), "ShopeePay Risk");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(screen.queryByRole("dialog", { name: "Create Metric Set" })).not.toBeInTheDocument();
    expect(screen.getByText("ShopeePay Risk Metrics")).toBeInTheDocument();
    expect(screen.getByText("Admin: risk.admin@shopee.com")).toBeInTheDocument();
    expect(screen.getByText("Owner: ShopeePay Risk")).toBeInTheDocument();
    expect(screen.getByText("No metrics in this set yet. Add a metric row to start.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add metric row" }));

    expect(screen.getAllByDisplayValue("New metric").length).toBeGreaterThan(0);
    expect(screen.queryByDisplayValue("0")).not.toBeInTheDocument();
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save hierarchy" }));

    expect(screen.getByText("Save metric definition first: New metric")).toBeInTheDocument();

    const growthMetricSetButton = screen
      .getAllByRole("button", { name: /ShopeePay Growth & PnL/ })
      .find((candidate: HTMLElement) => candidate.classList.contains("metric-set-select"));
    expect(growthMetricSetButton).toBeDefined();
    await user.click(growthMetricSetButton as HTMLElement);

    await user.click(screen.getByRole("tab", { name: "Metric View" }));

    expect(screen.getByRole("heading", { level: 3, name: "Metric View" })).toBeInTheDocument();
    expect(screen.getByText(/Monthly active users across ShopeePay App\./)).toBeInTheDocument();
    const mauValueInput = screen.getByLabelText("MAU current value") as HTMLInputElement;
    await user.type(mauValueInput, "18.6M");
    const metricValueCard = mauValueInput.closest("article") as HTMLElement;
    await user.click(within(metricValueCard).getByRole("button", { name: "Save value" }));
    await waitFor(() => expect(screen.getByText("Metric value updated.")).toBeInTheDocument());

    await user.click(screen.getByRole("tab", { name: "Audit Log" }));
    expect(screen.getByRole("heading", { level: 3, name: "Audit Log" })).toBeInTheDocument();
    expect(screen.getAllByText("MAU").length).toBeGreaterThan(0);
    expect(screen.getByText("Metric value updated")).toBeInTheDocument();
    expect(screen.queryByText("18.6M")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Access Keys" }));

    expect(screen.getByRole("heading", { level: 2, name: "Access Keys" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Authentication keys" })).toBeInTheDocument();
    expect(screen.getByText("Codex Metrics Read Key")).toBeInTheDocument();
    expect(screen.getByText(/Read only/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create access key" }));
    expect(screen.getByRole("dialog", { name: "New Access Key" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Key name"), "Merge Portal Write Key");
    await user.type(screen.getByLabelText("Public key"), "ssh-ed25519 AAAAC3NzaMergePortalWrite qihang.feng@shopee.com");
    await user.selectOptions(screen.getByLabelText("Access mode"), "write");
    await user.click(within(screen.getByRole("dialog", { name: "New Access Key" })).getByRole("button", { name: "Create access key" }));

    expect(screen.queryByRole("dialog", { name: "New Access Key" })).not.toBeInTheDocument();
    expect(screen.getByText("Merge Portal Write Key")).toBeInTheDocument();
    expect(screen.getByText(/Read\/write/)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Interface language"), "zh");

    expect(screen.getByRole("heading", { level: 1, name: "指标" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "指标管理" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "指标集" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "指标查看" })).toBeInTheDocument();
  });

  it("blocks invalid metric row saves before API persistence", async () => {
    const { user } = renderPortal();

    await user.click(getMetricsEntryButton());

    const metricSetTree = screen.getByRole("tree", { name: "ShopeePay metrics hierarchy" });
    const mauWriteAcl = within(metricSetTree).getByLabelText("MAU write ACL");
    await user.clear(mauWriteAcl);
    await user.click(within(metricSetTree).getByRole("button", { name: "Save MAU" }));
    expect(screen.getByText("Read/write ACL requires at least one email.")).toBeInTheDocument();

    await user.type(mauWriteAcl, "qihang.feng@shopee.com");
    await user.deselectOptions(within(metricSetTree).getByLabelText("MAU domains"), "acquire-services");
    await user.click(within(metricSetTree).getByRole("button", { name: "Save MAU" }));
    expect(screen.getByText("At least one configured Domain is required.")).toBeInTheDocument();
  });

  it("configures a Topic report template family in Topic setup", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Configure Topic" }));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));
    await user.clear(getAdminTextInput("Name"));
    await user.type(getAdminTextInput("Name"), "Payment Processing Weekly");

    const uploadInput = screen.getByLabelText("Import PIC output template file") as HTMLInputElement;
    const templateFile = new File(["Payment Processing Report\nOverall judgement\nRisks"], "pic-output.md", {
      type: "text/markdown"
    });
    await user.upload(uploadInput, templateFile);

    expect(screen.getByText("PIC output imported: pic-output.md")).toBeInTheDocument();
    expect(screen.getByLabelText("PIC Output Template Markdown")).toHaveValue(
      "# Payment Processing Report\n## Overall judgement\n## Risks"
    );

    const mergePrompt = screen.getByLabelText("PIC Merge Prompt");
    await user.clear(mergePrompt);
    await user.type(mergePrompt, "Summarize risk evidence first and keep contributor provenance.");

    await user.click(screen.getByRole("button", { name: "Add role template" }));
    const roleKeyInputs = screen.getAllByLabelText("Role template key");
    const roleLabelInputs = screen.getAllByLabelText("Role template label");
    const roleMarkdownInputs = screen.getAllByLabelText("Role template Markdown");
    await user.clear(roleKeyInputs[roleKeyInputs.length - 1]);
    await user.type(roleKeyInputs[roleKeyInputs.length - 1], "data");
    await user.clear(roleLabelInputs[roleLabelInputs.length - 1]);
    await user.type(roleLabelInputs[roleLabelInputs.length - 1], "Data");
    await user.clear(roleMarkdownInputs[roleMarkdownInputs.length - 1]);
    await user.type(roleMarkdownInputs[roleMarkdownInputs.length - 1], "# Data Update\n## Metrics\n## Evidence");

    await user.click(screen.getByRole("button", { name: "Add contributor" }));
    const contributorTemplateRoles = screen.getAllByLabelText("Contributor template role");
    await user.selectOptions(contributorTemplateRoles[contributorTemplateRoles.length - 1], "data");

    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));

    expect(screen.getByText("Saved Topic Group settings")).toBeInTheDocument();
    expect(screen.getAllByDisplayValue("Data").length).toBeGreaterThan(0);
  });

  it("persists saved Topic setup, contributor route key, and report template across a reload", async () => {
    const { user, unmount } = renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com");

    await user.click(getTopicSelectButton(/Payment Processing/));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));
    await user.clear(getAdminTextInput("Topic ID key"));
    await user.type(getAdminTextInput("Topic ID key"), "payment-processing.risk-ops");
    await user.clear(getAdminTextInput("Name"));
    await user.type(getAdminTextInput("Name"), "Payment Processing Risk Ops");
    await user.click(screen.getByRole("button", { name: "Add contributor" }));
    await user.type(screen.getByLabelText("Member name"), "Risk Ops PIC");
    await user.selectOptions(screen.getByLabelText("Member role"), "pic");

    const uploadInput = screen.getByLabelText("Import PIC output template file") as HTMLInputElement;
    const templateFile = new File(["Risk Ops Weekly\nSignals:\nDecisions:"], "risk-ops-template.md", {
      type: "text/markdown"
    });
    await user.upload(uploadInput, templateFile);
    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));

    expect(screen.getByText("Saved Topic Group settings")).toBeInTheDocument();
    expect(screen.getByText("merge-t-payment-processing-risk-ops-risk-ops-pic")).toBeInTheDocument();
    unmount();

    renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com", { preserveStorage: true });

    expect(await screen.findByText("Payment Processing Risk Ops")).toBeInTheDocument();
    await userEvent.click(getTopicSelectButton(/Payment Processing Risk Ops/));
    expect(getAdminTextInput("Topic ID key")).toHaveValue("payment-processing.risk-ops");
    expect(getAdminTextInput("Name")).toHaveValue("Payment Processing Risk Ops");
    expect(screen.getByLabelText("Member name")).toHaveValue("Risk Ops PIC");
    expect(screen.getByText("merge-t-payment-processing-risk-ops-risk-ops-pic")).toBeInTheDocument();
    expect(screen.getByLabelText("PIC Output Template document text")).toHaveValue("Risk Ops Weekly\nSignals:\nDecisions:");
    expect(screen.getByLabelText("PIC Output Template Markdown")).toHaveValue("# Risk Ops Weekly\n## Signals\n## Decisions");
  });

  it("keeps approved Topic memory Git task visible after returning to Knowledge Audit", async () => {
    const { user } = renderPortal("/shopeepay/reports?mock=Jenson@shopee.com");

    const startButtons = await screen.findAllByRole("button", { name: "Start knowledge distillation" });
    await user.click(startButtons[0]);
    await user.click(await screen.findByRole("button", { name: "Approve as Topic memory" }));
    await user.click(getReportsEntryButton());
    await user.click(getKnowledgeAuditEntryButton());

    expect(await screen.findByText("git_submit_topic_memory")).toBeInTheDocument();
    expect(screen.getAllByText(/current\/memory\.md/).length).toBeGreaterThan(0);
  });

  it("switches languages while preserving Topic as an untranslated product term", async () => {
    const { user } = renderPortal();
    const languageSelect = screen.getByLabelText("Interface language");

    await user.selectOptions(languageSelect, "zh");
    expect(screen.getByRole("heading", { level: 1, name: "Topic 工作台" })).toBeInTheDocument();
    expect(screen.getByText("Language")).toBeInTheDocument();
    expect(screen.getAllByText("payment-processing").length).toBeGreaterThan(0);

    await user.selectOptions(screen.getByLabelText("Interface language"), "id");
    expect(screen.getByRole("heading", { level: 1, name: "Meja Topic" })).toBeInTheDocument();
    expect(screen.getByText("Language")).toBeInTheDocument();
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("id");
  });
});
