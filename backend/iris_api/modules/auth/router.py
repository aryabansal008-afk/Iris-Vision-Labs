from datetime import UTC, datetime, timedelta
from typing import Annotated

from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from iris_api.core.config import Settings, get_settings
from iris_api.core.errors import DomainError
from iris_api.database.models import (
    AuditLog,
    AuthSession,
    Consent,
    ExamSession,
    GuestSession,
    User,
)
from iris_api.database.session import get_db
from iris_api.modules.auth.dependencies import get_optional_principal, require_principal
from iris_api.modules.auth.schemas import (
    AuthMessage,
    LoginRequest,
    LoginResponse,
    PrincipalResponse,
)
from iris_api.modules.auth.security import (
    DUMMY_PASSWORD_HASH,
    PASSWORD_HASHER,
    SESSION_COOKIE,
    Principal,
    ensure_allowed_origin,
    ensure_csrf,
    new_token,
    resolve_principal,
    set_session_cookies,
    token_digest,
)

router = APIRouter(prefix="/auth", tags=["auth"])
DbSession = Annotated[Session, Depends(get_db)]
CurrentPrincipal = Annotated[Principal | None, Depends(get_optional_principal)]
RequiredPrincipal = Annotated[Principal, Depends(require_principal)]
CurrentSettings = Annotated[Settings, Depends(get_settings)]


def to_response(principal: Principal | None) -> PrincipalResponse:
    if principal is None:
        return PrincipalResponse(principal_type="anonymous", is_authenticated=False)
    return PrincipalResponse(
        principal_type=principal.kind,
        is_authenticated=principal.kind == "user",
        user_id=principal.user_id,
        guest_session_id=principal.guest_session_id,
        username=principal.username,
        is_demo=principal.is_demo,
        expires_at=principal.expires_at,
    )


def purge_expired_sessions(db: Session, now: datetime) -> None:
    expired_guest_ids = select(GuestSession.id).where(GuestSession.expires_at <= now)
    db.execute(delete(ExamSession).where(ExamSession.guest_session_id.in_(expired_guest_ids)))
    db.execute(delete(Consent).where(Consent.guest_session_id.in_(expired_guest_ids)))
    db.execute(delete(GuestSession).where(GuestSession.expires_at <= now))
    db.execute(delete(AuthSession).where(AuthSession.expires_at <= now))


def create_guest_session(
    db: Session,
    response: Response,
    settings: Settings,
    now: datetime,
) -> Principal:
    purge_expired_sessions(db, now)
    session_token = new_token()
    csrf_token = new_token()
    expires_at = now + timedelta(hours=settings.guest_session_ttl_hours)
    guest_session = GuestSession(
        token_hash=token_digest(session_token),
        csrf_token_hash=token_digest(csrf_token),
        created_at=now,
        expires_at=expires_at,
        last_seen_at=now,
    )
    db.add(guest_session)
    db.flush()
    db.add(
        AuditLog(
            guest_session_id=guest_session.id,
            event_code="guest.session_created",
            subject_type="guest_session",
            subject_id=guest_session.id,
        )
    )
    db.commit()
    set_session_cookies(
        response,
        settings,
        session_token,
        csrf_token,
        int(settings.guest_session_ttl_hours * 3600),
    )
    return Principal(
        kind="guest",
        guest_session_id=guest_session.id,
        expires_at=expires_at,
    )


@router.post("/guest", response_model=AuthMessage)
def create_or_restore_guest(
    request: Request,
    response: Response,
    db: DbSession,
    settings: CurrentSettings,
    principal: CurrentPrincipal,
) -> AuthMessage:
    ensure_allowed_origin(request, settings)
    if principal is None:
        principal = create_guest_session(db, response, settings, datetime.now(UTC))
    response.headers["Cache-Control"] = "no-store"
    return AuthMessage(message="Guest session ready.", principal=to_response(principal))


@router.get("/me", response_model=PrincipalResponse)
def get_me(
    response: Response,
    principal: CurrentPrincipal,
) -> PrincipalResponse:
    response.headers["Cache-Control"] = "no-store"
    return to_response(principal)


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: DbSession,
    settings: CurrentSettings,
) -> LoginResponse:
    now = datetime.now(UTC)
    ensure_allowed_origin(request, settings)
    guest_principal = resolve_principal(
        db,
        request.cookies.get(SESSION_COOKIE),
        now,
    )
    if guest_principal is None or guest_principal.kind != "guest":
        raise DomainError("GUEST_SESSION_REQUIRED", "Start a guest session before signing in.", 401)
    ensure_csrf(request, guest_principal, db, now)

    normalized_username = payload.username.strip().casefold()
    account = db.scalar(
        select(User).where(User.username_normalized == normalized_username).with_for_update()
    )
    passcode = payload.passcode.get_secret_value()
    hash_to_verify = account.password_hash if account is not None else DUMMY_PASSWORD_HASH
    try:
        passcode_matches = PASSWORD_HASHER.verify(hash_to_verify, passcode)
    except VerificationError:
        passcode_matches = False

    if account is not None and account.locked_until is not None and account.locked_until <= now:
        account.locked_until = None
        account.failed_login_attempts = 0
    account_locked = (
        account is not None and account.locked_until is not None and account.locked_until > now
    )
    if account is None or not account.is_active or account_locked or not passcode_matches:
        if account is not None and not account_locked:
            account.failed_login_attempts += 1
            if account.failed_login_attempts >= 5:
                account.locked_until = now + timedelta(minutes=15)
            db.add(AuditLog(actor_user_id=account.id, event_code="auth.login_failed"))
        db.commit()
        raise DomainError("INVALID_CREDENTIALS", "Username or passcode is incorrect.", 401)

    guest_session = db.scalar(
        select(GuestSession).where(
            GuestSession.id == guest_principal.guest_session_id,
            GuestSession.token_hash == token_digest(request.cookies[SESSION_COOKIE]),
            GuestSession.revoked_at.is_(None),
            GuestSession.expires_at > now,
        )
    )
    if guest_session is None:
        raise DomainError("GUEST_SESSION_REQUIRED", "Start a guest session before signing in.", 401)

    guest_session.revoked_at = now
    claimed = 0
    if not account.is_demo:
        from iris_api.modules.auth.account import claim_guest_records

        claimed = claim_guest_records(db, guest_session.id, account.id)
    account.failed_login_attempts = 0
    account.locked_until = None
    account.last_login_at = now
    session_token = new_token()
    csrf_token = new_token()
    expires_at = now + timedelta(hours=settings.auth_session_ttl_hours)
    auth_session = AuthSession(
        user_id=account.id,
        token_hash=token_digest(session_token),
        csrf_token_hash=token_digest(csrf_token),
        created_at=now,
        expires_at=expires_at,
        last_seen_at=now,
    )
    db.add(auth_session)
    db.flush()
    db.add(
        AuditLog(
            actor_user_id=account.id,
            event_code="auth.login_succeeded",
            subject_type="auth_session",
            subject_id=auth_session.id,
        )
    )
    db.commit()
    set_session_cookies(
        response,
        settings,
        session_token,
        csrf_token,
        int(settings.auth_session_ttl_hours * 3600),
    )
    response.headers["Cache-Control"] = "no-store"
    principal = Principal(
        kind="user",
        user_id=account.id,
        username=account.username,
        is_demo=account.is_demo,
        expires_at=expires_at,
    )
    return LoginResponse(
        message="Signed in.", principal=to_response(principal), claimed_assessments=claimed
    )


@router.post("/logout", response_model=AuthMessage)
def logout(
    request: Request,
    response: Response,
    db: DbSession,
    settings: CurrentSettings,
    principal: RequiredPrincipal,
) -> AuthMessage:
    now = datetime.now(UTC)
    ensure_allowed_origin(request, settings)
    ensure_csrf(request, principal, db, now)
    session_hash = token_digest(request.cookies.get(SESSION_COOKIE, ""))

    if principal.kind == "user":
        session = db.scalar(
            select(AuthSession).where(
                AuthSession.token_hash == session_hash,
                AuthSession.user_id == principal.user_id,
                AuthSession.revoked_at.is_(None),
                AuthSession.expires_at > now,
            )
        )
        if session is None:
            raise DomainError("AUTHENTICATION_REQUIRED", "An active session is required.", 401)
        session.revoked_at = now
        db.add(AuditLog(actor_user_id=principal.user_id, event_code="auth.logout"))
    else:
        session = db.scalar(
            select(GuestSession).where(
                GuestSession.token_hash == session_hash,
                GuestSession.id == principal.guest_session_id,
                GuestSession.revoked_at.is_(None),
                GuestSession.expires_at > now,
            )
        )
        if session is None:
            raise DomainError("AUTHENTICATION_REQUIRED", "An active session is required.", 401)
        session.revoked_at = now
        db.add(
            AuditLog(
                guest_session_id=principal.guest_session_id,
                event_code="guest.logout",
            )
        )

    guest_principal = create_guest_session(db, response, settings, now)
    response.headers["Cache-Control"] = "no-store"
    return AuthMessage(
        message="Signed out. You are continuing as a guest.",
        principal=to_response(guest_principal),
    )
