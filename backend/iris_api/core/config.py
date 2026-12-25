import json
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Any

from pydantic import AnyHttpUrl, Field, PostgresDsn, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=REPOSITORY_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    database_url: PostgresDsn
    database_url_unpooled: PostgresDsn | None = None
    # 'require' for Neon/Render; 'disable' or 'prefer' for a local PostgreSQL without TLS.
    database_sslmode: str = "require"
    # Accepts a JSON array or a comma-separated list. These origins are also the CSRF allowlist.
    api_cors_origins: Annotated[list[AnyHttpUrl], NoDecode] = Field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
    )
    log_level: str = "INFO"
    adaption_api_key: str | None = None
    adaption_model_id: str | None = None
    adaption_assistance_enabled: bool = False
    adaption_cost_approved: bool = False
    adaption_insights_retrieval_verified: bool = False
    demo_username: str = "user1"
    demo_passcode: SecretStr | None = None
    cookie_secure: bool = True
    auth_session_ttl_hours: int = Field(default=12, ge=1, le=168)
    guest_session_ttl_hours: int = Field(default=24, ge=1, le=720)

    @field_validator("api_cors_origins", mode="before")
    @classmethod
    def parse_origins(cls, value: Any) -> Any:
        if isinstance(value, str):
            text = value.strip()
            if text.startswith("["):
                return json.loads(text)
            return [item.strip().rstrip("/") for item in text.split(",") if item.strip()]
        return value

    @field_validator("log_level")
    @classmethod
    def normalize_log_level(cls, value: str) -> str:
        normalized = value.upper()
        if normalized not in {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}:
            raise ValueError("LOG_LEVEL must be a standard logging level")
        return normalized

    @field_validator("demo_passcode")
    @classmethod
    def require_reasonable_demo_passcode_length(cls, value: SecretStr | None) -> SecretStr | None:
        if value is not None and len(value.get_secret_value()) < 8:
            raise ValueError("DEMO_PASSCODE must be at least 8 characters")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
