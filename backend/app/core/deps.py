"""FastAPI dependency injection — real JWT-based auth."""
from typing import Annotated
from uuid import UUID
from fastapi import Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.db import get_db
from app.core.security import decode_access_token, ActorContext
import jwt

DbSession = Annotated[AsyncSession, Depends(get_db)]


def _extract_token(request: Request) -> str:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
        )
    return auth[7:]


async def get_current_actor(request: Request) -> ActorContext:
    """Extract and validate JWT, return ActorContext."""
    token = _extract_token(request)
    try:
        payload = decode_access_token(token)
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    return ActorContext(id=UUID(payload["sub"]), type="user")


async def get_workspace_id(request: Request) -> UUID:
    """Extract workspace_id from JWT payload."""
    token = _extract_token(request)
    try:
        payload = decode_access_token(token)
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    return UUID(payload["workspace_id"])


async def get_current_role(request: Request) -> int:
    """Extract role from JWT payload."""
    token = _extract_token(request)
    try:
        payload = decode_access_token(token)
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    return int(payload["role"])


# Annotated shortcuts
CurrentActor = Annotated[ActorContext, Depends(get_current_actor)]
WorkspaceId = Annotated[UUID, Depends(get_workspace_id)]
CurrentRole = Annotated[int, Depends(get_current_role)]
