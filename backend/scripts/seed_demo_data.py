"""
Demo data seed script — creates sample integrations and credentials for UI development.

Usage (inside container):
    docker compose exec backend python scripts/seed_demo_data.py

Or directly if running backend locally:
    cd backend && python scripts/seed_demo_data.py
"""
import asyncio
import sys
import time
from uuid import uuid4
from pathlib import Path

# Allow imports from app package
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.models.integration import Integration
from app.models.workspace import Workspace
from app.models.workspace_member import WorkspaceMember
from app.models.user import User


DEMO_INTEGRATIONS = [
    {
        "name": "Notion Workspace",
        "description": "Production Notion integration for docs and databases",
        "type": "oauth2_app",
        "auth_method": "oauth2",
        "config": {"base_url": "https://api.notion.com/v1", "timeout_ms": 10000, "retry_count": 3},
        "status": 1,   # ACTIVE
        "data": {"error_count": 0, "last_executed_at": int(time.time()) - 300},
    },
    {
        "name": "Slack Alerts",
        "description": "Send alerts and notifications to #alerts channel",
        "type": "oauth2_app",
        "auth_method": "oauth2",
        "config": {"base_url": "https://slack.com/api", "timeout_ms": 5000, "retry_count": 2},
        "status": 1,   # ACTIVE
        "data": {"error_count": 0, "last_executed_at": int(time.time()) - 60},
    },
    {
        "name": "Google Sheets Reporter",
        "description": "Pushes weekly metrics to the reporting spreadsheet",
        "type": "oauth2_app",
        "auth_method": "oauth2",
        "config": {"base_url": "https://sheets.googleapis.com/v4", "timeout_ms": 10000, "retry_count": 3},
        "status": 1,   # ACTIVE
        "data": {"error_count": 0, "last_executed_at": int(time.time()) - 3600},
    },
    {
        "name": "Zapier Order Hook",
        "description": "Fires a Zap on every new order event",
        "type": "rest_api",
        "auth_method": "api_key",
        "config": {"base_url": "https://hooks.zapier.com", "timeout_ms": 8000, "retry_count": 1},
        "status": -1,  # PAUSED
        "data": {"error_count": 0, "last_executed_at": int(time.time()) - 86400},
    },
    {
        "name": "Internal Analytics API",
        "description": "Posts events to internal analytics pipeline",
        "type": "rest_api",
        "auth_method": "api_key",
        "config": {"base_url": "https://analytics.internal/api/v2", "timeout_ms": 3000, "retry_count": 3},
        "status": -2,  # ERROR — simulates a failed integration
        "data": {"error_count": 5, "last_executed_at": int(time.time()) - 1800},
    },
]


async def seed():
    engine = create_async_engine(settings.DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as db:
        # Get first workspace
        result = await db.execute(select(Workspace).limit(1))
        workspace = result.scalar_one_or_none()

        if not workspace:
            print("[INFO] No workspace found — creating demo user + workspace...")
            now = int(time.time())
            demo_user_id = uuid4()
            demo_user = User(
                id=demo_user_id,
                email="demo@integrationhub.dev",
                password_hash=hash_password("demo1234"),
                full_name="Demo User",
                is_verified=True,
                status=1,
                since=now,
                last_update=now,
            )
            db.add(demo_user)
            await db.flush()

            workspace = Workspace(
                id=uuid4(),
                name="Demo Workspace",
                slug="demo-workspace",
                owner_id=demo_user_id,
                plan="free",
                status=1,
                settings={},
                since=now,
                last_update=now,
            )
            db.add(workspace)
            await db.flush()
            # Add owner as workspace member (role 10 = Owner)
            member = WorkspaceMember(
                id=uuid4(), workspace_id=workspace.id,
                user_id=demo_user_id, user_export={"email": "demo@integrationhub.dev", "full_name": "Demo User", "type": "user"},
                role=10, since=now,
            )
            db.add(member)
            await db.flush()
            print(f"[OK] Created demo user: demo@integrationhub.dev / demo1234")
            print(f"[OK] Created workspace: Demo Workspace")

        workspace_id = workspace.id
        print(f"[OK] Using workspace: {workspace.name} ({workspace_id})")

        # Check existing integrations
        existing = await db.execute(
            select(Integration).where(Integration.workspace_id == workspace_id)
        )
        if existing.scalars().all():
            print("[INFO]  Integrations already exist — skipping seed to avoid duplicates.")
            print("   To re-seed, delete existing integrations first.")
            return

        # Create integrations (no credential — demo data doesn't need real encrypted secrets)
        now = int(time.time())
        for spec in DEMO_INTEGRATIONS:
            integration = Integration(
                id=uuid4(),
                workspace_id=workspace_id,
                credential_id=None,
                credential_export={},
                name=spec["name"],
                description=spec.get("description"),
                type=spec["type"],
                auth_method=spec["auth_method"],
                config=spec["config"],
                transform_script=None,
                data=spec["data"],
                status=spec["status"],
                created_by=None,
                since=now - (len(DEMO_INTEGRATIONS) * 86400),
                last_update=now,
            )
            db.add(integration)
            print(f"  + {spec['name']} (status={spec['status']})")

        await db.commit()
        print(f"\n[OK]  Seeded {len(DEMO_INTEGRATIONS)} demo integrations into workspace '{workspace.name}'")
        print("   Refresh the app to see them in the Integrations list.")


if __name__ == "__main__":
    asyncio.run(seed())
