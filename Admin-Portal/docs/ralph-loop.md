# Admin Portal Ralph Loop Plan

Last updated: 2026-05-23

## Goal

Build an operational control plane for SPA installations without weakening the local-first product boundary.

## Loop 1: Admin Directory And Contracts

Outcome:

- `Admin-Portal/` exists as an independent product module.
- PRD, architecture, and API contracts define device identity, heartbeat, DAU, prompt defaults, Google login, and remote commands.

Validation:

- Contracts are privacy-safe and do not require raw local knowledge upload.
- SPA can remain fully local/offline when Admin is not configured.

## Loop 2: Device Registry And Heartbeat

Outcome:

- Admin API accepts device registration and heartbeat.
- Admin DB records devices, last seen, app version, build channel, and daily activity.
- Admin dashboard shows active devices and DAU trend.

Validation:

- A simulated SPA client can register and heartbeat.
- DAU counts distinct active devices/installations by day.

## Loop 3: Google Login And Admin Roles

Outcome:

- Admin web is gated by Google OAuth.
- Admin users table supports `owner`, `maintainer`, `viewer`.
- All admin mutations write audit logs.

Validation:

- Anonymous users cannot access pages or APIs.
- Role checks block unauthorized mutations.

## Loop 4: Cloud Defaults And Prompt Packs

Outcome:

- Admin can create/edit/publish prompt packs and product config defaults.
- SPA can pull active defaults.
- SPA restore-defaults flow can apply cloud defaults without silently overwriting local custom prompts.

Validation:

- Prompt pack versioning is visible.
- Local user overrides remain local unless reset is explicit.

## Loop 5: Remote Commands And Debug Bundle

Outcome:

- Admin can enqueue `collect_debug_bundle`.
- SPA polls commands, claims one, runs the local debug bundle harness, uploads sanitized bundle, and reports result.

Validation:

- Command lifecycle reaches `succeeded` or `failed`.
- Debug bundle excludes raw lead/thread content and secrets.

## Loop 6: Hardening

Outcome:

- Rate limits, expiry, retry, command dedupe, revocation, and diagnostic logs are in place.
- Admin UI shows command history and recent device health.

Validation:

- Failed commands are explainable.
- Device tokens can be revoked.
- Admin audit log can reconstruct who requested what and when.
