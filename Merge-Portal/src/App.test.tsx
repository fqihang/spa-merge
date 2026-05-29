import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { AUTH_SESSION_STORAGE_KEY } from "./auth";
import { LANGUAGE_STORAGE_KEY } from "./i18n";

const originalClipboard = navigator.clipboard;

function renderPortal(path = "/shopeepay?mock=email") {
  window.localStorage.clear();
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

function getDocsPreviewLink(expectedHref: string) {
  const link = screen.getAllByRole("link").find((candidate) => candidate.getAttribute("href") === expectedHref);
  expect(link).toBeDefined();
  return link as HTMLAnchorElement;
}

describe("Merge Portal App", () => {
  afterEach(() => {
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

  it("shows Topic setup in product order with Domain and parent before basic info", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Payment Processing/));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));

    expect(screen.queryByLabelText("Topic setup sequence")).not.toBeInTheDocument();
    const setupHeadings = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(setupHeadings).toEqual(
      expect.arrayContaining([
        "0. Scope",
        "1. Basic information",
        "2. Metrics",
        "3. Report templates",
        "4. People contributors"
      ])
    );
    expect(setupHeadings.indexOf("0. Scope")).toBeLessThan(setupHeadings.indexOf("1. Basic information"));
    expect(getAdminTextInput("Topic ID key")).toHaveValue("payment-processing.new-topic");
    expect(screen.getByLabelText("Topic route key preview")).toHaveValue(
      "merge-t-payment-processing-new-topic-<contributor-key>"
    );

    await user.clear(getAdminTextInput("Topic ID key"));
    await user.type(getAdminTextInput("Topic ID key"), "payment-processing");
    expect(screen.getByText("This Topic ID already exists and must be changed before saving.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
    expect(screen.getByText("Key must be unique")).toBeInTheDocument();
  });

  it("lets Topic setup associate readable Metrics instead of free-text metric names", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Payment Processing/));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));

    expect(screen.getByRole("heading", { level: 3, name: "2. Metrics" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Metrics")).not.toBeInTheDocument();
    const walletBtfMetric = screen.getByRole("checkbox", { name: /Gross Wallet BTF as % of TPV/ });
    await user.click(walletBtfMetric);
    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));

    await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
    await user.click(getTopicSelectButton(/New Topic/));
    expect(screen.getByRole("checkbox", { name: /Gross Wallet BTF as % of TPV/ })).toBeChecked();
  });

  it("separates people contributors from subtopic contributors", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Payment Processing/));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));
    await user.clear(getAdminTextInput("Topic ID key"));
    await user.type(getAdminTextInput("Topic ID key"), "payment-processing.retry-review");
    await user.clear(getAdminTextInput("Name"));
    await user.type(getAdminTextInput("Name"), "Retry Review");
    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
    await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
    await user.click(getTopicSelectButton(/Retry Review/));
    await user.click(screen.getByRole("button", { name: "Insert Child" }));
    await user.clear(getAdminTextInput("Topic ID key"));
    await user.type(getAdminTextInput("Topic ID key"), "payment-processing.retry-review.timeout");
    await user.clear(getAdminTextInput("Name"));
    await user.type(getAdminTextInput("Name"), "Timeout Follow-up");
    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
    await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
    await user.click(getTopicSelectButton(/Retry Review/));

    expect(screen.getByRole("heading", { level: 3, name: "Subtopics" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Subtopics under this Topic" })).toBeInTheDocument();
    expect(screen.getByText("Timeout Follow-up")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add contributor" }));
    const contributorRoleSelects = await screen.findAllByLabelText("Member role") as HTMLSelectElement[];
    for (const contributorRoleSelect of contributorRoleSelects) {
      expect([...contributorRoleSelect.options].map((option) => option.textContent)).toEqual(["PIC", "Member"]);
    }
  });

  it("removes a subtopic relationship from the subtopic table", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Payment Processing/));
    await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));
    await user.clear(getAdminTextInput("Topic ID key"));
    await user.type(getAdminTextInput("Topic ID key"), "payment-processing.retry-review");
    await user.clear(getAdminTextInput("Name"));
    await user.type(getAdminTextInput("Name"), "Retry Review");
    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
    await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
    await user.click(getTopicSelectButton(/Retry Review/));
    await user.click(screen.getByRole("button", { name: "Insert Child" }));
    await user.clear(getAdminTextInput("Topic ID key"));
    await user.type(getAdminTextInput("Topic ID key"), "payment-processing.retry-review.timeout");
    await user.clear(getAdminTextInput("Name"));
    await user.type(getAdminTextInput("Name"), "Timeout Follow-up");
    await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
    await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
    await user.click(getTopicSelectButton(/Retry Review/));

    await user.click(screen.getByRole("button", { name: "Remove subtopic Timeout Follow-up" }));
    expect(screen.getByText("Removed subtopic relationship for Timeout Follow-up")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove subtopic Timeout Follow-up" })).not.toBeInTheDocument();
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

  it("opens Reports as a top-level product-line reader surface with published report artifacts", async () => {
    const { user } = renderPortal();

    await user.click(getReportsEntryButton());

    expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopeepay/reports");
    expect(screen.getByRole("table", { name: "Recent 100 reports" })).toBeInTheDocument();
    expect(screen.getByText("Topic directory")).toBeInTheDocument();
    expect(screen.getByText("Payment Processing Weekly Report")).toBeInTheDocument();
    expect(screen.getByLabelText("Published report HTML")).toBeInTheDocument();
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

    const orderedHeadings = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(orderedHeadings.indexOf("3. Report templates")).toBeLessThan(orderedHeadings.indexOf("4. People contributors"));
    expect(screen.getByLabelText("PIC Output Template document text")).toBeInTheDocument();
    expect(screen.getByText("Member Templates")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Role template label")[0]).toHaveValue("Member");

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
