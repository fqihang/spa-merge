import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { LANGUAGE_STORAGE_KEY } from "./i18n";

const originalClipboard = navigator.clipboard;

function renderPortal() {
  window.localStorage.clear();
  return {
    user: userEvent.setup(),
    ...render(<App />)
  };
}

function getTopicSelectButton(name: RegExp) {
  const button = screen
    .getAllByRole("button", { name })
    .find((candidate: HTMLElement) => candidate.classList.contains("topic-tree-select"));
  expect(button).toBeDefined();
  return button as HTMLElement;
}

function queryTopicSelectButton(name: RegExp) {
  return screen
    .queryAllByRole("button", { name })
    .find((candidate: HTMLElement) => candidate.classList.contains("topic-tree-select"));
}

function getTopicScopeSelect() {
  return screen.getByLabelText("Topic scope") as HTMLSelectElement;
}

function getAdminTextInput(label: string) {
  return within(screen.getByText(label).closest("label") as HTMLElement).getByRole("textbox");
}

function getPushCardButton(title: string) {
  const button = screen
    .getAllByRole("button")
    .find((candidate: HTMLElement) => candidate.querySelector(".push-card-title")?.textContent === title);
  expect(button).toBeDefined();
  return button as HTMLElement;
}

function getParentTopicOption(name: RegExp) {
  const button = screen
    .getAllByRole("button", { name })
    .find((candidate: HTMLElement) => candidate.classList.contains("parent-topic-select"));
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

function getReportTopicButton(name: RegExp) {
  const button = screen
    .getAllByRole("button", { name })
    .find((candidate: HTMLElement) => candidate.classList.contains("report-topic-select"));
  expect(button).toBeDefined();
  return button as HTMLElement;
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

  it("opens on Topic Desk with push-001 expanded by default", () => {
    renderPortal();

    expect(screen.getByRole("heading", { level: 1, name: "Topic Desk" })).toBeInTheDocument();
    const reportsTab = screen.getByRole("tab", { name: /Reports/ });
    expect(reportsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByText("Checkout report · 2026-W20").length).toBeGreaterThan(0);
    expect(within(screen.getByLabelText("Report HTML preview")).getByText(/Checkout stability improved/)).toBeInTheDocument();
    expect(screen.getByText(/add one concrete refund-risk case/)).toBeInTheDocument();
  });

  it("switches inbox tabs between reports and signals", async () => {
    const { user } = renderPortal();

    expect(screen.getAllByText("Checkout report · 2026-W20").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("tab", { name: /Signals/ }));
    expect(screen.getAllByText("Badcase: repeated manual reconciliation").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("Checkout report · 2026-W20", { selector: ".push-card-title" })).toHaveLength(0);

    await user.selectOptions(getTopicScopeSelect(), "growth.checkout.refunds");
    await user.click(screen.getByRole("tab", { name: /Signals/ }));
    expect(screen.getByText("Badcase: repeated manual reconciliation")).toBeInTheDocument();
  });

  it("expands and collapses push cards by clicking their headers", async () => {
    const { user } = renderPortal();

    expect(within(screen.getByLabelText("Report HTML preview")).getByText(/Checkout stability improved/)).toBeInTheDocument();

    await user.click(getPushCardButton("Checkout report · 2026-W20"));
    expect(screen.queryByLabelText("Report HTML preview")).not.toBeInTheDocument();

    await user.click(getPushCardButton("Checkout report · 2026-W20"));
    expect(within(screen.getByLabelText("Report HTML preview")).getByText(/Checkout stability improved/)).toBeInTheDocument();
  });

  it("shows comment composer and existing feedback when a push is selected", () => {
    renderPortal();

    expect(screen.getByRole("heading", { name: "Comments" })).toBeInTheDocument();
    expect(screen.getByText("Ralph")).toBeInTheDocument();
    expect(screen.getByText(/add one concrete refund-risk case/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Write a comment...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Comment" })).toBeInTheDocument();
  });

  it("writes comments and merge-up notices into the selected push state", async () => {
    const { user } = renderPortal();

    await user.type(screen.getByPlaceholderText("Write a comment..."), "Need one more evidence row.");
    await user.click(screen.getByRole("button", { name: "Comment" }));
    expect(screen.getByText("Need one more evidence row.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Merge Up" }));
    expect(screen.getByText("Merged up to growth")).toBeInTheDocument();
    expect(screen.getByText("Merged up", { selector: ".push-status-chip" })).toBeInTheDocument();
  });

  it("shows merge-up button for open pushes that have a parent topic", () => {
    renderPortal();

    expect(screen.getByRole("button", { name: "Merge Up" })).toBeInTheDocument();
  });

  it("opens current topic setup directly from the desk header", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Configure Topic" }));

    expect(screen.getByRole("heading", { level: 1, name: "Topic Setup" })).toBeInTheDocument();
    expect(getAdminTextInput("Topic ID key")).toHaveValue("growth.checkout");
    expect(getAdminTextInput("Topic theme")).toHaveValue(
      "Checkout funnel, payment success, refund risk, and order-state reliability"
    );
    const parentTopicField = screen.getByText("Parent Topic").closest(".topic-form-field") as HTMLElement;
    expect(parentTopicField).toBeTruthy();
    expect(within(parentTopicField).queryByRole("combobox")).not.toBeInTheDocument();
    await user.click(within(parentTopicField).getByRole("button", { name: "Parent Topic" }));
    expect(screen.getByRole("tree", { name: "Parent Topic tree" })).toBeInTheDocument();
    expect(getParentTopicOption(/Growth Platform/)).toBeInTheDocument();
    await user.click(getParentTopicOption(/Search/));
    expect(within(parentTopicField).getByRole("button", { name: "Parent Topic" })).toHaveTextContent("Search");
    expect(screen.queryByText("Level")).not.toBeInTheDocument();
    expect(screen.queryByText("Merge up target")).not.toBeInTheDocument();
    expect(screen.queryByText("Report cadence")).not.toBeInTheDocument();
    expect(screen.queryByText("PIC owner")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Search Topic Groups")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save Topic settings" })).toBeInTheDocument();
  });

  it("derives the Product line space from the URL path", () => {
    window.history.replaceState(null, "", "/seller-platform");
    renderPortal();

    expect(screen.getAllByText("Seller Platform").length).toBeGreaterThan(0);
    expect(screen.getByText("/seller-platform")).toBeInTheDocument();
    expect(getTopicScopeSelect()).toHaveValue("");
    expect(screen.getByText("No Domain yet")).toBeInTheDocument();
    expect(screen.getByText("No reports in this Topic yet")).toBeInTheDocument();
  });

  it("opens Reports as a product-line top-level reader entry", async () => {
    const { user } = renderPortal();

    await user.click(getReportsEntryButton());

    expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/growth-platform/reports");
    expect(screen.getByRole("table", { name: "Recent 100 reports" })).toBeInTheDocument();
    expect(screen.getByText("Topic directory")).toBeInTheDocument();
    expect(screen.getByText("Recent 100 reports")).toBeInTheDocument();
    expect(screen.getByText("Checkout final report · 2026-W20")).toBeInTheDocument();
    expect(within(screen.getByLabelText("Published report HTML")).getByText(/Refund-risk evidence is still thin/)).toBeInTheDocument();
  });

  it("supports direct Reports URL and Topic-directory report reading", async () => {
    window.history.replaceState(null, "", "/growth-platform/reports");
    const { user } = renderPortal();

    expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "By Topic" }));
    await user.click(getReportTopicButton(/Report Reminders/));

    expect(window.location.pathname).toBe("/growth-platform/reports/topic/growth.ops.reminders");
    expect(screen.getByText("Report Reminders closing report · 2026-W20")).toBeInTheDocument();
    expect(screen.getByText("Archive", { selector: ".report-archive-chip" })).toBeInTheDocument();
  });

  it("uploads and parses a weekly report template in Topic setup", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Configure Topic" }));

    const uploadInput = screen.getByLabelText("Upload weekly report template") as HTMLInputElement;
    const templateFile = new File(["Weekly Checkout Update\nProgress:\nRefund risk evidence"], "weekly-template.md", {
      type: "text/markdown"
    });
    await user.upload(uploadInput, templateFile);

    expect(screen.getByText("Uploaded file: weekly-template.md")).toBeInTheDocument();
    expect(screen.getByLabelText("Template document text")).toHaveValue(
      "Weekly Checkout Update\nProgress:\nRefund risk evidence"
    );
    await user.click(screen.getByRole("button", { name: "Parse Template" }));

    expect(screen.getByText("Parsed report template prompt")).toBeInTheDocument();
    expect(screen.getByLabelText("Parsed Markdown")).toHaveValue(
      "# Weekly Checkout Update\n## Progress\n## Refund risk evidence"
    );
    expect((screen.getByLabelText("Report prompt") as HTMLTextAreaElement).value).toContain("Checkout");
  });

  it("shows compile draft card with attached signals and workbench merge-up bar", () => {
    renderPortal();

    expect(screen.getByLabelText("Compiled Report Draft")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate Draft" })).toBeInTheDocument();
    expect(screen.getByText("Attached signals")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Merge Up to growth" })).toBeInTheDocument();
  });

  it("generates a draft when no compiled report exists for the selected topic", async () => {
    const { user } = renderPortal();

    await user.selectOptions(getTopicScopeSelect(), "growth.search");
    const draftTextarea = screen.getByLabelText("Compiled Report Draft") as HTMLTextAreaElement;
    expect(draftTextarea.value).toBe("");

    await user.click(screen.getByRole("button", { name: "Generate Draft" }));
    expect(draftTextarea.value.length).toBeGreaterThan(0);
  });

  it("switches languages while preserving domain identifiers", async () => {
    const { user } = renderPortal();
    const languageSelect = screen.getByLabelText("Interface language");

    expect(screen.queryByRole("button", { name: "Activity" })).not.toBeInTheDocument();

    await user.selectOptions(languageSelect, "zh");
    expect(screen.getByRole("heading", { level: 1, name: "Topic 工作台" })).toBeInTheDocument();
    expect(screen.getByText("Language")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "动态" })).not.toBeInTheDocument();
    expect(screen.getAllByText("growth.checkout").length).toBeGreaterThan(0);

    await user.selectOptions(screen.getByLabelText("Interface language"), "id");
    expect(screen.getByRole("heading", { level: 1, name: "Meja Topic" })).toBeInTheDocument();
    expect(screen.getByText("Language")).toBeInTheDocument();
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("id");
  });

  it("shows empty reports state when a topic has no pushes in that lane", async () => {
    const { user } = renderPortal();

    await user.selectOptions(getTopicScopeSelect(), "growth.ops");
    expect(screen.getByText("No reports in this Topic yet")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Signals/ }));
    expect(screen.getAllByText("Idea: report push reminders").length).toBeGreaterThan(0);
  });

  it("supports topic admin tree search, CRUD guards, and member key editing", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    expect(screen.getByRole("heading", { level: 1, name: "Super Admin" })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search Topic Groups"), "refunds");
    expect(getTopicSelectButton(/Refunds/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Search Topic Groups"));

    await user.click(getTopicSelectButton(/Refunds/));
    expect(screen.getByRole("button", { name: /Insert Child/ })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Deleted growth.checkout.refunds")).toBeInTheDocument();

    await user.click(getTopicSelectButton(/Checkout/));
    const checkoutRoles = screen.getAllByLabelText("Member role") as HTMLSelectElement[];
    await user.selectOptions(checkoutRoles[1], "pic");
    expect(screen.getByRole("dialog", { name: "PIC already exists" })).toBeInTheDocument();
    expect(screen.getByText(/set the current PIC to Member first/)).toBeInTheDocument();
    expect(checkoutRoles[1]).toHaveValue("member");
    await user.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("dialog", { name: "PIC already exists" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Insert Child/ }));
    expect(screen.getByText("Inserted L3 under growth.checkout")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add contributor" }));
    const memberNames = screen.getAllByLabelText("Member name");
    expect(memberNames[memberNames.length - 1]).toHaveValue("");
    const memberKeys = screen.getAllByLabelText("Member key");
    expect(memberKeys[memberKeys.length - 1]).toHaveValue("");
    expect(screen.getByText("Set member name to generate")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy route key for Unnamed contributor" })).toBeDisabled();

    await user.type(memberNames[memberNames.length - 1], "Tara");
    expect(memberKeys[memberKeys.length - 1]).toHaveValue("tara");
    expect(screen.getByText(/merge-t-growth-checkout-new-topic-tara/)).toBeInTheDocument();

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    await user.click(screen.getByRole("button", { name: "Copy route key for Tara" }));
    expect(writeText).toHaveBeenCalledWith("merge-t-growth-checkout-new-topic-tara");
    expect(screen.getByText("Route key copied")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Tara" }));
    expect(screen.getByRole("dialog", { name: "Delete contributor?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Delete contributor?" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Tara" }));
    await user.click(screen.getByRole("button", { name: "Delete contributor" }));
    expect(screen.getByText("Removed member key row")).toBeInTheDocument();
  });

  it("validates duplicate keys and prevents parent deletion before children", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    await user.click(getTopicSelectButton(/Checkout/));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Delete child Topic Groups first")).toBeInTheDocument();

    const keyInput = within(screen.getByText("Topic ID key").closest("label") as HTMLElement).getByRole("textbox");
    await user.clear(keyInput);
    await user.type(keyInput, "growth.ops");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Key must be unique")).toBeInTheDocument();
  });

  it("covers admin tree disclosure, root creation, save, and member key validation", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
    expect(screen.getByText("Product line space")).toBeInTheDocument();
    expect(screen.getAllByText("/growth-platform").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ralph@example.com").length).toBeGreaterThan(0);
    expect(screen.getByRole("tree", { name: "Domain Topic tree" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Collapse Checkout" }));
    expect(screen.queryByText("Refunds")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Expand Checkout" }));
    expect(getTopicSelectButton(/Refunds/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search Topic Groups"), "zzzz");
    expect(queryTopicSelectButton(/Growth Platform/)).not.toBeDefined();
    await user.clear(screen.getByLabelText("Search Topic Groups"));

    const addRootButton = screen.getByRole("button", { name: "New Domain" });
    await user.click(addRootButton);
    expect(screen.getByText("Added Domain")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
    await user.click(getTopicSelectButton(/New Topic/));
    expect(getAdminTextInput("Topic ID key")).toHaveValue("new-topic");

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Saved Topic Group settings")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Deleted new-topic")).toBeInTheDocument();

    await user.click(getTopicSelectButton(/Checkout/));
    await user.clear(getAdminTextInput("Topic ID key"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Key is required")).toBeInTheDocument();
    await user.type(getAdminTextInput("Topic ID key"), "growth.checkout");

    await user.click(screen.getByRole("button", { name: "Add contributor" }));
    const memberKeys = screen.getAllByLabelText("Member key");
    await user.clear(memberKeys[memberKeys.length - 1]);
    await user.type(memberKeys[memberKeys.length - 1], "mina");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Member keys must be unique inside this Topic Group")).toBeInTheDocument();
  });
});
