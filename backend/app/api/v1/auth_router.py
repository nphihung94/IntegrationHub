"""Auth router — register, login, refresh, logout, verify-email, me."""
from uuid import UUID
from fastapi import APIRouter, Cookie, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import DbSession, CurrentActor, WorkspaceId
from app.schemas.auth_schemas import (
    RegisterRequest,
    LoginRequest,
    TokenResponse,
    UserResponse,
    VerifyEmailRequest,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])

_COOKIE_NAME = "refresh_token"
_COOKIE_MAX_AGE = 30 * 24 * 3600  # 30 days in seconds
_COOKIE_PATH = "/api/v1/auth/refresh"


def _set_refresh_cookie(response: Response, refresh_plain: str) -> None:
    response.set_cookie(
        key=_COOKIE_NAME,
        value=refresh_plain,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=_COOKIE_MAX_AGE,
        path=_COOKIE_PATH,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(key=_COOKIE_NAME, path=_COOKIE_PATH)


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, db: DbSession) -> UserResponse:
    svc = AuthService(db)
    return await svc.register(
        email=body.email,
        password=body.password,
        full_name=body.full_name,
    )


@router.post("/login", response_model=TokenResponse, status_code=status.HTTP_200_OK)
async def login(body: LoginRequest, response: Response, db: DbSession) -> TokenResponse:
    svc = AuthService(db)
    token_response, refresh_plain = await svc.login(
        email=body.email,
        password=body.password,
        workspace_id=body.workspace_id,
    )
    _set_refresh_cookie(response, refresh_plain)
    return token_response


@router.post("/refresh", response_model=TokenResponse, status_code=status.HTTP_200_OK)
async def refresh(
    response: Response,
    db: DbSession,
    refresh_token: str = Cookie(alias=_COOKIE_NAME),
) -> TokenResponse:
    svc = AuthService(db)
    token_response, new_plain = await svc.refresh(token_plain=refresh_token)
    _set_refresh_cookie(response, new_plain)
    return token_response


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    response: Response,
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
) -> None:
    svc = AuthService(db)
    # Convert sentinel zero-UUID back to None for revocation query
    ws_id: UUID | None = workspace_id if str(workspace_id) != "00000000-0000-0000-0000-000000000000" else None
    await svc.logout(user_id=actor.id, workspace_id=ws_id)
    _clear_refresh_cookie(response)


@router.post("/verify-email", status_code=status.HTTP_200_OK)
async def verify_email(body: VerifyEmailRequest, actor: CurrentActor, db: DbSession) -> dict:
    """Stub: auto-verifies the currently authenticated user."""
    svc = AuthService(db)
    await svc.verify_email(user_id=actor.id)
    return {"detail": "Email verified"}


@router.get("/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
async def get_me(actor: CurrentActor, db: DbSession) -> UserResponse:
    svc = AuthService(db)
    return await svc.get_me(user_id=actor.id)
