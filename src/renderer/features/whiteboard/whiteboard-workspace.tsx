import { Download, FileText, Folder, FolderOpen, Link2, MoreHorizontal, Network, Palette, Pencil, Plus, RefreshCw, Search, Sparkles, Tags, Trash2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import type { Translator } from "../../i18n";
import type { Whiteboard, WhiteboardCanvas, WhiteboardCard, WhiteboardConnection, WhiteboardSourceRef } from "../../types";
import { clampNumber } from "../../utils/display";
import {
  type WhiteboardDragState,
  type WhiteboardFolderNode,
  buildWhiteboardFolderTree,
  cardCenter,
  collectWhiteboardFolderPaths,
  finalizeWhiteboardEditingCard,
  isInteractiveTarget,
  isWhiteboardBlankCanvasTarget,
  joinWhiteboardFolder,
  nextUntitledWhiteboardTitle,
  prepareWhiteboardForSave,
  serializeWhiteboardForSave,
  summarizeWhiteboardNoteTitle
} from "../../utils/whiteboard-utils";
import type { WhiteboardCreateInput, WhiteboardExternalContext } from "./whiteboard-model";

export function WhiteboardWorkspace({
  whiteboards,
  selectedBoard,
  externalContext,
  disabled,
  onCreate,
  onSelect,
  onSave,
  onDelete,
  onExport,
  t
}: {
  whiteboards: Whiteboard[];
  selectedBoard?: Whiteboard;
  externalContext: WhiteboardExternalContext;
  disabled: boolean;
  onCreate: (input?: WhiteboardCreateInput) => Promise<void>;
  onSelect: (id: string) => void;
  onSave: (board: Whiteboard) => Promise<void>;
  onDelete: (board: Whiteboard) => Promise<void>;
  onExport: (board: Whiteboard) => Promise<void>;
  t: Translator;
}) {
  const [draft, setDraft] = useState<Whiteboard | undefined>(selectedBoard);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [boardQuery, setBoardQuery] = useState("");
  const [activeFolderPath, setActiveFolderPath] = useState(selectedBoard?.folder_path ?? "Myworks");
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [dragState, setDragState] = useState<WhiteboardDragState | undefined>();
  const [editingCardId, setEditingCardId] = useState<string | undefined>();
  const [renamingTabId, setRenamingTabId] = useState<string | undefined>();
  const canvasRef = useRef<HTMLDivElement>(null);
  const tabTitleInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | undefined>(undefined);
  const latestDraftRef = useRef<Whiteboard | undefined>(selectedBoard);
  const savedSnapshotRef = useRef("");
  const cardInteractionRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    setDraft(selectedBoard);
    setDirty(false);
    setSaveState("saved");
    setSelectedCardIds([]);
    setDragState(undefined);
    setEditingCardId(undefined);
    setRenamingTabId(undefined);
    latestDraftRef.current = selectedBoard;
    savedSnapshotRef.current = selectedBoard ? serializeWhiteboardForSave(selectedBoard) : "";
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    if (selectedBoard?.folder_path) setActiveFolderPath(selectedBoard.folder_path);
  }, [selectedBoard?.id]);

  useEffect(() => {
    latestDraftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    if (!renamingTabId) return;
    const focusTimer = window.setTimeout(() => {
      tabTitleInputRef.current?.focus();
      tabTitleInputRef.current?.select();
    }, 0);
    return () => window.clearTimeout(focusTimer);
  }, [renamingTabId, draft?.id]);

  useEffect(() => {
    if (!dirty || !draft || editingCardId) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveWhiteboardDraft();
    }, 850);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [dirty, draft, editingCardId]);

  const filteredBoards = useMemo(() => {
    const text = boardQuery.trim().toLocaleLowerCase();
    if (!text) return whiteboards;
    return whiteboards.filter((board) =>
      [board.title, board.description, board.folder_path, board.project].join(" ").toLocaleLowerCase().includes(text)
    );
  }, [boardQuery, whiteboards]);

  const folderTree = useMemo(() => buildWhiteboardFolderTree(filteredBoards), [filteredBoards]);
  const tabBoards = useMemo(() => {
    const activeFolderBoards = whiteboards.filter((board) => board.folder_path === (draft?.folder_path ?? activeFolderPath)).slice(0, 7);
    if (!draft || activeFolderBoards.some((board) => board.id === draft.id)) return activeFolderBoards;
    return [draft, ...activeFolderBoards].slice(0, 8);
  }, [activeFolderPath, draft, whiteboards]);

  const knowledgeCount = externalContext.sourceCount;

  const selectedCard = useMemo(() => {
    if (!draft) return undefined;
    const latestId = selectedCardIds[selectedCardIds.length - 1];
    return draft.canvas.cards.find((card) => card.id === latestId);
  }, [draft, selectedCardIds]);

  function editDraft(updater: (current: Whiteboard) => Whiteboard) {
    setDraft((current) => {
      if (!current) return current;
      setDirty(true);
      setSaveState("dirty");
      return updater(current);
    });
  }

  function editCanvas(updater: (canvas: WhiteboardCanvas) => WhiteboardCanvas) {
    editDraft((current) => ({
      ...current,
      canvas: updater(current.canvas)
    }));
  }

  function addCard(
    type: WhiteboardCard["type"],
    title: string,
    content = "",
    source?: WhiteboardSourceRef,
    position?: { x: number; y: number }
  ) {
    if (!draft) return;
    const cardWidth = type === "question" ? 340 : 360;
    const cardHeight = type === "question" ? 160 : 132;
    const nextPosition = position ?? visibleWhiteboardCardPosition(cardWidth, cardHeight);
    const card: WhiteboardCard = {
      id: crypto.randomUUID(),
      type,
      x: nextPosition.x,
      y: nextPosition.y,
      width: cardWidth,
      height: cardHeight,
      title,
      content,
      source,
      color: type === "question" ? "#fff4d6" : source ? "#eef7f1" : "#fffef9",
      generated: false,
      reviewed: false,
      meta: source || content.trim() ? {} : { transient: true }
    };
    editCanvas((canvas) => ({ ...canvas, cards: [...canvas.cards, card] }));
    setSelectedCardIds([card.id]);
    setEditingCardId(card.id);
  }

  function addNoteAt(position?: { x: number; y: number }) {
    addCard("text", "Untitled note", "", undefined, position);
  }

  function visibleWhiteboardCardPosition(width: number, height: number): { x: number; y: number } {
    if (!draft || !canvasRef.current) return { x: 160, y: 140 };
    const rect = canvasRef.current.getBoundingClientRect();
    const zoom = draft.canvas.viewport.zoom || 1;
    const cascade = (draft.canvas.cards.length % 4) * 18;
    return {
      x: Math.round((rect.width / 2 - draft.canvas.viewport.x) / zoom - width / 2 + cascade),
      y: Math.round((rect.height / 2 - draft.canvas.viewport.y) / zoom - height / 2 + cascade)
    };
  }

  function connectSelectedCards() {
    if (!draft || selectedCardIds.length < 2) return;
    const [from, to] = selectedCardIds.slice(-2);
    if (from === to || draft.canvas.connections.some((connection) => connection.from_card_id === from && connection.to_card_id === to)) return;
    const connection: WhiteboardConnection = {
      id: crypto.randomUUID(),
      from_card_id: from,
      to_card_id: to,
      label: "related",
      directed: true,
      color: "#6f7f78"
    };
    editCanvas((canvas) => ({ ...canvas, connections: [...canvas.connections, connection] }));
  }

  function updateSelectedCard(patch: Partial<WhiteboardCard>) {
    if (!selectedCard) return;
    editCanvas((canvas) => ({
      ...canvas,
      cards: canvas.cards.map((card) => (card.id === selectedCard.id ? { ...card, ...patch } : card))
    }));
  }

  function deleteSelectedCard() {
    if (!selectedCard) return;
    editCanvas((canvas) => ({
      ...canvas,
      cards: canvas.cards.filter((card) => card.id !== selectedCard.id),
      connections: canvas.connections.filter(
        (connection) => connection.from_card_id !== selectedCard.id && connection.to_card_id !== selectedCard.id
      )
    }));
    setSelectedCardIds((current) => current.filter((id) => id !== selectedCard.id));
  }

  function updateCard(cardId: string, patch: Partial<WhiteboardCard>) {
    editCanvas((canvas) => ({
      ...canvas,
      cards: canvas.cards.map((card) => (card.id === cardId ? { ...card, ...patch } : card))
    }));
  }

  function updateCardContent(card: WhiteboardCard, content: string) {
    updateCard(card.id, {
      content,
      title: card.source ? card.title : summarizeWhiteboardNoteTitle(content),
      meta: {
        ...(card.meta ?? {}),
        transient: false
      }
    });
  }

  async function saveWhiteboardDraft(boardOverride?: Whiteboard) {
    const current = boardOverride ?? latestDraftRef.current;
    if (!current || disabled) return;
    const prepared = prepareWhiteboardForSave(current);
    const serialized = serializeWhiteboardForSave(prepared);

    if (serialized === savedSnapshotRef.current) {
      setDraft(prepared);
      setDirty(false);
      setSaveState("saved");
      return;
    }

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaveState("saving");
    try {
      await onSave(prepared);
      savedSnapshotRef.current = serialized;
      setDraft(prepared);
      setDirty(false);
      setSaveState("saved");
    } catch {
      setDirty(true);
      setSaveState("error");
    }
  }

  function finishCardEditing(saveNow = true) {
    if (!editingCardId) return;
    const current = latestDraftRef.current;
    if (!current) {
      setEditingCardId(undefined);
      return;
    }

    const prepared = finalizeWhiteboardEditingCard(current, editingCardId);
    const serialized = serializeWhiteboardForSave(prepared);
    const hasChanged = serialized !== savedSnapshotRef.current;
    setDraft(prepared);
    setEditingCardId(undefined);
    setSelectedCardIds((ids) => ids.filter((id) => prepared.canvas.cards.some((card) => card.id === id)));

    if (!hasChanged) {
      setDirty(false);
      setSaveState("saved");
      return;
    }

    setDirty(true);
    setSaveState("dirty");
    if (saveNow) void saveWhiteboardDraft(prepared);
  }

  function cycleSelectedCardColor() {
    if (!selectedCard) return;
    const palette = ["#fffef9", "#eef7f1", "#fff4d6", "#f6eefc", "#eef3ff"];
    const currentIndex = palette.indexOf(selectedCard.color ?? "#fffef9");
    updateSelectedCard({ color: palette[(currentIndex + 1) % palette.length] });
  }

  function handleCardPointerDown(event: PointerEvent<HTMLDivElement>, card: WhiteboardCard) {
    if (event.button !== 0 || isInteractiveTarget(event.target)) return;
    event.stopPropagation();
    cardInteractionRef.current = card.id;
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedCardIds((current) => {
      if (event.shiftKey || event.metaKey) {
        return current.includes(card.id) ? current.filter((id) => id !== card.id) : [...current.slice(-1), card.id];
      }
      return [card.id];
    });
    setDragState({
      kind: "card",
      id: card.id,
      clientX: event.clientX,
      clientY: event.clientY,
      startX: card.x,
      startY: card.y
    });
  }

  function handleCanvasPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!draft || event.button !== 0) return;
    if (!isWhiteboardBlankCanvasTarget(event.target)) return;
    cardInteractionRef.current = undefined;
    finishCardEditing(true);
    setSelectedCardIds([]);
    setEditingCardId(undefined);
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragState({
      kind: "pan",
      clientX: event.clientX,
      clientY: event.clientY,
      startX: draft.canvas.viewport.x,
      startY: draft.canvas.viewport.y
    });
  }

  function handleCanvasPointerUp() {
    const interactedCardId = cardInteractionRef.current;
    window.setTimeout(() => {
      if (cardInteractionRef.current === interactedCardId) cardInteractionRef.current = undefined;
    }, 0);
    setDragState(undefined);
  }

  function handleCardEditorBlur(cardId: string) {
    window.setTimeout(() => {
      if (cardInteractionRef.current === cardId) return;
      const activeElement = document.activeElement;
      if (activeElement instanceof HTMLElement && activeElement.closest(`[data-whiteboard-card-id="${cardId}"]`)) return;
      finishCardEditing(true);
    }, 0);
  }

  function handleCanvasDoubleClick(event: MouseEvent<HTMLDivElement>) {
    if (!draft || event.button !== 0 || !isWhiteboardBlankCanvasTarget(event.target)) return;
    addNoteAt(screenToWhiteboardPoint(event));
  }

  function handleCanvasPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragState || !draft) return;
    if (dragState.kind === "pan") {
      const dx = event.clientX - dragState.clientX;
      const dy = event.clientY - dragState.clientY;
      editCanvas((canvas) => ({
        ...canvas,
        viewport: {
          ...canvas.viewport,
          x: dragState.startX + dx,
          y: dragState.startY + dy
        }
      }));
      return;
    }

    const zoom = draft.canvas.viewport.zoom || 1;
    const dx = (event.clientX - dragState.clientX) / zoom;
    const dy = (event.clientY - dragState.clientY) / zoom;
    editCanvas((canvas) => ({
      ...canvas,
      cards: canvas.cards.map((card) =>
        card.id === dragState.id
          ? {
              ...card,
              x: Math.round(dragState.startX + dx),
              y: Math.round(dragState.startY + dy)
            }
          : card
      )
    }));
  }

  function handleCanvasWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (!draft) return;
    event.preventDefault();
    const nextZoom = clampNumber(draft.canvas.viewport.zoom + (event.deltaY > 0 ? -0.08 : 0.08), 0.35, 1.8);
    editCanvas((canvas) => ({
      ...canvas,
      viewport: {
        ...canvas.viewport,
        zoom: Number(nextZoom.toFixed(2))
      }
    }));
  }

  function setZoom(delta: number) {
    if (!draft) return;
    editCanvas((canvas) => ({
      ...canvas,
      viewport: {
        ...canvas.viewport,
        zoom: Number(clampNumber(canvas.viewport.zoom + delta, 0.35, 1.8).toFixed(2))
      }
    }));
  }

  function resetView() {
    editCanvas((canvas) => ({ ...canvas, viewport: { x: 0, y: 0, zoom: 1 } }));
  }

  function startTabRename(board: Whiteboard) {
    if (disabled) return;
    if (board.id !== draft?.id) onSelect(board.id);
    setRenamingTabId(board.id);
  }

  function screenToWhiteboardPoint(event: { clientX: number; clientY: number }): { x: number; y: number } {
    if (!draft || !canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    const zoom = draft.canvas.viewport.zoom || 1;
    return {
      x: Math.round((event.clientX - rect.left - draft.canvas.viewport.x) / zoom - 180),
      y: Math.round((event.clientY - rect.top - draft.canvas.viewport.y) / zoom - 66)
    };
  }

  function createBoardInActiveFolder() {
    return onCreate({
      title: nextUntitledWhiteboardTitle(whiteboards),
      folder_path: activeFolderPath
    });
  }

  function createFolder() {
    const name = window.prompt(t("common.newFolder"));
    if (!name?.trim()) return;
    setActiveFolderPath(joinWhiteboardFolder(activeFolderPath, name));
  }

  function renderFolderNode(node: WhiteboardFolderNode, depth = 0): ReactNode {
    const isActiveFolder = activeFolderPath === node.path;
    const Icon = depth === 0 || isActiveFolder ? FolderOpen : Folder;
    return (
      <div className="whiteboard-tree-node" key={node.path}>
        <button
          className={isActiveFolder ? "whiteboard-tree-folder active" : "whiteboard-tree-folder"}
          type="button"
          style={{ paddingLeft: 10 + depth * 14 }}
          onClick={() => setActiveFolderPath(node.path)}
        >
          <Icon size={15} />
          <span>{node.name}</span>
        </button>
        {node.boards.map((board) => (
          <button
            className={draft?.id === board.id ? "whiteboard-tree-file active" : "whiteboard-tree-file"}
            key={board.id}
            type="button"
            style={{ paddingLeft: 26 + depth * 14 }}
            onClick={() => onSelect(board.id)}
          >
            <FileText size={14} />
            <span>{draft?.id === board.id ? draft.title : board.title}</span>
          </button>
        ))}
        {node.children.map((child) => renderFolderNode(child, depth + 1))}
      </div>
    );
  }

  if (!draft) {
    return (
      <section className="whiteboard-page obsidian-mode">
        <aside className="whiteboard-vault-pane">
          <div className="whiteboard-vault-search">
            <div className="search-box whiteboard-search">
              <Search size={15} />
              <input value={boardQuery} onChange={(event) => setBoardQuery(event.target.value)} placeholder={t("whiteboard.search")} />
            </div>
            <button className="icon-button" type="button" title={t("common.newFolder")} onClick={createFolder}>
              <Folder size={16} />
            </button>
          </div>
          <div className="whiteboard-tree">{renderFolderNode(folderTree)}</div>
          <div className="whiteboard-vault-footer">Myworks</div>
        </aside>
        <div className="whiteboard-main obsidian-canvas-shell">
          <div className="whiteboard-tabbar">
            <button className="whiteboard-new-tab" type="button" disabled={disabled} onClick={() => void createBoardInActiveFolder()}>
              <Plus size={17} />
            </button>
          </div>
          <div className="whiteboard-empty-shell">
            <Network size={34} />
            <h2>{t("view.whiteboard.title")}</h2>
            <p>{t("view.whiteboard.subtitle")}</p>
            <button className="primary-button" type="button" disabled={disabled} onClick={() => void createBoardInActiveFolder()}>
              <Plus size={16} />
              <span>{t("whiteboard.newTab")}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="whiteboard-page obsidian-mode">
      <aside className="whiteboard-vault-pane">
        <div className="whiteboard-vault-search">
          <div className="search-box whiteboard-search">
            <Search size={15} />
            <input value={boardQuery} onChange={(event) => setBoardQuery(event.target.value)} placeholder={t("whiteboard.search")} />
          </div>
          <button className="icon-button" type="button" title={t("common.newFolder")} onClick={createFolder}>
            <Folder size={16} />
          </button>
        </div>
        <div className="whiteboard-tree">{renderFolderNode(folderTree)}</div>
        <div className="whiteboard-vault-footer">Myworks</div>
      </aside>

      <div className="whiteboard-main obsidian-canvas-shell">
        <div className="whiteboard-tabbar">
          {tabBoards.map((board) => {
            const isActiveTab = board.id === draft.id;
            const displayBoard = isActiveTab ? draft : board;
            const isRenamingTab = isActiveTab && renamingTabId === board.id;
            return (
              <div className={isActiveTab ? "whiteboard-tab active" : "whiteboard-tab"} key={board.id}>
                {isRenamingTab ? (
                  <div className="whiteboard-tab-main renaming">
                    <Network size={14} />
                    <input
                      ref={tabTitleInputRef}
                      className="whiteboard-tab-title-input"
                      value={draft.title}
                      aria-label={t("common.whiteboardTitle")}
                      onChange={(event) => editDraft((current) => ({ ...current, title: event.target.value }))}
                      onBlur={() => {
                        setRenamingTabId(undefined);
                        void saveWhiteboardDraft();
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.currentTarget.blur();
                        if (event.key === "Escape") setRenamingTabId(undefined);
                      }}
                    />
                  </div>
                ) : (
                  <button
                    className="whiteboard-tab-main"
                    type="button"
                    title={t("common.edit")}
                    onClick={() => onSelect(board.id)}
                    onDoubleClick={(event) => {
                      event.preventDefault();
                      startTabRename(board);
                    }}
                  >
                    <Network size={14} />
                    <span>{displayBoard.title}</span>
                  </button>
                )}
                <button className="whiteboard-tab-close" type="button" title={t("common.deleteWhiteboard")} onClick={() => void onDelete(displayBoard)}>
                  <X size={13} />
                </button>
              </div>
            );
          })}
          <button className="whiteboard-new-tab" type="button" disabled={disabled} onClick={() => void createBoardInActiveFolder()}>
            <Plus size={17} />
          </button>
          <div className="whiteboard-tab-spacer" />
          <button className="icon-button" type="button" title={t("common.exportCanvas")} onClick={() => void onExport(draft)}>
            <Download size={16} />
          </button>
          <button className="icon-button" type="button" title="More">
            <MoreHorizontal size={16} />
          </button>
        </div>

        <div className="whiteboard-canvas-title">
          <input
            value={draft.title}
            onChange={(event) => editDraft((current) => ({ ...current, title: event.target.value }))}
            onBlur={() => void saveWhiteboardDraft()}
            aria-label={t("common.whiteboardTitle")}
          />
          <select
            value={draft.folder_path}
            onChange={(event) => {
              const folderPath = event.target.value;
              setActiveFolderPath(folderPath);
              editDraft((current) => ({ ...current, folder_path: folderPath }));
            }}
            onBlur={() => void saveWhiteboardDraft()}
            aria-label="Whiteboard folder"
          >
            {collectWhiteboardFolderPaths(whiteboards, activeFolderPath).map((folderPath) => (
              <option value={folderPath} key={folderPath}>
                {folderPath}
              </option>
            ))}
          </select>
          <select
            value={draft.project}
            onChange={(event) => editDraft((current) => ({ ...current, project: event.target.value }))}
            onBlur={() => void saveWhiteboardDraft()}
            aria-label="Whiteboard project"
          >
            <option value="">{t("common.noProjects")}</option>
            {externalContext.topicNames.map((topicName) => (
              <option value={topicName} key={topicName}>
                {topicName}
              </option>
            ))}
          </select>
          <div className={`whiteboard-save-state ${saveState}`}>{whiteboardSaveStateLabel(saveState, t)}</div>
        </div>

        <div className="whiteboard-canvas-frame">
          <div className="whiteboard-canvas-controls">
            <button className="icon-button" type="button" title={t("whiteboard.addNote")} onClick={() => addNoteAt()}>
              <Plus size={16} />
            </button>
            <button className="icon-button" type="button" title={t("whiteboard.resetView")} onClick={resetView}>
              <RefreshCw size={16} />
            </button>
            <button className="icon-button" type="button" title={t("whiteboard.zoomIn")} onClick={() => setZoom(0.1)}>
              <ZoomIn size={16} />
            </button>
            <button className="icon-button" type="button" title={t("whiteboard.zoomOut")} onClick={() => setZoom(-0.1)}>
              <ZoomOut size={16} />
            </button>
          </div>
          <div className="whiteboard-create-dock">
            <button type="button" title={t("common.createNote")} onClick={() => addNoteAt()}>
              <FileText size={25} />
            </button>
            <button type="button" title={t("common.createQuestion")} onClick={() => addCard("question", "Open question")}>
              <Sparkles size={25} />
            </button>
            <button type="button" title={t("whiteboard.sourcesAvailable", { count: knowledgeCount })}>
              <Tags size={25} />
            </button>
          </div>

          <div
            className="whiteboard-canvas"
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerLeave={() => setDragState(undefined)}
            onDoubleClick={handleCanvasDoubleClick}
            onWheel={handleCanvasWheel}
          >
            <div
              className="whiteboard-world"
              style={{
                transform: `translate(${draft.canvas.viewport.x}px, ${draft.canvas.viewport.y}px) scale(${draft.canvas.viewport.zoom})`
              }}
            >
              <svg className="whiteboard-edges" width="4200" height="3000" viewBox="-1000 -800 4200 3000" aria-hidden="true">
                {draft.canvas.connections.map((connection) => {
                  const from = draft.canvas.cards.find((card) => card.id === connection.from_card_id);
                  const to = draft.canvas.cards.find((card) => card.id === connection.to_card_id);
                  if (!from || !to) return null;
                  const start = cardCenter(from);
                  const end = cardCenter(to);
                  const midX = (start.x + end.x) / 2;
                  const midY = (start.y + end.y) / 2;
                  return (
                    <g key={connection.id}>
                      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={connection.color ?? "#6f7f78"} strokeWidth="2" />
                      {connection.label ? (
                        <text x={midX} y={midY - 8} textAnchor="middle">
                          {connection.label}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </svg>

              {draft.canvas.groups.map((group) => (
                <div
                  className="whiteboard-group"
                  key={group.id}
                  style={{
                    left: group.x,
                    top: group.y,
                    width: group.width,
                    height: group.height,
                    background: group.color
                  }}
                >
                  <span>{group.title}</span>
                </div>
              ))}

              {selectedCard ? (
                <div
                  className="whiteboard-floating-toolbar"
                  style={{
                    left: selectedCard.x + selectedCard.width / 2 - 92,
                    top: selectedCard.y - 58
                  }}
                >
                  <button type="button" title={t("common.deleteCard")} onClick={deleteSelectedCard}>
                    <Trash2 size={17} />
                  </button>
                  <button type="button" title="Color" onClick={cycleSelectedCardColor}>
                    <Palette size={17} />
                  </button>
                  <button type="button" title={t("common.connectSelectedCards")} onClick={connectSelectedCards}>
                    <Link2 size={17} />
                  </button>
                  <button type="button" title={t("common.edit")} onClick={() => setEditingCardId(selectedCard.id)}>
                    <Pencil size={17} />
                  </button>
                </div>
              ) : null}

              {draft.canvas.cards.map((card) => (
                <div
                  className={selectedCardIds.includes(card.id) ? `whiteboard-card selected type-${card.type}` : `whiteboard-card type-${card.type}`}
                  key={card.id}
                  data-whiteboard-card-id={card.id}
                  onPointerDownCapture={(event) => {
                    if (event.button === 0) cardInteractionRef.current = card.id;
                  }}
                  onPointerDown={(event) => handleCardPointerDown(event, card)}
                  style={{
                    left: card.x,
                    top: card.y,
                    width: card.width,
                    minHeight: card.height,
                    background: card.color
                  }}
                  onDoubleClick={() => setEditingCardId(card.id)}
                >
                  <div className="whiteboard-card-head">
                    <span>{whiteboardCardTypeLabel(card.type, t)}</span>
                    {card.source ? <b>{card.source.kind}</b> : <span className="whiteboard-drag-dots">::</span>}
                  </div>
                  {card.source ? <strong>{card.title}</strong> : null}
                  <textarea
                    className="whiteboard-note-editor"
                    value={card.content}
                    placeholder={t("whiteboard.notePlaceholder")}
                    autoFocus={editingCardId === card.id}
                    onFocus={() => {
                      setSelectedCardIds([card.id]);
                      setEditingCardId(card.id);
                    }}
                    onChange={(event) => updateCardContent(card, event.target.value)}
                    onBlur={() => handleCardEditorBlur(card.id)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function whiteboardSaveStateLabel(state: "saved" | "dirty" | "saving" | "error", t: Translator): string {
  switch (state) {
    case "dirty":
      return t("status.draft");
    case "saving":
      return t("brand.syncing");
    case "error":
      return "Save failed";
    case "saved":
    default:
      return "Saved";
  }
}

function whiteboardCardTypeLabel(type: WhiteboardCard["type"], t: Translator): string {
  switch (type) {
    case "source_ref":
      return t("common.source");
    case "knowledge_ref":
      return t("common.knowledge");
    case "lead_ref":
      return t("common.lead");
    case "thread_ref":
      return "Thread";
    case "report_ref":
      return t("project.reports");
    case "question":
      return t("common.question");
    case "text":
    default:
      return t("common.createNote");
  }
}
