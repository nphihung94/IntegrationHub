# IntegrationHub

A multi-tenant SaaS integration platform with encrypted credential vault, webhook routing, execution pipeline, external app registration, and real-time log streaming.

---

## Architecture

```
Browser → Nginx (prod) → Frontend  (React 18 / TypeScript / Vite)
                       → Backend   (FastAPI / Python 3.12)
                           → PostgreSQL 16   (primary data store)
                           → Redis 7         (rate limiting, cache)
```

### Core subsystems

| Subsystem | Description |
|---|---|
| **Integration Engine** | Define HTTP integrations, execute with auth adapters, transform responses |
| **Credential Vault** | AES-256-GCM encrypted secrets, key versioning, workspace isolation |
| **Webhook Routing** | Inbound webhooks mapped to integrations via URL slugs |
| **External Registrations** | External apps register tokens to call integrations without user auth |
| **Log Tracing** | Append-only execution logs, audit trail, SSE real-time streaming |

---

## Key Flows

### 1 — User login (workspace-scoped JWT)

```
1. POST /api/v1/auth/login  { email, password }
   → returns initial JWT (no workspace_id)
2. GET  /api/v1/workspaces              (with initial JWT)
   → returns list of workspaces the user belongs to
3. POST /api/v1/auth/login  { email, password, workspace_id }
   → returns workspace-scoped JWT (embeds workspace_id)
4. All subsequent API calls use workspace-scoped JWT
   → backend scopes every query to workspace_id from token
```

### 2 — Executing an integration (internal)

```
Frontend → POST /api/v1/integrations/{id}/execute
         → IntegrationService:
             1. Load integration + credential from DB
             2. Decrypt credential (AES-256-GCM)
             3. Apply auth adapter (API key / Bearer / OAuth2 / Basic)
             4. Execute HTTP request via RequestExecutor
             5. Write ExecutionLog (status, headers, body, duration)
             6. Return ExecutionResultResponse
```

### 3 — External app executing an integration (registration token)

```
External App → POST /api/v1/public/integrations/{id}/execute
               Header: X-Registration-Token: <token>
             → Backend:
                 1. sha256(token) → lookup IntegrationRegistration
                 2. Verify status=ACTIVE, update last_used
                 3. Execute with triggered_by="external", registration_id logged
                 4. Return same ExecutionResultResponse
```

### 4 — Inbound webhooks

```
External Service → POST /webhooks/{url_path}
                 → WebhookInboundRouter:
                     1. Lookup WebhookEndpoint by url_path
                     2. Forward to linked integration (if any)
                     3. Log execution with triggered_by="webhook"
```

### 5 — Audit trail

```
Every create/update/delete on workspace-owned entities writes to audit_logs:
  actor_id, resource_type, resource_id, diff (JSON before/after)
Readable via GET /api/v1/audit-logs (cursor-based pagination).
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| API | FastAPI 0.115 + Python 3.12 |
| ORM | SQLAlchemy 2.0 async + asyncpg |
| Migrations | Alembic |
| Database | PostgreSQL 16 |
| Cache / Rate limit | Redis 7 |
| Frontend | React 18 + TypeScript |
| Routing | TanStack Router v1 (file-based) |
| Server state | TanStack Query v5 |
| Client state | Zustand |
| Bundler | Vite |
| Reverse proxy | Nginx (production) |

---

## Run Locally

### Prerequisites

- Docker + Docker Compose **or** Python 3.12 + Node 20 + PostgreSQL 16 + Redis 7

### Option A — Docker Compose (recommended)

```bash
# 1. Clone
git clone https://github.com/nphihung94/IntegrationHub.git
cd IntegrationHub

# 2. Create backend env file (edit values — see Environment Variables section)
cp backend/.env.example .env

# 3. Start all services
docker compose up --build

# 4. Run DB migrations (first run only)
docker compose exec backend alembic upgrade head

# 5. (Optional) Seed demo data
docker compose exec backend python scripts/seed_demo_data.py
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Swagger UI | http://localhost:8000/docs |
| In-app API docs | http://localhost:5173/api-docs |

Demo login: `demo@integrationhub.dev` / `demo1234`

### Option B — Bare metal

**Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate           # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Set required env vars (or create a .env file)
export DATABASE_URL="postgresql+asyncpg://postgres:dev@localhost:5432/integration_hub"
export REDIS_URL="redis://localhost:6379"
export SECRET_KEY="change-me-in-prod"
export MASTER_ENCRYPTION_KEY="<64 hex chars>"
export ENCRYPTION_KEY_VERSIONS='{"1":"<64 hex chars>"}'

alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

**Frontend**

```bash
cd frontend
npm install
VITE_API_URL=http://localhost:8000 npm run dev
```

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✓ | asyncpg PostgreSQL URL |
| `REDIS_URL` | ✓ | Redis connection URL |
| `SECRET_KEY` | ✓ | JWT signing secret (32+ chars) |
| `MASTER_ENCRYPTION_KEY` | ✓ | 64 hex chars (32 bytes) for AES-256-GCM |
| `ENCRYPTION_KEY_VERSIONS` | ✓ | JSON map: `{"1":"<64 hex chars>"}` |
| `JWT_ALGORITHM` | | Default: `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | | Default: `60` |

Generate keys:

```bash
# Generate SECRET_KEY
python -c "import secrets; print(secrets.token_hex(32))"

# Generate MASTER_ENCRYPTION_KEY (reuse for ENCRYPTION_KEY_VERSIONS key "1")
python -c "import secrets; k=secrets.token_hex(32); print(k)"
```

---

## Deploy

### Build production images

```bash
docker build -t integrationhub/backend:latest ./backend
docker build -t integrationhub/frontend:latest ./frontend
```

### Production Compose (self-hosted VPS)

```bash
# 1. Fill production secrets
cp .env.example .env.prod    # set strong passwords, real encryption keys

# 2. (Optional) Place TLS certificates
mkdir ssl && cp your-cert.pem ssl/cert.pem && cp your-key.pem ssl/key.pem

# 3. Start production stack
docker compose -f docker-compose.prod.yml up -d

# 4. Run migrations
docker compose -f docker-compose.prod.yml exec backend alembic upgrade head
```

Production stack exposes only port 80 and 443 via Nginx. PostgreSQL and Redis are on an internal Docker network only.

**Ubuntu 22.04 quick-start:**

```bash
curl -fsSL https://get.docker.com | sh
git clone https://github.com/nphihung94/IntegrationHub.git
cd IntegrationHub
cp .env.example .env.prod          # edit with real values
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec backend alembic upgrade head
```

### Cloud (GCP Cloud Run / AWS ECS / Railway)

1. Push images to a registry (GCR, ECR, or Docker Hub).
2. Set all env vars as secrets in your cloud provider.
3. Run `alembic upgrade head` as a one-off migration task before deploying the backend service.
4. Route traffic through a load balancer or platform ingress.

---

## API Reference

- **Swagger UI:** `http://localhost:8000/docs`
- **In-app docs:** `/api-docs` — auth guide, endpoint reference, code examples (curl / JS / Python)

### Authentication

All private endpoints:
```http
Authorization: Bearer <workspace-scoped-jwt>
```

External app execute endpoint:
```http
X-Registration-Token: <registration-token>
```

### Key endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/api/v1/auth/login` | Login → JWT |
| GET | `/api/v1/workspaces` | List user's workspaces |
| GET | `/api/v1/integrations` | List integrations |
| POST | `/api/v1/integrations/{id}/execute` | Execute integration |
| POST | `/api/v1/integrations/{id}/registrations` | Create registration token |
| GET | `/api/v1/registrations` | List all workspace registrations |
| GET | `/api/v1/registrations/{id}/logs` | Execution logs per registration |
| POST | `/api/v1/public/integrations/{id}/execute` | External execute (token auth, no JWT) |
| GET | `/api/v1/logs` | Execution log stream |
| GET | `/api/v1/audit-logs` | Audit trail |
| GET | `/api/v1/webhooks` | Webhook endpoint list |

---

## Project Structure

```
IntegrationHub/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # Route handlers
│   │   ├── core/            # Config, deps, security, DB
│   │   ├── models/          # SQLAlchemy models
│   │   ├── repositories/    # DB access layer
│   │   ├── schemas/         # Pydantic request/response schemas
│   │   └── services/        # Business logic
│   ├── alembic/             # DB migrations
│   ├── scripts/             # seed_demo_data.py, etc.
│   └── tests/
├── frontend/
│   └── src/
│       ├── components/      # Shared UI components
│       ├── routes/          # File-based TanStack Router pages
│       ├── services/        # API client wrappers
│       └── types/           # TypeScript interfaces
├── docker-compose.yml       # Development
├── docker-compose.prod.yml  # Production
└── nginx.conf               # Reverse proxy config
```

---

## License

MIT
