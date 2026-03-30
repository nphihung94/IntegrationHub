# System Architecture

## System Overview

Integration Hub is a multi-tenant SaaS platform with three main subsystems:

1. **Integration Service** — define, configure, and execute HTTP integrations with pluggable auth adapters
2. **Log Tracing** — append-only execution logs and audit trail with SSE real-time streaming
3. **Credential Vault** — AES-256-GCM encrypted secrets with key versioning and workspace isolation

## Tech Stack

| Component | Technology | Notes |
|-----------|-----------|-------|
| API server | FastAPI 0.111 + Python 3.12 | Async, 5-layer architecture |
| Database | PostgreSQL 16 via asyncpg | No FK constraints, UUID PKs, Unix timestamps |
| Cache / Queuing | Redis 7 | Rate limiting, SSE tickets, distributed locks |
| Frontend | React 18 + TypeScript | TanStack Router v1, TanStack Query v5, Zustand |
| Validation | Zod (FE) + Pydantic v2 (BE) | Schema-first on both sides |
| Container | Docker Compose + nginx | nginx proxies /api/ and /webhooks/ |

## Component Diagram

```
┌─────────────────────────────────────────────────────┐
│                     Browser                         │
└──────────────────────┬──────────────────────────────┘
                       │ HTTP/HTTPS
┌──────────────────────▼──────────────────────────────┐
│                    nginx                            │
│  /           → frontend static (SPA)               │
│  /api/*      → backend:8000                        │
│  /webhooks/* → backend:8000                        │
└──────┬───────────────────────────┬──────────────────┘
       │                           │
┌──────▼──────┐           ┌────────▼────────┐
│  Frontend   │           │    Backend      │
│  React/TS   │           │    FastAPI      │
│  port 80    │           │    port 8000    │
└─────────────┘           └────┬───────┬────┘
                               │       │
                    ┌──────────▼──┐ ┌──▼────────┐
                    │ PostgreSQL  │ │  Redis    │
                    │  port 5432  │ │ port 6379 │
                    └─────────────┘ └───────────┘
```

## Backend 5-Layer Architecture

```
Router → Service → Repository → Schema → Model

Router      — FastAPI route handlers, auth DI injection, rate limiting
Service     — Business logic, orchestration, validation
Repository  — DB queries (always filtered by workspace_id first)
Schema      — Pydantic v2 request/response models
Model       — SQLAlchemy ORM models (no FK constraints)
```

## Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| No FK constraints | Allows cross-shard flexibility; integrity enforced in service layer |
| UUID PKs | Avoids enumeration attacks, safe across tenants |
| AES-256-GCM for credentials | Must be decryptable for HMAC signing (bcrypt is one-way) |
| Append-only audit_logs | Immutable audit trail; never updated or deleted |
| Unix integer timestamps | Consistent across timezones, easy to compare |
| Integer status codes | Avoids string comparisons in hot paths |
| key_version column | Enables key rotation without re-encrypting all credentials at once |

## Security Architecture

### Tenant Isolation
- `BaseRepository` enforces `workspace_id` filter on every query
- JWT carries `workspace_id`; injected via FastAPI DI (`ActorContext`)
- All mutations are audited with caller identity

### JWT Auth Flow
```
Login → access_token (15min, memory-only) + refresh_token (30d, HttpOnly cookie)
       ↓
Refresh → SELECT FOR UPDATE on refresh_token row (prevents race condition)
       ↓
Logout → delete refresh_token row
```

### SSE Ticket Flow (prevents JWT in URL)
```
Client requests SSE ticket → POST /api/v1/logs/sse-ticket
Redis stores ticket (TTL 30s) ← short-lived, single-use
Client opens SSE stream with ?ticket=<token>
Backend validates ticket from Redis, streams logs
```

### Webhook HMAC Verification
```
Inbound webhook → extract X-Hub-Signature-256 header
                → decrypt stored webhook secret (AES-256-GCM)
                → compute HMAC-SHA256 of raw body
                → compare (constant-time)
                → reject if mismatch
```

## Data Flow: Integration Execution

```
POST /api/v1/integrations/{id}/execute
  │
  ├─ Load integration (workspace_id filter)
  ├─ Check integration status (must be active)
  ├─ Load credential (if attached)
  ├─ Check credential status (must not be revoked)
  ├─ SSRF guard: validate base_url against blocklist
  ├─ Auth adapter: inject auth headers (Basic/Bearer/API Key/OAuth2)
  ├─ HTTP request via shared AsyncClient
  ├─ Transform response (field mapping)
  ├─ Write execution_log (append-only)
  └─ Return ExecutionResult
```

## Deployment Topology

```
Production:
  nginx:443 (TLS termination)
    → frontend container (nginx:alpine, pre-built static)
    → backend container (python:3.12-slim, no --reload)
  postgres:5432 (named volume, no external port)
  redis:6379 (requirepass, no external port)

Development:
  frontend:5173 (Vite dev server, hot reload)
  backend:8000 (uvicorn --reload, source volume mounted)
  postgres:5432 (exposed for local tooling)
  redis:6379 (exposed for local tooling)
```
