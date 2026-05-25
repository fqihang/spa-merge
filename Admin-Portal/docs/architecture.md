# SPA Admin Portal Architecture

Last updated: 2026-05-23

## Boundary

Admin Portal is a cloud service. It should not run inside the SPA desktop app.

Recommended V0 shape:

```txt
SPA desktop
  Wails shell / local core
      -> Admin client
          register device
          send heartbeat
          pull default config/prompt pack
          poll command queue
          upload sanitized debug bundle

Admin Portal cloud
  Web UI
  API server
  Postgres DB
  object storage for debug bundles
  QQ Relay
  Google OAuth for admin users
```

## Client-Side SPA Additions

Add a `CloudAdminClient` or `AdminControlPlaneClient` behind settings/config.

Responsibilities:

- Create/read local identity.
- Register or refresh device on app start.
- Send heartbeat on startup and periodic interval.
- Pull cloud defaults when user asks for factory/default restore.
- Poll commands at a conservative interval.
- Execute allowed commands through local services such as `debug:bundle`.
- Upload sanitized debug bundles to a signed upload URL.

The client must be optional. SPA must work fully offline and local-first when Admin is not configured.

## Admin Cloud Services

### Auth Service

- Google OAuth login.
- Allowlist by email domain or explicit admin user table.
- Roles: `owner`, `maintainer`, `viewer`.

### Device Registry

Stores installation identity, app version, heartbeat status, and health summary.

### Metrics Service

Computes DAU and version/activity aggregates from heartbeats.

### Prompt Config Service

Stores versioned default prompt packs and product config.

Prompt pack lifecycle:

```txt
draft -> published -> active
```

Rollout targeting can start simple:

- channel: `stable`, `beta`, `dev`
- app version min/max
- explicit device ids

### Command Service

Stores command queue and command results.

Command lifecycle:

```txt
queued -> claimed -> running -> succeeded
                       -> failed
                       -> expired
                       -> canceled
```

Commands should be idempotent or have a client-side dedupe key.

### QQ Relay Service

The QQ connector uses team relay mode by default because QQ Platform events cannot call each employee's private `127.0.0.1` SPA endpoint.

```txt
QQ Platform Bot
  -> Admin Portal QQ Relay
      -> route-key binding / event queue
          <- Member SPA outbound poll
              -> local InboundMessage -> Lead
```

Responsibilities:

- Store member route bindings such as `qq-t-growth-mina`.
- Bind a QQ conversation when a user sends `/start <route_key>` or `/pair <route_key>` to the team Bot.
- Queue official QQ event payloads per route key after binding.
- Let member SPA clients poll `/api/qq-relay/events/poll` with route key plus pull secret.
- Mark events delivered only after the SPA acknowledges them.
- Keep QQ message payloads transient/operational. Relay is a routing queue, not a long-term knowledge store.

### Debug Bundle Storage

Admin API issues signed upload targets. SPA uploads sanitized debug bundles directly to storage when possible. Admin stores metadata and download access control.

## Data Model

Core tables:

- `admin_users`
- `devices`
- `device_heartbeats`
- `prompt_packs`
- `prompt_pack_versions`
- `product_config_versions`
- `device_config_state`
- `commands`
- `command_results`
- `debug_bundles`
- `audit_logs`

## Security Model

- Google login protects human Admin access.
- SPA devices do not use Google login. They use device enrollment credentials or installation tokens.
- Device credentials should be revocable.
- Admin command APIs require admin role authorization.
- Device command polling requires device authentication and only returns commands for that device.
- Debug bundle access requires admin authorization and audit logging.

## Operational Rules

- Heartbeats must be small and privacy-safe.
- Prompt/config pull must be versioned and traceable.
- Admin command execution must have expiry and rate limits.
- `collect_debug_bundle` must default to sanitized logs only.
- SPA should log Admin client events locally through Diagnostic Logging Service.

## First Implementation Slice

1. Define shared contracts in `src/shared`.
2. Build Admin API skeleton with in-memory or SQLite/Postgres-backed device registration and heartbeat.
3. Build Admin web dashboard showing active devices and version distribution.
4. Add SPA local identity and heartbeat client behind an opt-in Admin endpoint config.
5. Add prompt-pack pull and local restore-defaults flow.
6. Add command queue and `collect_debug_bundle`.
