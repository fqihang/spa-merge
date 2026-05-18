import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "./App";
import { LANGUAGE_STORAGE_KEY } from "./i18n";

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
    .find((candidate) => candidate.classList.contains("topic-tree-select"));
  expect(button).toBeDefined();
  return button as HTMLElement;
}

function getTopicScopeSelect() {
  return screen.getByLabelText("Topic Group scope") as HTMLSelectElement;
}

function getAdminTextInput(label: string) {
  return within(screen.getByText(label).closest("label") as HTMLElement).getByRole("textbox");
}

describe("Merge Portal App", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("opens on the PIC synthesis desk with needs-action work first", () => {
    renderPortal();

    expect(screen.getByRole("heading", { level: 1, name: "PIC Weekly Synthesis Cockpit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Needs Action/ })).toHaveClass("active");
    expect(screen.getByText(/Group weekly synthesis draft · growth.checkout · 2026-W20/)).toBeInTheDocument();
    expect(screen.getByText("Weekly Template Coverage")).toBeInTheDocument();
    expect(screen.getByText("Recommended next action")).toBeInTheDocument();
    expect(screen.getByText("More actions")).toBeInTheDocument();
    expect(screen.getByText("Sync details")).toBeInTheDocument();
    expect(screen.getAllByText("growth.checkout").length).toBeGreaterThan(0);
  });

  it("switches languages while preserving domain identifiers", async () => {
    const { user } = renderPortal();
    const languageSelect = screen.getByLabelText("Interface language");

    await user.selectOptions(languageSelect, "zh");
    expect(screen.getByRole("heading", { level: 1, name: "PIC 周报综合驾驶舱" })).toBeInTheDocument();
    expect(screen.getAllByText("需要处理").length).toBeGreaterThan(0);
    expect(screen.getAllByText("growth.checkout").length).toBeGreaterThan(0);

    await user.selectOptions(screen.getByLabelText("界面语言"), "id");
    expect(screen.getByRole("heading", { level: 1, name: "Kokpit Sintesis Mingguan PIC" })).toBeInTheDocument();
    expect(screen.getAllByText("Perlu Tindakan").length).toBeGreaterThan(0);
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("id");
  });

  it("browses source groups and child syntheses", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: /Weekly pushes/ }));
    expect(screen.getByRole("heading", { level: 2, name: "Weekly pushes" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Project Atlas weekly summary/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Signals/ }));
    expect(screen.getByRole("heading", { level: 2, name: "Signals" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Badcase: repeated manual reconciliation/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Child syntheses/ }));
    expect(screen.getByRole("heading", { level: 2, name: "Child syntheses" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Child Topic Group synthesis" })).toHaveTextContent("Refunds");
  });

  it("changes topic scope and shows empty source states", async () => {
    const { user } = renderPortal();

    await user.selectOptions(getTopicScopeSelect(), "growth.search");
    expect(screen.getAllByText("Growth Platform / Search").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Search relevance weekly summary/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Request clarification/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Signals/ }));
    expect(screen.getByText("No source items in this scope")).toBeInTheDocument();
    expect(screen.getByText("No source item is routed to this Topic Group yet.")).toBeInTheDocument();
    expect(screen.getByText("No selection")).toBeInTheDocument();

    await user.selectOptions(getTopicScopeSelect(), "growth.checkout");
    expect(screen.getByRole("button", { name: /Badcase: repeated manual reconciliation/ })).toBeInTheDocument();
    await user.selectOptions(getTopicScopeSelect(), "growth.search");
    expect(screen.getByText("No source items in this scope")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Child syntheses/ }));
    expect(screen.getByText("No child syntheses in this scope yet")).toBeInTheDocument();
  });

  it("opens supporting evidence and sync details for weekly sections and signals", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByText("Sync details"));
    expect(screen.getByText("POST /merge-requests")).toBeInTheDocument();
    expect(screen.getByText("GET /feedbacks")).toBeInTheDocument();
    expect(screen.getByText(/cursor-2026-w20-001/)).toBeInTheDocument();

    await user.click(screen.getByText("Selected source evidence"));
    expect(screen.getByText("Provenance")).toBeInTheDocument();
    expect(screen.getByText("Redaction preview")).toBeInTheDocument();
    expect(screen.getByText("No hidden fields")).toBeInTheDocument();

    await user.click(screen.getByRole("row", { name: /Next week plan \/ target/ }));
    expect(screen.getByText("This section looks ready to move into the synthesis draft with provenance.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm Accept" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Signals/ }));
    await user.click(screen.getByRole("button", { name: /Badcase: repeated manual reconciliation/ }));
    expect(screen.getByText("Private fields hidden")).toBeInTheDocument();
    expect(screen.getByText("Hidden: customer_name")).toBeInTheDocument();
    expect(screen.getByText("Target local signal")).toBeInTheDocument();
    expect(screen.getByText("spa-signal-badcase-17")).toBeInTheDocument();
  });

  it("uses ready and archive recommendations from the selected source context", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("row", { name: /Progress \/ metrics/ }));
    await user.click(screen.getByRole("button", { name: "Use recommended action" }));
    expect(screen.getByRole("button", { name: "Confirm Accept" })).toBeInTheDocument();

    await user.selectOptions(getTopicScopeSelect(), "growth");
    await user.click(screen.getByRole("button", { name: /Signals/ }));
    await user.click(screen.getByRole("button", { name: /Duplicate: export group digest/ }));
    expect(screen.getAllByText("Archive").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Use recommended action" }));
    expect(screen.getByRole("button", { name: "Confirm Archive" })).toBeInTheDocument();
    expect(screen.getByText("Archived decision record")).toBeInTheDocument();
  });

  it("updates decisions, feedback defaults, and section-specific prompts", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByText("More actions"));
    await user.click(screen.getByRole("button", { name: "Accept" }));
    expect(screen.getByText("TopicGroupWeeklySynthesis section or GroupArtifact")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Confirm Accept/ })).toBeInTheDocument();

    await user.click(screen.getByText("More actions"));
    await user.click(screen.getByRole("button", { name: "Request clarification" }));
    expect(screen.getByLabelText("Feedback message")).toHaveValue(
      "Please clarify the user impact, affected project, and why this should be handled at group level."
    );

    await user.click(screen.getByRole("row", { name: /Reusable conclusion/ }));
    expect(screen.getByLabelText("Feedback message")).toHaveValue(
      "Please state whether this week's checkout work produced a reusable positive or negative conclusion."
    );
  });

  it("keeps custom feedback text during language changes and resets it on a new decision", async () => {
    const { user } = renderPortal();
    const message = screen.getByLabelText("Feedback message");

    await user.clear(message);
    await user.type(message, "custom feedback for this source");
    await user.selectOptions(screen.getByLabelText("Interface language"), "zh");
    expect(screen.getByLabelText("反馈消息")).toHaveValue("custom feedback for this source");

    await user.click(screen.getByText("更多操作"));
    await user.click(screen.getByRole("button", { name: "建议脱敏" }));
    expect(screen.getByLabelText("反馈消息")).toHaveValue("请先移除或遮蔽隐私细节，再让内容组内可见。");
  });

  it("tracks feedback events and can open their source signal", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: /Feedback log/ }));
    expect(screen.getByRole("heading", { level: 1, name: "Feedback Log" })).toBeInTheDocument();
    expect(screen.getByText("Pull feedback events")).toBeInTheDocument();
    expect(screen.getByText("Pending SPA pull")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Open source signal" })[0]);
    expect(screen.getByRole("heading", { level: 1, name: "PIC Weekly Synthesis Cockpit" })).toBeInTheDocument();
    expect(screen.getAllByText("Project Atlas weekly summary").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /Feedback log/ }));
    await user.click(screen.getAllByRole("button", { name: "Open source signal" })[1]);
    expect(screen.getByRole("button", { name: /Badcase: repeated manual reconciliation/ })).toBeInTheDocument();
    expect(screen.getByText(/attach the integration timeout log/)).toBeInTheDocument();
  });

  it("shows compiled feedback outcomes and empty comment threads", async () => {
    const { user } = renderPortal();

    await user.selectOptions(getTopicScopeSelect(), "growth.ops.reminders");
    await user.click(screen.getByRole("button", { name: /Signals/ }));
    expect(screen.getByText("Ready to confirm")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Feedback log/ }));
    expect(screen.getByText("LLM compile outcome")).toBeInTheDocument();
    expect(screen.getByText(/Friday push reminder rule/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Weekly Synthesis/ }));
    await user.selectOptions(getTopicScopeSelect(), "growth");
    await user.click(screen.getByRole("button", { name: /Needs Action/ }));
    await user.click(screen.getByRole("button", { name: /Growth weekly report missing/ }));
    expect(screen.getByText(/No comments yet for Growth weekly report missing/)).toBeInTheDocument();
  });

  it("supports topic admin tree search, CRUD guards, and member key editing", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Admin settings" }));
    expect(screen.getByRole("heading", { level: 1, name: "Admin Settings" })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search topic groups"), "refunds");
    expect(getTopicSelectButton(/Refunds/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Search topic groups"));

    await user.click(getTopicSelectButton(/Refunds/));
    expect(screen.getByRole("button", { name: /Insert Child/ })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Deleted growth.checkout.refunds")).toBeInTheDocument();

    await user.click(getTopicSelectButton(/Checkout/));
    await user.click(screen.getByRole("button", { name: /Insert Child/ }));
    expect(screen.getByText("Inserted L3 under growth.checkout")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add member" }));
    const memberNames = screen.getAllByLabelText("Member name");
    await user.clear(memberNames[memberNames.length - 1]);
    await user.type(memberNames[memberNames.length - 1], "Tara");
    expect(screen.getByText(/growth.checkout.new-topic\/new-member/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Remove Tara|Remove New member/ }));
    expect(screen.getByText("Removed member key row")).toBeInTheDocument();
  });

  it("validates duplicate keys and prevents parent deletion before children", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Admin settings" }));
    await user.click(getTopicSelectButton(/Checkout/));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Delete child Topic Groups first")).toBeInTheDocument();

    const keyInput = within(screen.getByText("Topic ID key").closest("label") as HTMLElement).getByRole("textbox");
    await user.clear(keyInput);
    await user.type(keyInput, "growth.ops");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Key must be unique")).toBeInTheDocument();
  });

  it("covers admin tree disclosure, root creation, save normalization, and member key validation", async () => {
    const { user } = renderPortal();

    await user.click(screen.getByRole("button", { name: "Open Admin settings" }));
    await user.click(screen.getByRole("button", { name: "Collapse Checkout" }));
    expect(screen.queryByText("Refunds")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Expand Checkout" }));
    expect(getTopicSelectButton(/Refunds/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search topic groups"), "zzzz");
    expect(screen.queryByText("Growth Platform")).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText("Search topic groups"));

    const addRootButton = screen.getByRole("button", { name: "L1" });
    await user.click(addRootButton);
    expect(screen.getByText("Added L1 Topic Group")).toBeInTheDocument();
    await user.click(addRootButton);
    expect(screen.getByText("new-topic-2")).toBeInTheDocument();
    await user.clear(getAdminTextInput("Name"));
    await user.clear(getAdminTextInput("PIC owner"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Saved Topic Group settings")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Deleted new-topic-2")).toBeInTheDocument();

    await user.click(getTopicSelectButton(/Checkout/));
    await user.clear(getAdminTextInput("Topic ID key"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Key is required")).toBeInTheDocument();
    await user.type(getAdminTextInput("Topic ID key"), "growth.checkout");

    await user.click(screen.getByRole("button", { name: "Add member" }));
    const memberNamesForDuplicate = screen.getAllByLabelText("Member name");
    const memberKeys = screen.getAllByLabelText("Member key");
    await user.clear(memberKeys[memberKeys.length - 1]);
    await user.type(memberKeys[memberKeys.length - 1], "mina");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Member keys must be unique inside this Topic Group")).toBeInTheDocument();

    await user.clear(memberKeys[memberKeys.length - 1]);
    await user.clear(memberNamesForDuplicate[0]);
    await user.clear(memberNamesForDuplicate[memberNamesForDuplicate.length - 1]);
    await user.type(memberNamesForDuplicate[memberNamesForDuplicate.length - 1], "Tara Member");
    const memberRoles = screen.getAllByLabelText("Member role");
    await user.selectOptions(memberRoles[memberRoles.length - 1], "PIC");

    await user.clear(getAdminTextInput("Topic ID key"));
    await user.type(getAdminTextInput("Topic ID key"), " Growth Checkout Returns ");
    await user.clear(getAdminTextInput("Name"));
    await user.type(getAdminTextInput("Name"), "Returns");
    await user.clear(getAdminTextInput("Merge up target"));
    await user.clear(getAdminTextInput("PIC owner"));

    const description = within(screen.getByText("Description").closest("label") as HTMLElement).getByRole("textbox");
    await user.clear(description);
    await user.type(description, "Returns quality and refund risk follow-up.");

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Saved Topic Group settings")).toBeInTheDocument();
    expect(screen.getByText("growth.checkout.returns")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Returns" })).toBeInTheDocument();
  });
});
