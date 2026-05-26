# SPA Admin Portal

SPA Admin Portal is the cloud-side product operations console for SPA desktop installations.

It is intentionally separate from the local SPA app and from Merge Portal:

- SPA desktop owns local capture, AI Compile, personal knowledge, and local logs.
- Merge Portal owns topic collaboration and feedback.
- Admin Portal owns product operations: device registry, heartbeat/DAU, prompt defaults, remote maintenance commands, and admin authentication.

## Directory Shape

```txt
Admin-Portal/
  docs/
    prd.md
    architecture.md
    api-contract.md
    ralph-loop.md
  src/
    server/   # cloud API, auth, DB access, command queue
    web/      # admin console UI
    shared/   # shared API/domain contracts
  db/
    migrations/
  scripts/
```

## V0 Scope

- Google-login protected admin console.
- Device/software installation registry.
- Heartbeat ingestion and DAU-style activity metrics.
- Versioned cloud defaults for Brain prompts and product config.
- SPA client pull of cloud defaults for "restore factory defaults".
- Remote command queue for selected devices, starting with sanitized debug-log collection.
- QQ Bot Relay for team-owned QQ Bot capture: bind member route keys, receive official QQ events, queue per-member events, and let local SPA clients poll outbound.

## Non-Goals For V0

- Reading personal SPA content from user devices.
- Syncing local personal knowledge to Admin.
- Silent raw log or raw lead upload.
- Replacing Merge Portal topic collaboration.

## QQ Relay Dev Server

```bash
npm run admin:qq-relay
```

Default URL: `http://127.0.0.1:37821`.

Useful environment variables:

- `SPA_ADMIN_PORT`: local relay port.
- `SPA_ADMIN_QQ_RELAY_DB`: SQLite file path.
- `SPA_ADMIN_TOKEN`: optional admin API token for route creation.
- `SPA_QQ_RELAY_INGRESS_SECRET`: optional shared secret expected from the QQ event ingress.
