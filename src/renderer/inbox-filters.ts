import type { Lead } from "./types";

export function shouldShowLeadInActiveInbox(lead: Lead): boolean {
  return lead.status !== "archived" && lead.status !== "materialized";
}
