# Admin Server

Cloud API surface for SPA Admin Portal.

Planned responsibilities:

- Google OAuth session validation for Admin web APIs.
- Device registration and heartbeat ingestion.
- Prompt pack and product config versioning.
- Command queue and command result ingestion.
- Debug bundle upload metadata and access control.
- Audit logs for admin actions and remote commands.

Do not import local SPA core services here. Use explicit HTTP/API contracts between SPA desktop and Admin cloud.
