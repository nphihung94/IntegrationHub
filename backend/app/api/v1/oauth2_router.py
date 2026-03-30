"""OAuth2 router — token exchange proxy for frontend OAuth2 flows."""
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
import httpx

router = APIRouter(prefix="/oauth2", tags=["oauth2"])

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"


class ExchangeRequest(BaseModel):
    code: str
    client_id: str
    client_secret: str
    redirect_uri: str


class ExchangeResponse(BaseModel):
    access_token: str
    refresh_token: str | None = None
    expires_in: int
    token_type: str


@router.post("/exchange", response_model=ExchangeResponse, status_code=status.HTTP_200_OK)
async def exchange_code(body: ExchangeRequest) -> ExchangeResponse:
    """Exchange an authorization code for tokens via Google OAuth2."""
    payload = {
        "code": body.code,
        "client_id": body.client_id,
        "client_secret": body.client_secret,
        "redirect_uri": body.redirect_uri,
        "grant_type": "authorization_code",
    }
    async with httpx.AsyncClient() as client:
        resp = await client.post(GOOGLE_TOKEN_URL, data=payload)

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=resp.json().get("error_description", "Token exchange failed"),
        )

    data = resp.json()
    return ExchangeResponse(
        access_token=data["access_token"],
        refresh_token=data.get("refresh_token"),
        expires_in=data.get("expires_in", 3600),
        token_type=data.get("token_type", "Bearer"),
    )
