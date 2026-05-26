import type { SeaTalkGroupReadPlan, SeaTalkGroupSyncResult, SeaTalkSubscription, TaskTriggerSource } from "../../shared/types";
import type { MemoryStore } from "../db";

const DEFAULT_GROUP_LIMIT = 200;
const DEFAULT_GROUP_COLUMNS = ["message_id", "sender", "text", "timestamp", "reply_ref"];

export function buildSeaTalkGroupReadPlan(subscription: SeaTalkSubscription, triggerSource: TaskTriggerSource): SeaTalkGroupReadPlan {
  if (subscription.kind !== "group") {
    throw new Error("seatalk_group_subscription_required");
  }
  if (!subscription.conversation_id?.trim()) {
    throw new Error("seatalk_group_id_required");
  }
  return {
    kind: "group_delta",
    subscription_id: subscription.id,
    group_id: subscription.conversation_id,
    group_name: subscription.conversation_name || subscription.name || undefined,
    workspace_id: subscription.workspace_id || undefined,
    since: subscription.last_event_at,
    limit: DEFAULT_GROUP_LIMIT,
    columns: DEFAULT_GROUP_COLUMNS,
    trigger_source: triggerSource
  };
}

export async function runSeaTalkGroupSyncScaffold(
  store: MemoryStore,
  subscriptionId: string,
  triggerSource: TaskTriggerSource
): Promise<SeaTalkGroupSyncResult> {
  const subscription = store.listSeaTalkSubscriptions("group").find((item) => item.id === subscriptionId);
  if (!subscription) {
    throw new Error(`seatalk_group_subscription_not_found:${subscriptionId}`);
  }

  const readPlan = buildSeaTalkGroupReadPlan(subscription, triggerSource);
  return {
    ok: false,
    read_plan: readPlan,
    messages_seen: 0,
    digest_items_created: 0,
    leads_created: 0,
    skipped: true,
    warning: "seatalk_group_reader_not_configured",
    error: "seatalk_group_reader_not_configured"
  };
}
