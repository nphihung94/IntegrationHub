"""Health check endpoint — verifies DB and Redis connectivity."""
import time
from fastapi import APIRouter
from sqlalchemy import text
import redis.asyncio as aioredis

from app.core.db import AsyncSessionLocal
from app.core.config import settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check():
    """Return service health: DB ping via SELECT 1, Redis ping via PING."""
    db_status = "ok"
    redis_status = "ok"

    # Check database
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    # Check Redis
    try:
        r = aioredis.from_url(settings.REDIS_URL, encoding="utf-8", decode_responses=True)
        await r.ping()
        await r.aclose()
    except Exception:
        redis_status = "error"

    overall = "ok" if db_status == "ok" and redis_status == "ok" else "degraded"

    return {
        "status": overall,
        "db": db_status,
        "redis": redis_status,
        "timestamp": int(time.time()),
        "version": "1.0.0",
    }
