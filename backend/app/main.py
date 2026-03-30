from contextlib import asynccontextmanager
from fastapi import FastAPI, APIRouter
from fastapi.middleware.cors import CORSMiddleware
import redis.asyncio as aioredis
from fastapi_limiter import FastAPILimiter
from app.core.config import settings
from app.core.db import engine
from app.api.v1.auth_router import router as auth_router
from app.api.v1.workspace_router import router as workspace_router
from app.api.v1.credential_router import router as credential_router
from app.api.v1.integration_router import router as integration_router
from app.api.v1.webhook_router import router as webhook_router
from app.api.v1.webhook_inbound_router import inbound_router
from app.api.v1.log_router import router as log_router
from app.api.v1.health_router import router as health_router
from app.api.v1.oauth2_router import router as oauth2_router
from app.api.v1.registration_router import router as registration_router
from app.api.v1.public_router import router as public_router
from app.services.request_executor import close_http_client


@asynccontextmanager
async def lifespan(app: FastAPI):
    # startup
    redis_conn = aioredis.from_url(settings.REDIS_URL, encoding="utf-8", decode_responses=True)
    await FastAPILimiter.init(redis_conn)
    yield
    # shutdown
    await close_http_client()
    await engine.dispose()


app = FastAPI(
    title="Integration Hub API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API v1 router
api_v1_router = APIRouter(prefix="/api/v1")


api_v1_router.include_router(health_router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(workspace_router)
api_v1_router.include_router(credential_router)
api_v1_router.include_router(integration_router)
api_v1_router.include_router(webhook_router)
api_v1_router.include_router(log_router)
api_v1_router.include_router(oauth2_router)
api_v1_router.include_router(registration_router)
api_v1_router.include_router(public_router)

app.include_router(api_v1_router)
app.include_router(inbound_router)


@app.get("/health")
async def root_health():
    return {"status": "ok"}
