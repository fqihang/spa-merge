import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Project, Thread } from "../../types";
import { ThreadPanel } from "./thread-panel";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function makeThread(overrides: Partial<Thread> = {}): Thread {
  return {
    id: "thread-1",
    created_at: "2026-05-26T09:00:00.000Z",
    updated_at: "2026-05-26T09:00:00.000Z",
    lead_id: "lead-1",
    type: "idea",
    title: "Checkout retry loop",
    description: "Test a guided retry reset.",
    problem: "Retry failure loops create support cost.",
    question: "",
    answer: "Try reset guidance on repeat failure.",
    status: "open",
    meta: {
      artifact_rich_body: {
        version: 1,
        type: "idea",
        title: "Checkout retry loop",
        sections: [{ id: "idea", title: "Idea", body: "Test a guided retry reset." }],
        media: [],
        topic_names: ["Checkout"],
        tags: ["idea"],
        reason: "Could reduce repeated failed checkout attempts.",
        updated_at: "2026-05-26T09:00:00.000Z"
      }
    },
    knowledge_tags: ["idea"],
    classification_tags: ["Checkout"],
    ...overrides
  };
}

function makeProject(): Project {
  return {
    id: "project-1",
    created_at: "2026-05-26T00:00:00.000Z",
    updated_at: "2026-05-26T00:00:00.000Z",
    name: "Checkout",
    description: "",
    kind: "project",
    status: "active"
  };
}

function renderThreadPanel(overrides: Partial<Parameters<typeof ThreadPanel>[0]> = {}) {
  return render(
    <ThreadPanel
      thread={makeThread()}
      projects={[makeProject()]}
      apiBase="http://localhost:37621"
      disabled={false}
      onSave={vi.fn().mockResolvedValue(undefined)}
      onArchive={vi.fn().mockResolvedValue(undefined)}
      onCompile={vi.fn().mockResolvedValue(makeThread())}
      onRecordCompileFeedback={vi.fn().mockResolvedValue(undefined)}
      onOpenCorrectionCreate={vi.fn().mockResolvedValue(undefined)}
      {...overrides}
    />
  );
}

describe("ThreadPanel artifact detail", () => {
  it("shows rich artifact body and type-specific primary action", () => {
    renderThreadPanel();

    expect(screen.getByText("Could reduce repeated failed checkout attempts.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Shape validation/i })).toBeTruthy();
  });

  it("lets user mark artifact for report without adding heavy fields", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    renderThreadPanel({ onSave });

    fireEvent.click(screen.getByRole("button", { name: /Use in report/i }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        meta: expect.objectContaining({
          artifact_reuse_intent: expect.objectContaining({ use_in_report: true })
        })
      })
    );
  });

  it("creates an ask-again proposal with user steering", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        thread: makeThread(),
        proposal: {
          id: "proposal-1",
          action_key: "artifact.shape_validation",
          status: "draft",
          comment: "AI suggests shaping this idea into a validation direction.",
          created_at: "2026-05-26T09:10:00.000Z",
          updated_at: "2026-05-26T09:10:00.000Z"
        }
      })
    } as Response);

    renderThreadPanel();

    fireEvent.change(screen.getByLabelText("Ask again"), {
      target: { value: "Focus on merchant impact." }
    });
    fireEvent.click(screen.getByRole("button", { name: /Ask AI again/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:37621/threads/thread-1/artifact-proposals",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining("Focus on merchant impact.")
      })
    );

    fetchMock.mockRestore();
  });

  it("sends edited proposal comment when using edit then apply", async () => {
    const threadWithProposal = makeThread({
      meta: {
        ...makeThread().meta,
        artifact_proposals: [
          {
            id: "proposal-1",
            action_key: "artifact.shape_validation",
            status: "draft",
            comment: "Initial proposal comment.",
            created_at: "2026-05-26T09:10:00.000Z",
            updated_at: "2026-05-26T09:10:00.000Z"
          }
        ]
      }
    });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ thread: threadWithProposal })
    } as Response);

    renderThreadPanel({ thread: threadWithProposal });

    fireEvent.change(screen.getByLabelText("Proposal comment"), {
      target: { value: "Human edited validation angle." }
    });
    fireEvent.click(screen.getByRole("button", { name: /Edit then apply/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:37621/threads/thread-1/artifact-proposals/proposal-1",
      expect.objectContaining({
        method: "PATCH",
        body: expect.stringContaining("Human edited validation angle.")
      })
    );
  });
});
