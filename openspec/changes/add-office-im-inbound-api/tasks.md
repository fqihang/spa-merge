## 1. API Contract

- [x] 1.1 Add OpenSpec proposal, design, specs, and tasks
- [x] 1.2 Add request validation schema for office IM messages
- [x] 1.3 Normalize provider/sender/conversation/message fields into `InboundMessageInput`

## 2. Core Endpoint

- [x] 2.1 Add `POST /integrations/office-im/messages`
- [x] 2.2 Reuse existing inbound dedupe behavior
- [x] 2.3 Auto-route capture-mode messages into Leads by default
- [x] 2.4 Support `auto_route: false` for store-only intake

## 3. Documentation

- [x] 3.1 Update README API section with endpoint and example
- [x] 3.2 Update PRD requirements
- [x] 3.3 Update PRD change log

## 4. Verification

- [x] 4.1 Validate OpenSpec change
- [x] 4.2 Run typecheck/build
- [x] 4.3 Verify endpoint with local core on a test port
- [x] 4.4 Verify idempotent repeat delivery
