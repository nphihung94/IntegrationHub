# Deployment Guide

## Prerequisites

- Docker 24+ and Docker Compose v2
- 2 GB RAM minimum (4 GB recommended for production)
- For production: a domain name and TLS certificates

## Local Development Setup

```bash
# 1. Clone the repository
git clone <repo-url> && cd IntegrationHub

# 2. Copy and configure environment
cp .env.example .env
# Edit .env — at minimum set MASTER_ENCRYPTION_KEY and SECRET_KEY

# 3. Start all services (builds images on first run)
docker compose up --build

# 4. Run database migrations (first run only)
docker compose exec backend alembic upgrade head

# 5. Open the app
# Frontend: http://localhost:5173
# API docs:  http://localhost:8000/docs
```

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL async DSN: `postgresql+asyncpg://user:pass@host:5432/db` |
| `REDIS_URL` | Yes | Redis DSN: `redis://:password@host:6379` |
| `SECRET_KEY` | Yes | JWT signing key — strong random string (32+ chars) |
| `MASTER_ENCRYPTION_KEY` | Yes | AES-256 key — exactly 64 hex chars (32 bytes) |
| `ENCRYPTION_KEY_VERSIONS` | No | JSON map of old key versions: `{"1":"<hex>"}` |
| `JWT_ALGORITHM` | No | Default: `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Default: `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | Default: `30` |
| `CORS_ORIGINS` | No | Comma-separated origins. Default: `http://localhost:5173` |
| `ENVIRONMENT` | No | `development` or `production`. Controls SQL echo. |

Generate secure keys:
```bash
# SECRET_KEY
python3 -c "import secrets; print(secrets.token_hex(32))"

# MASTER_ENCRYPTION_KEY (must be exactly 64 hex chars)
python3 -c "import secrets; print(secrets.token_hex(32))"
```

## Database Migrations

```bash
# Apply all pending migrations
docker compose exec backend alembic upgrade head

# Create a new migration after model changes
docker compose exec backend alembic revision --autogenerate -m "add_column_x"

# Rollback one migration
docker compose exec backend alembic downgrade -1

# Check current migration state
docker compose exec backend alembic current
```

## Production Deployment

### 1. Build and push images

```bash
docker build -t integrationhub/backend:latest ./backend
docker build -t integrationhub/frontend:latest ./frontend
docker push integrationhub/backend:latest
docker push integrationhub/frontend:latest
```

### 2. Prepare production environment file

Create `.env.prod` on the server (never commit this file):
```
DATABASE_URL=postgresql+asyncpg://postgres:<strong-pass>@postgres:5432/integration_hub
REDIS_URL=redis://:<redis-pass>@redis:6379
SECRET_KEY=<strong-random>
MASTER_ENCRYPTION_KEY=<64-hex-chars>
CORS_ORIGINS=https://yourdomain.com
ENVIRONMENT=production
POSTGRES_USER=postgres
POSTGRES_PASSWORD=<strong-pass>
REDIS_PASSWORD=<redis-pass>
```

### 3. Place TLS certificates

```
ssl/
  cert.pem
  key.pem
```

Update `nginx.conf` to enable HTTPS and redirect HTTP→HTTPS.

### 4. Start production stack

```bash
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml exec backend alembic upgrade head
```

### 5. Verify health

```bash
curl https://yourdomain.com/api/v1/health
# Expected: {"status":"ok","db":"ok","redis":"ok",...}
```

## Health Check Verification

The health endpoint checks both DB and Redis:

```bash
# Development
curl http://localhost:8000/api/v1/health

# Expected response
{
  "status": "ok",
  "db": "ok",
  "redis": "ok",
  "timestamp": 1711234567,
  "version": "1.0.0"
}
```

Status values: `ok` (all healthy) or `degraded` (one or more services down).

## Security Checklist

- [ ] `SECRET_KEY` and `MASTER_ENCRYPTION_KEY` are strong random values
- [ ] `.env.prod` is in `.gitignore` and never committed
- [ ] `CORS_ORIGINS` is restricted to production domain only
- [ ] PostgreSQL and Redis ports are NOT exposed externally
- [ ] HTTPS is enabled with valid TLS certificate
- [ ] Redis has `requirepass` set
- [ ] `ENVIRONMENT=production` (disables SQL query logging)

## Troubleshooting

**Backend fails to start — "MASTER_ENCRYPTION_KEY must be 64 hex characters"**
Generate a valid key: `python3 -c "import secrets; print(secrets.token_hex(32))"`

**Migrations fail — "relation does not exist"**
Ensure postgres is healthy before running: `docker compose ps postgres`

**Redis connection refused**
Check `REDIS_URL` includes the password if `requirepass` is set:
`redis://:<password>@redis:6379`

**CORS errors in browser**
Add the frontend origin to `CORS_ORIGINS` in `.env`.

**SSE stream disconnects immediately**
Ensure the SSE ticket was obtained first via `POST /api/v1/logs/sse-ticket`.
