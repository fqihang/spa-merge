import { FileText, MessageSquare, Search, Sparkles } from "lucide-react";
import type {
  EntryStatus,
  EntryType,
  Lead,
  Project,
  Thread,
  WeeklyReportStatus,
  WeeklyReportExport
} from "../../shared/types";
import type { Translator, TranslationKey, LanguageCode } from "../i18n";
import type { KnowledgeDetailView, ViewKey } from "../app-types";
import {
  artifactViewToThreadType,
  threadTypeToArtifactView
} from "../features/artifacts/artifact-modules";
import {
  fallbackT,
  typeLabelKeys,
  statusLabelKeys,
  leadStatusLabelKeys,
  threadStatusLabelKeys,
  projectStatusLabelKeys,
  weeklyStatusLabelKeys
} from "../app-constants";

// ─── Label helpers ─────────────────────────────────────────────────────────────

export function entryTypeLabel(type: EntryType, t: Translator = fallbackT): string {
  return t(typeLabelKeys[type]);
}

export function entryStatusLabel(status: EntryStatus, t: Translator = fallbackT): string {
  return t(statusLabelKeys[status]);
}

export function leadStatusLabel(status: Lead["status"], t: Translator = fallbackT): string {
  return t(leadStatusLabelKeys[status]);
}

export function threadStatusLabel(status: Thread["status"], t: Translator = fallbackT): string {
  return t(threadStatusLabelKeys[status]);
}

export function threadTypeLabel(type: Thread["type"], t: Translator = fallbackT): string {
  switch (type) {
    case "follow_up":
      return t("type.followUp");
    case "badcase":
      return t("type.badcase");
    case "goodcase":
      return t("type.goodcase");
    case "idea":
      return t("type.idea");
    case "verification":
      return t("type.verification");
    case "gap":
    default:
      return t("type.gap");
  }
}

export function projectStatusLabel(status: Project["status"], t: Translator = fallbackT): string {
  return t(projectStatusLabelKeys[status]);
}

export function weeklyStatusLabel(status: WeeklyReportStatus, t: Translator = fallbackT): string {
  return t(weeklyStatusLabelKeys[status]);
}

export function languageLabelKey(language: LanguageCode): TranslationKey {
  if (language === "zh") return "language.zh";
  if (language === "id") return "language.id";
  return "language.en";
}

// ─── View / nav helpers ────────────────────────────────────────────────────────

export function listLabel(view: ViewKey, t: Translator = fallbackT): string {
  if (view === "projects") return t("list.projects");
  if (view === "inbox") return t("list.leads");
  if (viewToThreadType(view)) return t("list.threads");
  if (view === "evidence") return t("list.notes");
  return t("list.entries");
}

export function listFirstGridClass(view: ViewKey): string {
  if (view === "inbox") return "content-grid inbox-list-grid";
  if (view === "evidence") return "content-grid notes-list-grid";
  if (view === "projects") return "content-grid list-first-grid";
  if (viewToThreadType(view)) return "content-grid artifact-list-grid";
  return "content-grid";
}

export function isKnowledgeDetailView(view: ViewKey): view is KnowledgeDetailView {
  return view === "evidence" || Boolean(viewToThreadType(view));
}

export function knowledgeDetailTitle(view: KnowledgeDetailView, t: Translator = fallbackT): string {
  if (view === "evidence") return t("view.noteDetail.title");
  if (view === "followUps") return t("view.followUpDetail.title");
  if (view === "badcases") return t("view.badcaseDetail.title");
  if (view === "goodcases") return t("view.goodcaseDetail.title");
  if (view === "ideas") return t("view.ideaDetail.title");
  if (view === "verifications") return t("view.verificationDetail.title");
  return t("view.gapDetail.title");
}

export function viewToThreadType(view: ViewKey): Thread["type"] | undefined {
  return artifactViewToThreadType(view);
}

export function threadTypeToView(type: Thread["type"]): ViewKey {
  return threadTypeToArtifactView(type);
}

// ─── Chat ──────────────────────────────────────────────────────────────────────

export function chatModeIcon(mode: string) {
  if (mode === "search") return Search;
  if (mode === "summarize") return FileText;
  if (mode === "discover") return Sparkles;
  return MessageSquare;
}

// ─── Generic text utils ────────────────────────────────────────────────────────

export function createLocalId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function truncateText(value: string, maxLength: number): string {
  const text = value.trim().replace(/\s+/g, " ");
  return text.length > maxLength ? `${text.slice(0, maxLength - 3)}...` : text;
}

export function splitTopics(value?: string | string[]): string[] {
  const values = Array.isArray(value) ? value : value?.split(",");
  return (
    values
      ?.map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 12) ?? []
  );
}

// ─── Tag display ───────────────────────────────────────────────────────────────

export function displayTagValue(value: string): string {
  const normalized = value.trim().toLocaleLowerCase();
  if (normalized === "evidence") return "note";
  if (normalized === "badcase") return "negative note";
  if (normalized === "goodcase") return "positive note";
  return value;
}

export function displayTagValues(values: string[]): string[] {
  const seen = new Set<string>();
  return values
    .map(displayTagValue)
    .filter((value) => {
      const normalized = value.trim().toLocaleLowerCase();
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

export function formatDisplayTags(values: string[]): string {
  return displayTagValues(values).join(", ");
}

// ─── Date / time formatters ────────────────────────────────────────────────────

export function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function formatFullDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function currentWeekStart(): string {
  const now = new Date();
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
  const year = monday.getFullYear();
  const month = String(monday.getMonth() + 1).padStart(2, "0");
  const date = String(monday.getDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
}

export function parseInputDate(value: string): Date | undefined {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

export function toInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatInputDateShort(value: string): string {
  const date = parseInputDate(value);
  if (!date) return value;
  return new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit" }).format(date);
}

export function startOfWeekInput(value: string): string {
  const date = parseInputDate(value);
  if (!date) return currentWeekStart();
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + mondayOffset);
  return toInputDate(date);
}

export function addInputDays(value: string, days: number): string {
  const date = parseInputDate(value) ?? parseInputDate(currentWeekStart()) ?? new Date();
  date.setDate(date.getDate() + days);
  return toInputDate(date);
}

export function buildWeekDays(weekStart: string): Array<{ value: string; label: string; shortDate: string }> {
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return labels.map((label, index) => {
    const value = addInputDays(weekStart, index);
    return { value, label, shortDate: formatInputDateShort(value) };
  });
}

export function formatWeekRange(weekStart: string): string {
  return `${weekStart} - ${addInputDays(weekStart, 6)}`;
}

// ─── Number formatting ────────────────────────────────────────────────────────

export function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// ─── File / export helpers ─────────────────────────────────────────────────────

export function inferWeeklyFileFormat(file: File): "markdown" | "docx" {
  const name = file.name.toLocaleLowerCase();
  if (name.endsWith(".docx")) return "docx";
  if (name.endsWith(".md") || name.endsWith(".markdown") || name.endsWith(".txt")) return "markdown";
  throw new Error("Only Markdown and DOCX files are supported.");
}

export function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, "").trim() || "Imported weekly file";
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result);
    };
    reader.readAsDataURL(file);
  });
}

export function base64ToArrayBuffer(value: string): ArrayBuffer {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer as ArrayBuffer;
}

export function downloadWeeklyExport(output: WeeklyReportExport): void {
  const content = output.encoding === "base64" ? base64ToArrayBuffer(output.content) : output.content;
  const blob = new Blob([content], { type: output.mime_type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = output.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function formatTraceValue(value?: string | number | null): string {
  if (value === undefined || value === null || value === "") return "none";
  return String(value);
}
