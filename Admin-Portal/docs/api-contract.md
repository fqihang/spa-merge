# SPA Admin Portal API Contract Draft

Last updated: 2026-05-23

This contract is intentionally privacy-safe. Payloads should carry ids, versions, counts, health summaries, and command metadata, not user knowledge content.

## Device APIs

### Register Or Refresh Device

`POST /api/devices/register`

Request:

```json
{
  "device_id": "dev_xxx",
  "installation_id": "ins_xxx",
  "software_id": "spa-desktop",
  "app_version": "1.0.0",
  "build_channel": "dev",
  "platform": "darwin",
  "os_version": "macOS 15.x",
  "arch": "arm64",
  "capabilities": ["diagnostics.v1", "cloud-defaults.v1", "commands.v1"]
}
```

Response:

```json
{
  "ok": true,
  "device_token": "masked-server-issued-token",
  "server_time": "2026-05-23T00:00:00.000Z",
  "heartbeat_interval_sec": 300,
  "command_poll_interval_sec": 120
}
```

### Heartbeat

`POST /api/devices/:device_id/heartbeat`

Request:

```json
{
  "installation_id": "ins_xxx",
  "app_version": "1.0.0",
  "build_channel": "dev",
  "active": true,
  "health": {
    "core_ok": true,
    "db_ok": true,
    "last_error_count": 2,
    "log_run_id": "20260523T080000Z-abcd"
  }
}
```

Response:

```json
{
  "ok": true,
  "pending_command_count": 1,
  "latest_prompt_pack_version": "prompt-pack-2026-05-23.1"
}
```

## Prompt Defaults APIs

### Pull Active Defaults

`GET /api/defaults/active?software_id=spa-desktop&channel=dev`

Response:

```json
{
  "prompt_pack": {
    "id": "pack_spa_default",
    "version": "2026-05-23.1",
    "status": "active",
    "prompts": [
      {
        "key": "lead_distribution_compile",
        "title": "Lead Distribution Compile",
        "prompt": "..."
      }
    ]
  },
  "product_config": {
    "version": "2026-05-23.1",
    "values": {
      "auto_compile_new_leads_default": false
    }
  }
}
```

SPA uses this response for explicit reset/restore flows or optional update prompts. It must not silently overwrite local user edits.

## Command APIs

### Poll Commands

`POST /api/devices/:device_id/commands/poll`

Request:

```json
{
  "installation_id": "ins_xxx",
  "capabilities": ["diagnostics.v1", "commands.v1"]
}
```

Response:

```json
{
  "commands": [
    {
      "id": "cmd_xxx",
      "type": "collect_debug_bundle",
      "expires_at": "2026-05-23T01:00:00.000Z",
      "payload": {
        "include_core_logs": true,
        "include_shell_logs": true,
        "include_process_snapshot": true
      }
    }
  ]
}
```

### Claim Command

`POST /api/devices/:device_id/commands/:command_id/claim`

Response:

```json
{
  "ok": true,
  "upload": {
    "method": "PUT",
    "url": "https://storage.example/upload/signed-url",
    "expires_at": "2026-05-23T01:00:00.000Z"
  }
}
```

### Complete Command

`POST /api/devices/:device_id/commands/:command_id/complete`

Request:

```json
{
  "status": "succeeded",
  "result": {
    "debug_bundle_id": "dbg_xxx",
    "bundle_size_bytes": 123456,
    "summary": "Uploaded sanitized diagnostics bundle."
  }
}
```

Failure request:

```json
{
  "status": "failed",
  "error": "debug_bundle_upload_failed"
}
```

## Admin Web APIs

Admin web APIs require Google-authenticated admin session.

- `GET /api/admin/metrics/dau`
- `GET /api/admin/devices`
- `GET /api/admin/devices/:device_id`
- `POST /api/admin/devices/:device_id/commands`
- `GET /api/admin/commands`
- `GET /api/admin/prompt-packs`
- `POST /api/admin/prompt-packs`
- `POST /api/admin/prompt-packs/:id/publish`
- `GET /api/admin/audit-logs`

## QQ Relay APIs

QQ Relay lets one team-owned QQ Bot serve many local SPA installations. Admin creates a route key for each member. The member sends `/start <route_key>` to the team Bot. The relay binds that QQ conversation to the route key, queues later QQ events, and the member's SPA polls outbound.

### Create Or Update Binding

`POST /api/qq-relay/bindings`

Requires `x-admin-token` when `SPA_ADMIN_TOKEN` is configured.

Request:

```json
{
  "route_key": "qq-t-growth-mina",
  "member_id": "mina",
  "device_id": "dev_xxx",
  "display_name": "Mina",
  "pull_secret": "member-secret"
}
```

### Ingest QQ Event

`POST /api/qq-relay/events`

Requires `x-qq-relay-secret` when `SPA_QQ_RELAY_INGRESS_SECRET` is configured.

Pairing event:

```json
{
  "t": "AT_MESSAGE_CREATE",
  "d": {
    "id": "msg_pair",
    "guild_id": "guild_1",
    "channel_id": "channel_1",
    "content": "/start qq-t-growth-mina",
    "author": { "id": "user_1", "username": "Mina" }
  }
}
```

Normal events from the same conversation are queued for `qq-t-growth-mina`.

### Poll Events

`POST /api/qq-relay/events/poll`

Request:

```json
{
  "route_key": "qq-t-growth-mina",
  "pull_secret": "member-secret",
  "limit": 25
}
```

Response:

```json
{
  "ok": true,
  "events": [
    {
      "id": "relay_event_id",
      "route_key": "qq-t-growth-mina",
      "event_id": "AT_MESSAGE_CREATE:guild:guild_1:channel:channel_1:msg_2",
      "conversation_id": "guild:guild_1:channel:channel_1",
      "message_id": "msg_2",
      "received_at": "2026-05-23T00:00:00.000Z",
      "payload": {}
    }
  ]
}
```

### Ack Event

`POST /api/qq-relay/events/:event_id/ack`

Request:

```json
{
  "route_key": "qq-t-growth-mina",
  "pull_secret": "member-secret"
}
```
