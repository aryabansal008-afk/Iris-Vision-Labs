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


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$")
    password: SecretStr = Field(min_length=10, max_length=128)
    display_name: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class RegisterResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str
    principal: PrincipalResponse
    recovery_code: str
    recovery_note: str
    claimed_assessments: int


class RecoverRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=1, max_length=64)
    recovery_code: SecretStr = Field(min_length=8, max_length=64)
    new_password: SecretStr = Field(min_length=10, max_length=128)


class RecoverResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str
    recovery_code: str
    recovery_note: str


class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: SecretStr = Field(min_length=8, max_length=128)
    new_password: SecretStr = Field(min_length=10, max_length=128)


class ProfileResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str
    display_name: str | None
    email: str | None
    is_demo: bool
    created_at: datetime
    last_login_at: datetime | None
    locale: str
    accessibility_preferences: list[str]
    has_recovery_code: bool


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_name: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    locale: Literal["en", "hi"] = "en"
    accessibility_preferences: list[str] = Field(default_factory=list, max_length=12)


class LoginResponse(AuthMessage):
    claimed_assessments: int = 0
