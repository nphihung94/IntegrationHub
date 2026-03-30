# Development Roadmap

## v1.0.0 — Integration Hub (Complete)

All 9 phases shipped as of 2026-03-25.

| # | Phase | Status | Effort |
|---|-------|--------|--------|
| 1 | Project Setup — FastAPI scaffold, Docker Compose, Alembic, base repo | Complete | 3d |
| 2 | Auth & Workspace — JWT, HttpOnly refresh, workspace members, RBAC | Complete | 5d |
| 3 | Credential Management — AES-256-GCM vault, key versioning, OAuth2 lock | Complete | 4d |
| 4 | Integration Engine — HTTP executor, SSRF guard, auth adapters, transform | Complete | 5d |
| 5 | Webhook Service — inbound routing, HMAC verification, BackgroundTask | Complete | 3d |
| 6 | Log Tracing & Audit — execution logs, audit trail, SSE streaming, tickets | Complete | 3d |
| 7 | Frontend Dashboard — React/TS, TanStack Router/Query, Zustand, all 6 pages | Complete | 5d |
| 8 | Testing — unit tests, integration tests, tenant isolation tests | Complete | 4d |
| 9 | Docs & Deployment — Dockerfiles, nginx, prod compose, README, docs | Complete | 2d |

### v1.0.0 Security Hardening Applied

All 14 accepted Red Team findings addressed:

- JWT-in-URL eliminated via SSE ticket system (RT#1)
- Tenant isolation enforced in BaseRepository (RT#2)
- Key versioning column on all encrypted fields (RT#3)
- Webhook processing moved to BackgroundTask (RT#4)
- Refresh token race condition fixed with SELECT FOR UPDATE (RT#5)
- SSRF guard on all outbound HTTP calls (RT#7)
- Audit actor from JWT DI, not caller-supplied (RT#8)
- Tokens moved to memory/HttpOnly cookie (RT#9)
- Revoked credential check in execute path (RT#15)

---

## v2.0 Roadmap — Post-Launch

### High Priority

| Item | Description | Source |
|------|-------------|--------|
| jq TransformEngine | Full jq expression support for response field mapping | Deferred RT#12 |
| Redis pub/sub for SSE | Replace polling with pub/sub fan-out for multi-instance SSE | Deferred Phase 6 |
| OAuth2 social login | Google/GitHub OAuth2 provider for registration/login | Deferred RT#6 |
| Playwright E2E tests | Full browser automation test suite for critical flows | Deferred Phase 8 |

### Medium Priority

| Item | Description | Source |
|------|-------------|--------|
| Circuit breaker | In-process circuit breaker per integration (half-open state) | Deferred RT#14 |
| Scheduled executions | Cron-based integration triggers (ARQ or Celery Beat) | Phase 9 next steps |
| API key authentication | Static API keys as alternative to JWT for server-to-server | Phase 9 next steps |
| Async job queue | ARQ/Celery for long-running executions and retries | Phase 9 next steps |

### Low Priority

| Item | Description |
|------|-------------|
| Prometheus metrics | `/metrics` endpoint for Grafana dashboard |
| Plugin marketplace | Community-contributed integration templates |
| Webhook retry queue | Automatic retry with exponential backoff for failed deliveries |
| Multi-region deployment | Active-active PostgreSQL read replicas |
