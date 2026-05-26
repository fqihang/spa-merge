import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import type { Whiteboard } from "../../types";
import { WhiteboardWorkspace } from "./whiteboard-workspace";

function whiteboard(id: string, title: string): Whiteboard {
  return {
    id,
    title,
    description: "",
    folder_path: "Myworks",
    project: "",
    status: "active",
    created_at: "2026-05-23T00:00:00.000Z",
    updated_at: "2026-05-23T00:00:00.000Z",
    canvas: {
      cards: [],
      connections: [],
      groups: [],
      viewport: { x: 0, y: 0, zoom: 1 }
    }
  };
}

describe("WhiteboardWorkspace tabs", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("closes a tab without deleting the saved whiteboard", async () => {
    const user = userEvent.setup();
    const boards = [whiteboard("board-a", "Alpha"), whiteboard("board-b", "Beta")];
    const onDelete = vi.fn();
    let selectedId = "board-a";

    function Harness() {
      const selectedBoard = boards.find((board) => board.id === selectedId);
      return (
        <WhiteboardWorkspace
          whiteboards={boards}
          selectedBoard={selectedBoard}
          externalContext={{ sourceCount: 0, topicNames: [] }}
          disabled={false}
          onCreate={vi.fn()}
          onSelect={(id) => {
            selectedId = id;
            rerender(<Harness />);
          }}
          onSave={vi.fn()}
          onDelete={onDelete}
          onExport={vi.fn()}
          t={createTranslator("en")}
        />
      );
    }

    const { rerender } = render(<Harness />);
    selectedId = "board-b";
    rerender(<Harness />);
    selectedId = "board-a";
    rerender(<Harness />);

    await user.click(screen.getAllByTitle("Close whiteboard tab")[0]);

    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText("Beta")).toBeTruthy();
  });

  it("does not render the redundant board metadata bar above the canvas", () => {
    const boards = [whiteboard("board-a", "Alpha")];

    render(
      <WhiteboardWorkspace
        whiteboards={boards}
        selectedBoard={boards[0]}
        externalContext={{ sourceCount: 0, topicNames: ["Topic A"] }}
        disabled={false}
        onCreate={vi.fn()}
        onSelect={vi.fn()}
        onSave={vi.fn()}
        onDelete={vi.fn()}
        onExport={vi.fn()}
        t={createTranslator("en")}
      />
    );

    expect(screen.queryByDisplayValue("Alpha")).toBeNull();
    expect(screen.queryByDisplayValue("Myworks")).toBeNull();
    expect(screen.queryByText("Saved")).toBeNull();
  });
});
