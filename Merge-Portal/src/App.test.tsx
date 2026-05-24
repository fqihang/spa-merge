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

    expect(getAdminTextInput("Topic ID key")).toHaveValue("payment-processing");
    expect(getAdminTextInput("Name")).toHaveValue("Payment Processing");
    expect(getAdminTextInput("Topic theme")).toHaveValue("Payment Processing");
    expect((screen.getAllByLabelText("Member name")[0] as HTMLInputElement)).toHaveValue("Jenson");
    expect((screen.getAllByLabelText("Member email")[0] as HTMLInputElement)).toHaveValue("Jenson@shopee.com");
    expect((screen.getAllByLabelText("Member role")[0] as HTMLSelectElement)).toHaveValue("pic");
  });

  it("lets Super Admin add a Topic under an existing Domain and generate contributor route keys", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Payment Processing/));
    await user.click(screen.getByRole("button", { name: /Insert Child/ }));

    expect(screen.getByText("Inserted L2 under payment-processing")).toBeInTheDocument();
    expect(getAdminTextInput("Topic ID key")).toHaveValue("payment-processing.new-topic");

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
  });

  it("opens Reports as a top-level product-line reader surface with no published reports yet", async () => {
    const { user } = renderPortal();

    await user.click(getReportsEntryButton());

    expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopeepay/reports");
    expect(screen.getByRole("table", { name: "Recent 100 reports" })).toBeInTheDocument();
    expect(screen.getByText("Topic directory")).toBeInTheDocument();
    expect(screen.getByText("No published reports yet")).toBeInTheDocument();
    expect(screen.getByText("No published report for this Topic yet")).toBeInTheDocument();
  });

  it("opens Docs as a product-line documentation directory with skill creation blueprints", async () => {
    const { user } = renderPortal();

    await user.click(getDocsEntryButton());

    expect(screen.getByRole("heading", { level: 1, name: "Docs" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/shopeepay/docs");
    expect(screen.getByRole("heading", { level: 2, name: "Product Docs Directory" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Topic scope")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Interface language")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Product Manifesto" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "SPA Function Guide" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "MCP And Open API Catalog" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Product Manifesto" })).toBeInTheDocument();
    expect(screen.getByText("Document preview")).toBeInTheDocument();
    expect(screen.queryByText("docs/product-manifesto.md")).not.toBeInTheDocument();
    expect(screen.queryByText("Content brief")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Product Manifesto preview")).toBeInTheDocument();
    expect(getDocsPreviewLink("/docs/en/product-manifesto.html")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "SPA Function Guide" }));

    expect(screen.getByRole("heading", { level: 2, name: "SPA Function Guide" })).toBeInTheDocument();
    expect(screen.queryByText("docs/spa-function-guide.md")).not.toBeInTheDocument();
    expect(screen.getByLabelText("SPA Function Guide preview")).toBeInTheDocument();
    expect(getDocsPreviewLink("/docs/en/spa-function-guide.html")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "MCP And Open API Catalog" }));

    expect(screen.getByRole("heading", { level: 2, name: "MCP And Open API Catalog" })).toBeInTheDocument();
    expect(getDocsPreviewLink("/docs/en/integration-api-catalog.html")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "/spa-capture Skill Blueprint" }));

    expect(screen.getAllByText("/topicswork").length).toBeGreaterThan(0);
    expect(screen.getAllByText("/metricsync").length).toBeGreaterThan(0);
    expect(screen.getAllByText("/spa-capture").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 2, name: "/spa-capture Skill Blueprint" })).toBeInTheDocument();
    expect(screen.queryByText("docs/skill-spa-capture.md")).not.toBeInTheDocument();
    expect(screen.getByLabelText("/spa-capture Skill Blueprint preview")).toBeInTheDocument();
    expect(getDocsPreviewLink("/docs/en/skill-spa-capture.html")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Interface language"), "zh");

    expect(screen.getByRole("heading", { level: 2, name: "产品文档目录" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "/spa-capture Skill 蓝图" })).toBeInTheDocument();
    expect(screen.getByLabelText("/spa-capture Skill 蓝图 preview")).toBeInTheDocument();
    expect(getDocsPreviewLink("/docs/zh/skill-spa-capture.html")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Interface language"), "id");

    expect(screen.getByRole("heading", { level: 2, name: "Direktori Dokumen Produk" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Blueprint Skill /spa-capture" })).toBeInTheDocument();
    expect(screen.getByLabelText("Blueprint Skill /spa-capture preview")).toBeInTheDocument();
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
    expect(screen.getByRole("table", { name: "ShopeePay metrics hierarchy" })).toBeInTheDocument();
    expect(screen.getByText("ShopeePay Growth & PnL")).toBeInTheDocument();
    expect(screen.getAllByText("App Growth").length).toBeGreaterThan(0);
    expect(screen.getAllByText("MAU").length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue("18.6M")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("MAU value"));
    await user.type(screen.getByLabelText("MAU value"), "19.1M");

    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save hierarchy" }));

    expect(screen.getByText("Saved")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create Metric Set" }));
    await user.type(screen.getByLabelText("Metric Set name"), "ShopeePay Metric Set 2");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(screen.getByText("ShopeePay Metric Set 2")).toBeInTheDocument();
    expect(screen.getByText("No metrics in this set yet. Add a metric row to start.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add metric row" }));

    expect(screen.getAllByText("New metric").length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue("0")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ShopeePay Growth & PnL/ }));

    await user.click(screen.getByRole("tab", { name: "Metrics" }));

    expect(screen.getByRole("heading", { level: 3, name: "Metric registry" })).toBeInTheDocument();
    expect(screen.getByText("Monthly active users across ShopeePay App.")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Access Keys" }));

    expect(screen.getByRole("heading", { level: 3, name: "Access Keys" })).toBeInTheDocument();
    expect(screen.getByText("Codex Metrics Read Key")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Interface language"), "zh");

    expect(screen.getByRole("heading", { level: 1, name: "指标" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "指标管理" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "指标集" })).toBeInTheDocument();
  });

  it("uploads and parses a weekly report template in Topic setup", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Configure Topic" }));

    const uploadInput = screen.getByLabelText("Import report template file") as HTMLInputElement;
    const templateFile = new File(["Payment Processing Weekly Update\nProgress:\nRisk evidence"], "weekly-template.md", {
      type: "text/markdown"
    });
    await user.upload(uploadInput, templateFile);

    expect(screen.getAllByText("Imported file: weekly-template.md").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Template document text")).toHaveValue(
      "Payment Processing Weekly Update\nProgress:\nRisk evidence"
    );

    await user.click(screen.getByRole("button", { name: "Parse Template" }));

    expect(screen.getByText("Parsed report template prompt")).toBeInTheDocument();
    expect(screen.getByLabelText("Parsed Markdown")).toHaveValue(
      "# Payment Processing Weekly Update\n## Progress\n## Risk evidence"
    );
    expect((screen.getByLabelText("Report prompt") as HTMLTextAreaElement).value).toContain("Payment Processing");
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
