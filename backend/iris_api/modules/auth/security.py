import hashlib
import hmac
import logging
import secrets
from dataclasses import dataclass
from datetime import datetime
from typing import Literal
from uuid import UUID

from argon2 import PasswordHasher, Type
from fastapi import Request, Response
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from iris_api.core.config import Settings
from iris_api.core.errors import DomainError
from iris_api.database.models import AuthSession, GuestSession

SESSION_COOKIE = "iris_session"
CSRF_COOKIE = "iris_csrf"
CSRF_HEADER = "x-csrf-token"
PASSWORD_HASHER = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
    hash_len=32,
    salt_len=16,
    type=Type.ID,
)
DUMMY_PASSWORD_HASH = PASSWORD_HASHER.hash(secrets.token_urlsafe(32))

logger = logging.getLogger("iris.security")


@dataclass(frozen=True, slots=True)
class Principal:
    kind: Literal["user", "guest"]
    expires_at: datetime
    user_id: UUID | None = None
    guest_session_id: UUID | None = None
    username: str | None = None
    is_demo: bool = False


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def new_token() -> str:
    return secrets.token_urlsafe(32)


def resolve_principal(db, raw_token: str | None, now: datetime) -> Principal | None:
    if not raw_token:
        return None
    digest = token_digest(raw_token)
    auth_session = db.scalar(select_active_auth_session(digest, now))
    if auth_session is not None:
        return Principal(
            kind="user",
            user_id=auth_session.user_id,
            username=auth_session.user.username,
            is_demo=auth_session.user.is_demo,
            expires_at=auth_session.expires_at,
        )

    guest_session = db.scalar(select_active_guest_session(digest, now))
    if guest_session is not None:
        return Principal(
            kind="guest",
            guest_session_id=guest_session.id,
            expires_at=guest_session.expires_at,
        )
    return None


def select_active_auth_session(digest: str, now: datetime):
    return (
        select(AuthSession)
        .options(joinedload(AuthSession.user))
        .where(
            AuthSession.token_hash == digest,
            AuthSession.expires_at > now,
            AuthSession.revoked_at.is_(None),
        )
    )


def select_active_guest_session(digest: str, now: datetime):
    return select(GuestSession).where(
        GuestSession.token_hash == digest,
        GuestSession.expires_at > now,
        GuestSession.revoked_at.is_(None),
    )


def ensure_allowed_origin(request: Request, settings: Settings) -> None:
    origin = request.headers.get("origin")
    trusted_origins = {str(item).rstrip("/") for item in settings.api_cors_origins}
    if origin is None or origin == "null" or origin.rstrip("/") not in trusted_origins:
        logger.warning(
            "csrf_origin_rejected origin=%s trusted=%s",
            (origin or "none")[:120],
            sorted(trusted_origins),
        )
        raise DomainError("CSRF_ORIGIN_REJECTED", "The request origin is not allowed.", 403)


def ensure_csrf(request: Request, principal: Principal, db, now: datetime) -> None:
    cookie_token = request.cookies.get(CSRF_COOKIE)
    header_token = request.headers.get(CSRF_HEADER)
    if not cookie_token or not header_token or not hmac.compare_digest(cookie_token, header_token):
        raise DomainError("CSRF_TOKEN_REJECTED", "A valid CSRF token is required.", 403)

    supplied_hash = token_digest(cookie_token)
    if principal.kind == "user":
        session = db.scalar(
            select(AuthSession).where(
                AuthSession.user_id == principal.user_id,
                AuthSession.token_hash == token_digest(request.cookies.get(SESSION_COOKIE, "")),
                AuthSession.revoked_at.is_(None),
                AuthSession.expires_at > now,
            )
        )
    else:
        session = db.scalar(
            select(GuestSession).where(
                GuestSession.id == principal.guest_session_id,
                GuestSession.token_hash == token_digest(request.cookies.get(SESSION_COOKIE, "")),
                GuestSession.revoked_at.is_(None),
                GuestSession.expires_at > now,
            )
        )
    if session is None or not hmac.compare_digest(supplied_hash, session.csrf_token_hash):
        raise DomainError("CSRF_TOKEN_REJECTED", "A valid CSRF token is required.", 403)


def set_session_cookies(
    response: Response,
    settings: Settings,
    session_token: str,
    csrf_token: str,
    max_age: int,
) -> None:
    common = {
        "max_age": max_age,
        "secure": settings.cookie_secure,
        "samesite": "strict",
        "path": "/",
    }
    response.set_cookie(SESSION_COOKIE, session_token, httponly=True, **common)
    response.set_cookie(CSRF_COOKIE, csrf_token, httponly=False, **common)


def clear_session_cookies(response: Response, settings: Settings) -> None:
    for name, http_only in ((SESSION_COOKIE, True), (CSRF_COOKIE, False)):
        response.delete_cookie(
            name,
            path="/",
            secure=settings.cookie_secure,
            httponly=http_only,
            samesite="strict",
        )
