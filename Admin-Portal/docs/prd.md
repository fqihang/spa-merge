# SPA Admin Portal PRD

Last updated: 2026-05-23

## Purpose

Admin Portal gives SPA maintainers a cloud-side control plane for observing active SPA installations, managing default product/Brain configuration, and issuing safe maintenance commands.

The goal is operational leverage, not cloud ownership of user knowledge. SPA remains local-first. Admin should record product telemetry, configuration versions, device health, and command results, while avoiding personal content by default.

## Users

- Product maintainer: reviews DAU, app versions, prompt rollout, and device health.
- Engineer/operator: investigates failures, requests sanitized logs, and verifies command results.
- Admin owner: manages Google-login access and configuration rollout.
- Integration admin: owns shared team connectors such as QQ Bot Relay and distributes member route keys.

## Core Concepts

### Device / Installation Identity

Each SPA desktop app installation creates a stable local identity on first launch:

- `device_id`: stable local machine/device identifier for the SPA install. It must not expose hardware serial number directly.
- `installation_id`: stable app-install identifier. It changes if the user intentionally resets SPA identity.
- `software_id`: logical SPA product id/build lineage, useful for separating SPA variants or future white-label builds.
- `app_version`, `build_channel`, `platform`, `os_version`, `arch`.

The desktop app stores identity locally and includes it in heartbeat, config-pull, and command-poll requests.

### Heartbeat And DAU

SPA sends heartbeat events after startup and periodically while active.

Admin records:

- Last seen time.
- App version/build channel.
- Approximate active day.
- Health summary.
- Last known diagnostic status.

DAU is computed from distinct devices/installations with heartbeat on a given local/UTC day. V0 can show total active devices by day, app version, and build channel.

### Cloud Defaults

Admin stores versioned defaults for:

- Brain prompt templates.
- AI Compile prompt packs.
- Product defaults and feature flags.
- Optional connector default policies.

SPA keeps local user overrides. Pulling cloud defaults should not silently overwrite user custom prompts unless the user chooses a restore/reset action.

### Remote Commands

Admin can enqueue commands for a selected device/installation. SPA polls for pending commands, executes only supported safe command types, and posts command results.

V0 command types:

- `collect_debug_bundle`: create sanitized local debug bundle and upload through an Admin-provided signed upload target.
- `refresh_cloud_defaults`: pull latest Admin prompt/config defaults.
- `report_status`: send current app/core/log health summary.

Remote command execution must be traceable. Every command has requester, target, status, timestamps, expiry, result summary, and error.

### QQ Bot Relay

QQ Bot is a team connector, not a per-user local bot requirement. Admin Portal owns the relay because QQ official events are delivered to a server-side Bot/Gateway/Webhook surface, while member SPA apps are local-first and usually not publicly reachable.

V0 behavior:

- Admin creates one route key per member/device, for example `qq-t-growth-mina`.
- Admin optionally assigns a pull secret for that member route.
- The member sends `/start <route_key>` or `/pair <route_key>` to the shared QQ Bot.
- The relay binds that QQ conversation to the route key.
- Later QQ messages from that conversation are queued per route key.
- Member SPA polls the relay outbound, ingests each event locally as `InboundMessage -> Lead`, and acknowledges delivered events.

The relay should avoid becoming a content archive. It is an operational queue and pairing map for connector delivery.

## Privacy And Safety

- Admin must not collect raw leads, threads, prompts with secrets, IM message bodies, local files, screenshots, or user knowledge content by default.
- Debug bundle collection uploads only sanitized diagnostics unless a later explicit product mode adds user-visible consent for deeper data.
- Tokens, API keys, Google OAuth secrets, and connector credentials must never be exposed in Admin UI or logs.
- Admin actions that affect a device must be auditable.

## V0 Pages

- Dashboard: active devices today, 7-day trend, app versions, recent errors.
- Devices: searchable device list with last seen, version, platform, health, command history.
- Device Detail: heartbeat timeline, current config version, recent diagnostics summary, command actions.
- Prompt Defaults: prompt pack list, version detail, edit/draft/publish, rollout channel.
- Feature Flags / Product Config: default config values and rollout targeting.
- Commands: queued/running/succeeded/failed commands across devices.
- QQ Relay: route bindings, paired conversation status, queued/delivered counts, and revoke/pause controls.
- Admin Users: Google-authenticated users and roles.

## Acceptance Criteria

- A SPA app launch can register or refresh a device/installation identity.
- Admin can show active devices for today and a simple DAU trend.
- Admin can store and version default prompt packs.
- SPA can pull latest Admin defaults and use them to restore factory prompt/config defaults without erasing user overrides silently.
- Admin can enqueue a `collect_debug_bundle` command for one device.
- SPA can poll, execute, and report the result of a supported command.
- Google login gates all Admin pages.
- Every admin action and device command is auditable.
- Admin can create a QQ relay route key for a member, pair a QQ conversation with `/start <route_key>`, queue a later QQ event, and have the member SPA poll and acknowledge that event without exposing the member's local machine publicly.
