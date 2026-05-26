export type TopicReportSubmitCheckLevel = "warning" | "blocking";

export interface TopicReportSubmitCheck {
  code: "empty_source_set" | "missing_template" | "missing_push_route" | "focus_note_signal_confirmation";
  level: TopicReportSubmitCheckLevel;
  message: string;
}

export interface TopicReportSubmitCheckInput {
  selected_signal_ids: string[];
  focus_notes: string;
  focus_notes_push_signal: boolean;
  has_template: boolean;
  push_requested: boolean;
  has_push_route: boolean;
}

export function buildTopicReportSubmitChecks(input: TopicReportSubmitCheckInput): TopicReportSubmitCheck[] {
  const checks: TopicReportSubmitCheck[] = [];
  const hasFocusNotes = input.focus_notes.trim().length > 0;

  if (input.selected_signal_ids.length === 0 && !hasFocusNotes) {
    checks.push({
      code: "empty_source_set",
      level: "blocking",
      message: "Select at least one signal or write report focus notes before generating/submitting a report."
    });
  }

  if (!input.has_template) {
    checks.push({
      code: "missing_template",
      level: "warning",
      message: "No synced report template is selected. SPA can save a local draft, but the report may not match the Merge Portal format."
    });
  }

  if (input.push_requested && !input.has_push_route) {
    checks.push({
      code: "missing_push_route",
      level: "blocking",
      message: "Configure a Merge Portal push route before pushing report material or signals."
    });
  }

  if (input.push_requested && input.focus_notes_push_signal && hasFocusNotes) {
    checks.push({
      code: "focus_note_signal_confirmation",
      level: "warning",
      message: "Report focus notes are marked as a signal. Review wording and privacy before pushing."
    });
  }

  return checks;
}
