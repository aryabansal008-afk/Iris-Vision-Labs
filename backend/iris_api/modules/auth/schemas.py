from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, SecretStr


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=1, max_length=64)
    passcode: SecretStr = Field(min_length=8, max_length=128)


class PrincipalResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    principal_type: Literal["anonymous", "guest", "user"]
    is_authenticated: bool
    user_id: UUID | None = None
    guest_session_id: UUID | None = None
    username: str | None = None
    is_demo: bool = False
    expires_at: datetime | None = None


class AuthMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str
    principal: PrincipalResponse
