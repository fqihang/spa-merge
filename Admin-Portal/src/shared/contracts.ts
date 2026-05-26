export type AdminRole = "owner" | "maintainer" | "viewer";

export type DeviceCommandType = "collect_debug_bundle" | "refresh_cloud_defaults" | "report_status";

export type DeviceCommandStatus = "queued" | "claimed" | "running" | "succeeded" | "failed" | "expired" | "canceled";

export interface SpaDeviceIdentity {
  device_id: string;
  installation_id: string;
  software_id: string;
  app_version: string;
  build_channel: "dev" | "beta" | "stable";
  platform: "darwin" | "windows" | "linux";
  os_version?: string;
  arch?: string;
  capabilities: string[];
}

export interface SpaDeviceHeartbeat {
  installation_id: string;
  app_version: string;
  build_channel: string;
  active: boolean;
  health: {
    core_ok?: boolean;
    db_ok?: boolean;
    last_error_count?: number;
    log_run_id?: string;
  };
}

export interface PromptPackSummary {
  id: string;
  version: string;
  status: "draft" | "published" | "active" | "archived";
  channel: "dev" | "beta" | "stable";
  created_at: string;
  updated_at: string;
}

export interface PromptPackPrompt {
  key: string;
  title: string;
  prompt: string;
}

export interface ActiveDefaultsResponse {
  prompt_pack?: PromptPackSummary & {
    prompts: PromptPackPrompt[];
  };
  product_config?: {
    version: string;
    values: Record<string, unknown>;
  };
}

export interface DeviceCommand {
  id: string;
  type: DeviceCommandType;
  status: DeviceCommandStatus;
  device_id: string;
  installation_id?: string;
  requested_by: string;
  requested_at: string;
  expires_at: string;
  payload: Record<string, unknown>;
}

export interface DeviceCommandResult {
  status: Extract<DeviceCommandStatus, "succeeded" | "failed">;
  result?: {
    debug_bundle_id?: string;
    bundle_size_bytes?: number;
    summary?: string;
  };
  error?: string;
}

export type QQRelayBindingStatus = "active" | "paused" | "revoked";

export interface QQRelayBinding {
  route_key: string;
  member_id: string;
  device_id?: string;
  display_name?: string;
  pull_secret?: string;
  conversation_id?: string;
  conversation_type?: string;
  guild_id?: string;
  channel_id?: string;
  group_id?: string;
  user_id?: string;
  status: QQRelayBindingStatus;
  created_at: string;
  updated_at: string;
  paired_at?: string;
  last_event_at?: string;
}

export interface QQRelayBindingInput {
  route_key: string;
  member_id: string;
  device_id?: string;
  display_name?: string;
  pull_secret?: string;
}

export interface QQRelayEventEnvelope {
  id: string;
  route_key: string;
  event_id: string;
  conversation_id: string;
  message_id?: string;
  received_at: string;
  payload: Record<string, unknown>;
}

export interface QQRelayEventIngestResult {
  ok: boolean;
  paired?: boolean;
  queued?: boolean;
  ignored?: boolean;
  route_key?: string;
  conversation_id?: string;
  event_id?: string;
  error?: string;
}

export interface QQRelayPollRequest {
  route_key: string;
  pull_secret?: string;
  limit?: number;
}

export interface QQRelayPollResponse {
  ok: boolean;
  events: QQRelayEventEnvelope[];
}
