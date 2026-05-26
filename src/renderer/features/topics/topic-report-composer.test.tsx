import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Project, Thread, WeeklyReport, WeeklyTemplate } from "../../types";
import { TopicReportComposer } from "./topic-report-composer";

function project(): Project {
  return {
    id: "project-1",
    created_at: "2026-05-26T00:00:00.000Z",
    updated_at: "2026-05-26T00:00:00.000Z",
    name: "Growth",
    description: "",
    kind: "project",
    status: "active"
  };
}

function thread(id: string, title: string, overrides: Partial<Thread> = {}): Thread {
  return {
    id,
    created_at: "2026-05-26T00:00:00.000Z",
    updated_at: "2026-05-26T00:00:00.000Z",
    type: "idea",
    title,
    description: `${title} description`,
    problem: "",
    question: "",
    answer: "",
    status: "open",
    meta: overrides.meta ?? {},
    knowledge_tags: [],
    classification_tags: overrides.classification_tags ?? ["Growth"]
  };
}

describe("TopicReportComposer", () => {
  it("renders latest signal lane, focus notes, and draft actions", async () => {
    const onGenerate = vi.fn();

    render(
      <TopicReportComposer
        project={project()}
        threads={[thread("thread-1", "Capture supply layer")]}
        reports={[] as WeeklyReport[]}
        reportsLoading={false}
        templates={[] as WeeklyTemplate[]}
        disabled={false}
        onGenerateDraft={onGenerate}
        onReportsChange={vi.fn()}
      />
    );

    expect(screen.getByText("Latest 50 Signals")).toBeTruthy();
    expect(screen.getByText("Capture supply layer")).toBeTruthy();
    expect(screen.getByText("Report focus notes")).toBeTruthy();

    await userEvent.click(screen.getByLabelText(/Capture supply layer/i));
    await userEvent.type(screen.getByLabelText("Report focus notes"), "Emphasize Capture as supply layer.");
    await userEvent.click(screen.getByRole("button", { name: "Generate draft" }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        source_thread_ids: ["thread-1"],
        focus_notes: "Emphasize Capture as supply layer."
      })
    );
  });

  it("preselects artifacts marked for report and shows reuse badges", async () => {
    render(
      <TopicReportComposer
        project={project()}
        threads={[
          thread("thread-1", "Marked checkout risk", {
            meta: {
              artifact_reuse_intent: {
                use_in_report: true,
                push_as_signal: true,
                topic_name: "Growth"
              }
            }
          })
        ]}
        reports={[] as WeeklyReport[]}
        reportsLoading={false}
        templates={[] as WeeklyTemplate[]}
        disabled={false}
        onGenerateDraft={vi.fn()}
        onReportsChange={vi.fn()}
      />
    );

    await waitFor(() => expect(screen.getByLabelText(/Marked checkout risk/i)).toHaveProperty("checked", true));
    expect(screen.getByText("Marked for report")).toBeTruthy();
    expect(screen.getByText("Push as signal")).toBeTruthy();
  });
});
