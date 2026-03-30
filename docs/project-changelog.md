# Project Changelog

## [1.0.0] — 2026-03-25

Initial production release of Integration Hub.

### Added

#### Phase 1 — Project Setup
- FastAPI application scaffold with 5-layer architecture (Router/Service/Repository/Schema/Model)
- PostgreSQL 16 async engine via asyncpg + SQLAlchemy 2.0
- Redis 7 integration for rate limiting and caching
- Alembic migration framework with initial schema
- `BaseRepository` with mandatory `workspace_id` isolation enforcement
- Docker Compose dev stack (postgres, redis, backend, frontend)
- AES-256-GCM encryption core (`encryption.py`) with key versioning
- Field masking utility (`masking.py`) — prevents secrets leaking into logs

#### Phase 2 — Auth & Workspace
- JWT authentication: access token (15 min, memory-only) + refresh token (30d, HttpOnly cookie)
- SELECT FOR UPDATE on refresh token rotation to prevent race conditions
- User registration and login endpoints
- Workspace CRUD with member management (owner/admin/member roles)
- `ActorContext` FastAPI dependency — injects caller identity from JWT into every request
- Audit logging of all mutations via `ActorContext`

#### Phase 3 — Credential Vault
- AES-256-GCM encrypted credential storage with `key_version` column
- Support for credential types: API Key, Basic Auth, Bearer Token, OAuth2
- OAuth2 token refresh with Redis distributed lock (prevents thundering herd)
- Credential revocation (status = revoked)
- Raw credential values never returned in API responses (write-only pattern)

#### Phase 4 — Integration Engine
- Integration definition CRUD (name, base_url, auth config, field mappings)
- Execution pipeline: Load → SSRF guard → Auth inject → HTTP execute → Transform → Log
- SSRF guard blocking private IP ranges and localhost
- Auth adapters: None, Basic, Bearer, API Key, OAuth2
- Response transform engine (field mapping, type coercion)
- Revoked credential check enforced in execute path
- Shared `AsyncClient` with connection pooling

#### Phase 5 — Webhook Service
- Webhook endpoint management (create, list, rotate secret, delete)
- Inbound webhook receiver at `/webhooks/{endpoint_id}`
- HMAC-SHA256 signature verification (constant-time comparison)
- Webhook processing moved to `BackgroundTask` (non-blocking inbound response)
- Webhook secrets encrypted with AES-256-GCM (decryptable for HMAC signing)

#### Phase 6 — Log Tracing & Audit
- Append-only `execution_logs` table (never updated or deleted)
- Append-only `audit_logs` table for all workspace mutations
- SSE ticket system: short-lived Redis token prevents JWT in URL
- Real-time log streaming via Server-Sent Events
- Log query API with filtering (integration, status, date range, pagination)

#### Phase 7 — Frontend Dashboard
- React 18 + TypeScript SPA with TanStack Router v1
- Pages: Login, Dashboard, Integrations, Credentials, Webhooks, Logs
- TanStack Query v5 for all server state (fetch, cache, invalidate)
- Zustand stores for auth and workspace client state
- Zod schema validation on all forms
- SSE log streaming via EventSource with ticket auth

#### Phase 8 — Testing
- Unit tests: encryption, masking, webhook signature, JWT security, auth adapters, transform engine
- Integration tests: auth endpoints, credential endpoints, integration endpoints, tenant isolation
- Tenant isolation tests: cross-workspace access verified to return 403/404

#### Phase 9 — Docs & Deployment
- Health check endpoint `GET /api/v1/health` — checks DB + Redis connectivity
- Production `docker-compose.prod.yml` — no source mounts, restart policies, no exposed DB ports
- `backend/Dockerfile` — production image (no --reload)
- `frontend/Dockerfile` — multi-stage build (node:20 → nginx:alpine)
- `nginx.conf` — SPA fallback, /api/ and /webhooks/ proxy, gzip, static asset caching
- `README.md` — quickstart guide (clone → running in under 5 min)
- `docs/system-architecture.md` — full architecture, security flows, data flow diagrams
- `docs/deployment-guide.md` — env vars reference, migration commands, production checklist
- `docs/code-standards.md` — 5-layer pattern, naming conventions, 10 invariants

### Security

14 Red Team findings resolved before v1.0.0 (see `plans/260324-1046-integration-hub/plan.md` for full list).

Critical fixes: JWT-in-URL eliminated, tenant isolation enforced, key versioning, refresh token race condition, SSRF guard, audit actor from DI.
