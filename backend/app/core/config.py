from pydantic_settings import BaseSettings
from pydantic import field_validator
import json


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://postgres:dev@localhost:5432/integration_hub"
    REDIS_URL: str = "redis://localhost:6379"
    SECRET_KEY: str = "change-me"
    MASTER_ENCRYPTION_KEY: str  # 64 hex chars = 32 bytes
    ENCRYPTION_KEY_VERSIONS: str = "{}"  # JSON string: {"1": "hex_key"}
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    CORS_ORIGINS: str = "http://localhost:5173"
    ENVIRONMENT: str = "development"

    @field_validator("MASTER_ENCRYPTION_KEY")
    @classmethod
    def validate_encryption_key(cls, v: str) -> str:
        if len(v) != 64:
            raise ValueError("MASTER_ENCRYPTION_KEY must be 64 hex characters (32 bytes)")
        return v

    def get_cors_origins(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",")]

    def get_encryption_key_versions(self) -> dict[int, bytes]:
        raw = json.loads(self.ENCRYPTION_KEY_VERSIONS)
        return {int(k): bytes.fromhex(v) for k, v in raw.items()}

    def get_master_key_bytes(self) -> bytes:
        return bytes.fromhex(self.MASTER_ENCRYPTION_KEY)

    class Config:
        env_file = ".env"


settings = Settings()
