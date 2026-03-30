# Code Standards

## File Naming

| Context | Convention | Example |
|---------|-----------|---------|
| Python modules | snake_case | `auth_service.py`, `base_repository.py` |
| TypeScript files | kebab-case | `auth-service.ts`, `workspace-store.ts` |
| React components | PascalCase | `CredentialCard.tsx`, `LogViewer.tsx` |
| Config files | kebab-case | `docker-compose.yml`, `nginx.conf` |

Max file size: **200 lines**. Split at logical boundaries (service/repo/schema separation).

## Backend Architecture (5 Layers)

```
Router → Service → Repository → Schema → Model
```

| Layer | Responsibility | Rules |
|-------|---------------|-------|
| Router | HTTP handler, auth DI, rate limit | No business logic; delegate to service |
| Service | Orchestration, validation, events | Single responsibility per method |
| Repository | DB queries only | Always filter `workspace_id` FIRST |
| Schema | Pydantic v2 request/response | Never expose raw encrypted fields |
| Model | SQLAlchemy ORM | No FK constraints; UUID PKs |

### BaseRepository Pattern

Every repository extends `BaseRepository` which enforces workspace isolation:

```python
# CORRECT — workspace_id always first
async def get_by_id(self, workspace_id: UUID, record_id: UUID) -> Model | None:
    ...

# WRONG — never query without workspace_id
async def get_by_id(self, record_id: UUID) -> Model | None:  # missing isolation
    ...
```

### Security Sequence (all mutation endpoints)

```
Load → Exists? → Isolation → Relations → Permission → Operate → Save → Events → Respond
```

1. Load entity by ID
2. Raise 404 if not found
3. Assert `entity.workspace_id == actor.workspace_id`
4. Load related entities (credentials, integrations)
5. Check permission (role-based if applicable)
6. Perform the operation
7. Persist (repository save)
8. Write audit log
9. Return response schema

## Frontend Architecture

```
Page → TanStack Query hooks → Services layer → API client
     → Zustand stores (client-only state)
```

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Routing | TanStack Router v1 | File-based routes, type-safe params |
| Server state | TanStack Query v5 | Fetch, cache, invalidate server data |
| Client state | Zustand | UI state, selected workspace, modals |
| Validation | Zod | Schema validation on forms and API responses |
| Services | Plain TS modules | Wrap `fetch` calls, return typed data |

### TanStack Query Key Hierarchy

```typescript
// Consistent key structure: [entity, workspaceId, ...filters]
['integrations', workspaceId]
['integrations', workspaceId, integrationId]
['credentials', workspaceId]
['logs', workspaceId, { integrationId, page }]
```

### Zustand Store Rules

- One store per domain (auth, workspace, UI)
- Stores hold client-only state; server data lives in Query cache
- Never store raw credentials or tokens in Zustand

## Database Rules (NON-NEGOTIABLE)

1. No FK constraints — integrity enforced in service layer
2. UUID primary keys on all tables
3. Unix integer timestamps (`since`, `last_update`) — no `DateTime` columns
4. Integer status codes — no string enums in DB
5. `workspace_id` column on every tenant-scoped table
6. Audit logs are append-only — never UPDATE or DELETE

## Security Rules (NON-NEGOTIABLE)

1. **Never log credential values** — mask before any log call
2. **Never return raw secrets** in API responses — write-only fields
3. **Always encrypt** credentials with AES-256-GCM + `key_version`
4. **Access tokens**: memory-only in frontend — no `localStorage`
5. **Refresh tokens**: HttpOnly cookie only
6. **SSE streams**: use short-lived Redis ticket — never JWT in URL
7. **Webhook secrets**: AES-256-GCM encrypted (must be decryptable for HMAC)
8. **SSRF guard**: validate `base_url` against private IP blocklist before every HTTP call

## Key Invariants (10 NON-NEGOTIABLE Rules)

1. Every DB query filters by `workspace_id` FIRST — enforced by BaseRepository
2. Credentials encrypted AES-256-GCM + key_version; raw values NEVER in logs/responses
3. Audit every mutation (append-only audit_logs) via ActorContext from JWT DI
4. Rate limit both inbound (webhooks) and outbound (integrations)
5. No FK constraints in DB; service layer enforces integrity
6. Unix integer timestamps (`since`, `last_update`)
7. Integer status codes across all entities
8. Access token: memory-only (no localStorage). Refresh token: HttpOnly cookie
9. SSE streams use short-lived ticket; access tokens NEVER in URLs
10. Webhook secrets: AES-256-GCM encrypted (NOT bcrypt — must be decryptable for HMAC)

## Error Handling

```python
# Backend: use HTTPException with meaningful detail
raise HTTPException(status_code=404, detail="Integration not found")
raise HTTPException(status_code=403, detail="Workspace access denied")

# Never leak internal errors to the client
except Exception as e:
    logger.error("Unexpected error: %s", e)
    raise HTTPException(status_code=500, detail="Internal server error")
```

```typescript
// Frontend: services throw typed errors; UI catches and displays
try {
  const data = await integrationService.execute(id, payload);
} catch (err) {
  toast.error(err instanceof ApiError ? err.message : "Unexpected error");
}
```
