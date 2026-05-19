import type {
  Lead,
  MemoryEntry,
  Thread,
  Whiteboard,
  WhiteboardCard,
  WhiteboardCanvas,
  WhiteboardExport,
  WhiteboardSourceRef
} from "../../shared/types";
import { entryTypeLabel, truncateText } from "./display";

// ─── Local whiteboard types ────────────────────────────────────────────────────

export type WhiteboardKnowledgeItem = {
  key: string;
  source: WhiteboardSourceRef;
  cardType: WhiteboardCard["type"];
  label: string;
};

export type WhiteboardDragState =
  | {
      kind: "card";
      id: string;
      clientX: number;
      clientY: number;
      startX: number;
      startY: number;
    }
  | {
      kind: "pan";
      clientX: number;
      clientY: number;
      startX: number;
      startY: number;
    };

export type WhiteboardFolderNode = {
  name: string;
  path: string;
  boards: Whiteboard[];
  children: WhiteboardFolderNode[];
};

// ─── Knowledge items for whiteboard ───────────────────────────────────────────

export function buildWhiteboardKnowledgeItems(
  entries: MemoryEntry[],
  leads: Lead[],
  threads: Thread[],
  query: string
): WhiteboardKnowledgeItem[] {
  const text = query.trim().toLocaleLowerCase();
  const items: WhiteboardKnowledgeItem[] = [
    ...entries.slice(0, 120).map((entry) => ({
      key: `memory:${entry.id}`,
      cardType: "knowledge_ref" as const,
      label: entryTypeLabel(entry.type),
      source: {
        kind: "memory" as const,
        id: entry.id,
        title: entry.summary || entry.raw_content.slice(0, 60) || "Knowledge",
        excerpt: truncateText(entry.raw_content || entry.summary, 260),
        project: entry.project || undefined
      }
    })),
    ...leads.slice(0, 80).map((lead) => ({
      key: `lead:${lead.id}`,
      cardType: "lead_ref" as const,
      label: "Lead",
      source: {
        kind: "lead" as const,
        id: lead.id,
        title: lead.summary || lead.raw_content.slice(0, 60) || "Lead",
        excerpt: truncateText(lead.raw_content || lead.summary, 260),
        project: lead.classification_tags[0]
      }
    })),
    ...threads.slice(0, 80).map((thread) => ({
      key: `thread:${thread.id}`,
      cardType: "thread_ref" as const,
      label: thread.type === "gap" ? "Gap" : "Idea",
      source: {
        kind: "thread" as const,
        id: thread.id,
        title: thread.title || thread.description || "Thread",
        excerpt: truncateText(thread.problem || thread.question || thread.answer || thread.description, 260),
        project: thread.classification_tags[0]
      }
    }))
  ];

  return items
    .filter((item) => {
      if (!text) return true;
      return [item.label, item.source.title, item.source.excerpt, item.source.project ?? ""]
        .join(" ")
        .toLocaleLowerCase()
        .includes(text);
    })
    .slice(0, 32);
}

// ─── Canvas geometry ───────────────────────────────────────────────────────────

export function nextWhiteboardCardPosition(canvas: WhiteboardCanvas): { x: number; y: number } {
  const index = canvas.cards.length;
  const zoom = canvas.viewport.zoom || 1;
  const visibleX = -canvas.viewport.x / zoom + 120;
  const visibleY = -canvas.viewport.y / zoom + 120;
  return {
    x: Math.round(visibleX + (index % 3) * 340),
    y: Math.round(visibleY + Math.floor(index / 3) * 230)
  };
}

export function cardCenter(card: WhiteboardCard): { x: number; y: number } {
  return {
    x: card.x + card.width / 2,
    y: card.y + card.height / 2
  };
}

// ─── Event target checks ───────────────────────────────────────────────────────

export function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("button,input,textarea,select,a"));
}

export function isWhiteboardBlankCanvasTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement || target instanceof SVGElement)) return false;
  return (
    target.classList.contains("whiteboard-canvas") ||
    target.classList.contains("whiteboard-world") ||
    target.classList.contains("whiteboard-edges")
  );
}

// ─── Card helpers ──────────────────────────────────────────────────────────────

export function isDiscardableWhiteboardCard(card: WhiteboardCard): boolean {
  return Boolean(card.meta?.transient) && !card.source && !card.content.trim();
}

export function stripWhiteboardTransientMeta(card: WhiteboardCard): WhiteboardCard {
  if (!card.meta || !("transient" in card.meta)) return card;
  const { transient: _transient, ...meta } = card.meta;
  return { ...card, meta };
}

// ─── Board save helpers ────────────────────────────────────────────────────────

export function prepareWhiteboardForSave(board: Whiteboard): Whiteboard {
  const removedIds = new Set(board.canvas.cards.filter(isDiscardableWhiteboardCard).map((card) => card.id));
  const cards = board.canvas.cards
    .filter((card) => !removedIds.has(card.id))
    .map((card) => stripWhiteboardTransientMeta(card));

  return {
    ...board,
    title: board.title.trim() || "Untitled whiteboard",
    folder_path: normalizeWhiteboardFolderPath(board.folder_path),
    project: board.project.trim(),
    canvas: {
      ...board.canvas,
      cards,
      connections: board.canvas.connections.filter(
        (connection) => !removedIds.has(connection.from_card_id) && !removedIds.has(connection.to_card_id)
      )
    }
  };
}

export function finalizeWhiteboardEditingCard(board: Whiteboard, cardId: string): Whiteboard {
  const card = board.canvas.cards.find((item) => item.id === cardId);
  if (!card) return prepareWhiteboardForSave(board);
  if (!isDiscardableWhiteboardCard(card)) return prepareWhiteboardForSave(board);

  return {
    ...board,
    canvas: {
      ...board.canvas,
      cards: board.canvas.cards.filter((item) => item.id !== cardId),
      connections: board.canvas.connections.filter(
        (connection) => connection.from_card_id !== cardId && connection.to_card_id !== cardId
      )
    }
  };
}

export function serializeWhiteboardForSave(board: Whiteboard): string {
  return JSON.stringify(prepareWhiteboardForSave(board));
}

export function upsertWhiteboard(boards: Whiteboard[], board: Whiteboard): Whiteboard[] {
  return [board, ...boards.filter((item) => item.id !== board.id)].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

// ─── Export ────────────────────────────────────────────────────────────────────

export function downloadTextExport(output: WhiteboardExport): void {
  const blob = new Blob([output.content], { type: output.mime_type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = output.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

// ─── Folder tree ───────────────────────────────────────────────────────────────

export function buildWhiteboardFolderTree(boards: Whiteboard[]): WhiteboardFolderNode {
  const root: WhiteboardFolderNode = { name: "Myworks", path: "Myworks", boards: [], children: [] };
  const nodes = new Map<string, WhiteboardFolderNode>([[root.path, root]]);

  for (const board of boards) {
    const parts = normalizeWhiteboardFolderPath(board.folder_path).split("/");
    let current = root;
    let currentPath = "";

    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      if (!nodes.has(currentPath)) {
        const node: WhiteboardFolderNode = { name: part, path: currentPath, boards: [], children: [] };
        nodes.set(currentPath, node);
        current.children.push(node);
      }
      current = nodes.get(currentPath) as WhiteboardFolderNode;
    }
    current.boards.push(board);
  }

  sortWhiteboardTree(root);
  return root;
}

function sortWhiteboardTree(node: WhiteboardFolderNode): void {
  node.children.sort((a, b) => a.name.localeCompare(b.name));
  node.boards.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  for (const child of node.children) sortWhiteboardTree(child);
}

export function collectWhiteboardFolderPaths(boards: Whiteboard[], activeFolderPath: string): string[] {
  const paths = new Set<string>(["Myworks", normalizeWhiteboardFolderPath(activeFolderPath)]);
  for (const board of boards) paths.add(normalizeWhiteboardFolderPath(board.folder_path));
  return [...paths].sort((a, b) => a.localeCompare(b));
}

export function normalizeWhiteboardFolderPath(value?: string): string {
  const normalized = (value ?? "Myworks")
    .split("/")
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("/");
  return normalized || "Myworks";
}

export function joinWhiteboardFolder(parent: string, child: string): string {
  return normalizeWhiteboardFolderPath(`${normalizeWhiteboardFolderPath(parent)}/${child}`);
}

export function nextUntitledWhiteboardTitle(boards: Whiteboard[]): string {
  const existing = new Set(boards.map((board) => board.title.trim().toLocaleLowerCase()));
  for (let index = 1; index < 1000; index += 1) {
    const title = index === 1 ? "Untitled whiteboard" : `Untitled whiteboard ${index}`;
    if (!existing.has(title.toLocaleLowerCase())) return title;
  }
  return `Untitled whiteboard ${Date.now()}`;
}

export function summarizeWhiteboardNoteTitle(content: string): string {
  const firstLine = content.split(/\r?\n/).find((line) => line.trim())?.trim();
  if (!firstLine) return "Untitled note";
  return firstLine.length > 42 ? `${firstLine.slice(0, 39)}...` : firstLine;
}
