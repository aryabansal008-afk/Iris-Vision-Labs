"""Registered accounts: sign-up, recovery codes, password change, profile and preferences.

There is no e-mail service in this deployment, so recovery uses a one-time code shown
exactly once at sign-up (and again after each use). The code is stored as an Argon2 hash.
"""

from __future__ import annotations

import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from iris_api.core.config import Settings, get_settings
from iris_api.core.errors import DomainError
from iris_api.database.models import (
    Assessment,
    AuditLog,
    AuthSession,
    Consent,
    ExamSession,
    GuestSession,
    User,
    UserPreference,
)
from iris_api.database.session import get_db
from iris_api.modules.auth.dependencies import get_optional_principal, require_principal
from iris_api.modules.auth.router import to_response
from iris_api.modules.auth.schemas import (
    ChangePasswordRequest,
    ProfileResponse,
    ProfileUpdate,
    RecoverRequest,
    RecoverResponse,
    RegisterRequest,
    RegisterResponse,
)
from iris_api.modules.auth.security import (
    PASSWORD_HASHER,
    SESSION_COOKIE,
    Principal,
    ensure_allowed_origin,
    ensure_csrf,
    new_token,
    set_session_cookies,
    token_digest,
)
from iris_api.modules.monitor.router import ALLOWED_PREFERENCES

router = APIRouter(prefix="/account", tags=["account"])
DbSession = Annotated[Session, Depends(get_db)]
CurrentSettings = Annotated[Settings, Depends(get_settings)]
OptionalPrincipal = Annotated[Principal | None, Depends(get_optional_principal)]
RequiredPrincipal = Annotated[Principal, Depends(require_principal)]

RECOVERY_NOTE = (
    "Store this recovery code somewhere safe. It is shown once, cannot be retrieved later, "
    "and is the only way to reset a forgotten password because IRIS does not send e-mail."
)


def _new_recovery_code() -> str:
    raw = secrets.token_hex(8).upper()
    return "-".join(raw[i : i + 4] for i in range(0, 16, 4))


def claim_guest_records(db: Session, guest_session_id, user_id) -> int:
    """Move a guest's assessments and examinations to the account that just signed in."""
    if guest_session_id is None:
        return 0
    consents = db.scalars(select(Consent).where(Consent.guest_session_id == guest_session_id)).all()
    exams = db.scalars(
        select(ExamSession).where(ExamSession.guest_session_id == guest_session_id)
    ).all()
    assessments = db.scalars(
        select(Assessment).where(Assessment.guest_session_id == guest_session_id)
    ).all()
    # Composite consent foreign keys: detach, move, re-attach inside one transaction.
    for exam in exams:
        exam.consent_id = None
    db.flush()
    for consent in consents:
        consent.guest_session_id = None
        consent.user_id = user_id
    db.flush()
    consent_ids = {consent.id for consent in consents}
    for exam in exams:
        exam.guest_session_id = None
        exam.user_id = user_id
    db.flush()
    for exam in exams:
        matching = next(
            (c.id for c in consents if c.id in consent_ids and exam.assessment_id is None), None
        )
        exam.consent_id = matching
    for assessment in assessments:
        assessment.guest_session_id = None
        assessment.user_id = user_id
        for exam in exams:
            if exam.assessment_id == assessment.id:
                exam.consent_id = assessment.consent_id
    db.flush()
    return len(assessments)


def _issue_session(
    db: Session, response: Response, settings: Settings, user: User, now: datetime
) -> Principal:
    session_token = new_token()
    csrf_token = new_token()
    expires_at = now + timedelta(hours=settings.auth_session_ttl_hours)
    db.add(
        AuthSession(
            user_id=user.id,
            token_hash=token_digest(session_token),
            csrf_token_hash=token_digest(csrf_token),
            created_at=now,
            expires_at=expires_at,
            last_seen_at=now,
        )
    )
    set_session_cookies(
        response, settings, session_token, csrf_token, int(settings.auth_session_ttl_hours * 3600)
    )
    return Principal(
        kind="user",
        user_id=user.id,
        username=user.username,
        is_demo=user.is_demo,
        expires_at=expires_at,
    )


@router.post("/register", response_model=RegisterResponse, status_code=201)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: DbSession,
    settings: CurrentSettings,
    principal: OptionalPrincipal,
) -> RegisterResponse:
    now = datetime.now(UTC)
    ensure_allowed_origin(request, settings)
    if principal is None or principal.kind != "guest":
        raise DomainError(
            "GUEST_SESSION_REQUIRED", "Start a guest session before creating an account.", 401
        )
    ensure_csrf(request, principal, db, now)
    normalized = payload.username.strip().casefold()
    if db.scalar(select(User.id).where(User.username_normalized == normalized)):
        raise DomainError("USERNAME_TAKEN", "That username is already in use.", 409)
    if payload.email and db.scalar(
        select(User.id).where(User.email == payload.email.strip().casefold())
    ):
        raise DomainError("EMAIL_TAKEN", "That e-mail address is already registered.", 409)
    recovery_code = _new_recovery_code()
    user = User(
        username=payload.username.strip(),
        username_normalized=normalized,
        password_hash=PASSWORD_HASHER.hash(payload.password.get_secret_value()),
        display_name=(payload.display_name or "").strip() or None,
        email=payload.email.strip().casefold() if payload.email else None,
        recovery_code_hash=PASSWORD_HASHER.hash(recovery_code.replace("-", "")),
        recovery_code_issued_at=now,
        is_demo=False,
        is_active=True,
        last_login_at=now,
    )
    db.add(user)
    db.flush()
    claimed = claim_guest_records(db, principal.guest_session_id, user.id)
    guest = db.scalar(select(GuestSession).where(GuestSession.id == principal.guest_session_id))
    if guest is not None:
        guest.revoked_at = now
    new_principal = _issue_session(db, response, settings, user, now)
    db.add(
        AuditLog(
            actor_user_id=user.id,
            event_code="auth.registered",
            subject_type="user",
            subject_id=user.id,
        )
    )
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return RegisterResponse(
        message="Account created.",
        principal=to_response(new_principal),
        recovery_code=recovery_code,
        recovery_note=RECOVERY_NOTE,
        claimed_assessments=claimed,
    )


@router.post("/recover", response_model=RecoverResponse)
def recover(
    payload: RecoverRequest,
    request: Request,
    response: Response,
    db: DbSession,
    settings: CurrentSettings,
) -> RecoverResponse:
    now = datetime.now(UTC)
    ensure_allowed_origin(request, settings)
    account = db.scalar(
        select(User)
        .where(User.username_normalized == payload.username.strip().casefold())
        .with_for_update()
    )
    supplied = payload.recovery_code.get_secret_value().replace("-", "").strip().upper()
    valid = False
    if account is not None and account.recovery_code_hash and not account.is_demo:
        locked = account.locked_until is not None and account.locked_until > now
        if not locked:
            try:
                valid = PASSWORD_HASHER.verify(account.recovery_code_hash, supplied)
            except VerificationError:
                valid = False
    if not valid:
        if account is not None:
            account.failed_login_attempts += 1
            if account.failed_login_attempts >= 5:
                account.locked_until = now + timedelta(minutes=15)
            db.add(AuditLog(actor_user_id=account.id, event_code="auth.recovery_failed"))
            db.commit()
        raise DomainError("INVALID_RECOVERY", "Username or recovery code is incorrect.", 401)
    new_code = _new_recovery_code()
    account.password_hash = PASSWORD_HASHER.hash(payload.new_password.get_secret_value())
    account.recovery_code_hash = PASSWORD_HASHER.hash(new_code.replace("-", ""))
    account.recovery_code_issued_at = now
    account.failed_login_attempts = 0
    account.locked_until = None
    db.execute(
        update(AuthSession)
        .where(AuthSession.user_id == account.id, AuthSession.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    db.add(AuditLog(actor_user_id=account.id, event_code="auth.password_recovered"))
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return RecoverResponse(
        message="Password reset. Sign in with the new password.",
        recovery_code=new_code,
        recovery_note="A new recovery code replaces the one you just used. " + RECOVERY_NOTE,
    )


@router.post("/change-password", response_model=RecoverResponse)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    response: Response,
    db: DbSession,
    settings: CurrentSettings,
    principal: RequiredPrincipal,
) -> RecoverResponse:
    now = datetime.now(UTC)
    ensure_allowed_origin(request, settings)
    ensure_csrf(request, principal, db, now)
    if principal.kind != "user" or principal.is_demo:
        raise DomainError(
            "ACCOUNT_REQUIRED", "Sign in to a personal account to change its password.", 403
        )
    account = db.scalar(select(User).where(User.id == principal.user_id).with_for_update())
    try:
        ok = account is not None and PASSWORD_HASHER.verify(
            account.password_hash, payload.current_password.get_secret_value()
        )
    except VerificationError:
        ok = False
    if not ok or account is None:
        raise DomainError("INVALID_CREDENTIALS", "The current password is incorrect.", 401)
    new_code = _new_recovery_code()
    account.password_hash = PASSWORD_HASHER.hash(payload.new_password.get_secret_value())
    account.recovery_code_hash = PASSWORD_HASHER.hash(new_code.replace("-", ""))
    account.recovery_code_issued_at = now
    current_hash = token_digest(request.cookies.get(SESSION_COOKIE, ""))
    db.execute(
        update(AuthSession)
        .where(
            AuthSession.user_id == account.id,
            AuthSession.revoked_at.is_(None),
            AuthSession.token_hash != current_hash,
        )
        .values(revoked_at=now)
    )
    db.add(AuditLog(actor_user_id=account.id, event_code="auth.password_changed"))
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return RecoverResponse(
        message="Password changed. Other sessions were signed out.",
        recovery_code=new_code,
        recovery_note="A new recovery code was issued. " + RECOVERY_NOTE,
    )


def _profile(db: Session, account: User) -> ProfileResponse:
    preference = db.get(UserPreference, account.id)
    enabled = (preference.accessibility_preferences if preference else {}).get("enabled", [])
    return ProfileResponse(
        username=account.username,
        display_name=account.display_name,
        email=account.email,
        is_demo=account.is_demo,
        created_at=account.created_at,
        last_login_at=account.last_login_at,
        locale=preference.locale if preference else "en",
        accessibility_preferences=[item for item in enabled if item in ALLOWED_PREFERENCES],
        has_recovery_code=account.recovery_code_hash is not None,
    )


@router.get("/profile", response_model=ProfileResponse)
def get_profile(response: Response, db: DbSession, principal: RequiredPrincipal) -> ProfileResponse:
    if principal.kind != "user":
        raise DomainError("ACCOUNT_REQUIRED", "Sign in to view a profile.", 401)
    account = db.get(User, principal.user_id)
    if account is None:
        raise DomainError("RESOURCE_NOT_FOUND", "Account not found.", 404)
    response.headers["Cache-Control"] = "no-store"
    return _profile(db, account)


@router.put("/profile", response_model=ProfileResponse)
def update_profile(
    payload: ProfileUpdate,
    request: Request,
    response: Response,
    db: DbSession,
    settings: CurrentSettings,
    principal: RequiredPrincipal,
) -> ProfileResponse:
    now = datetime.now(UTC)
    ensure_allowed_origin(request, settings)
    ensure_csrf(request, principal, db, now)
    if principal.kind != "user":
        raise DomainError("ACCOUNT_REQUIRED", "Sign in to update a profile.", 401)
    if not set(payload.accessibility_preferences).issubset(ALLOWED_PREFERENCES):
        raise DomainError(
            "INVALID_PREFERENCES", "One or more accessibility preferences are unsupported.", 422
        )
    account = db.scalar(select(User).where(User.id == principal.user_id).with_for_update())
    if account is None:
        raise DomainError("RESOURCE_NOT_FOUND", "Account not found.", 404)
    if not account.is_demo:
        email = payload.email.strip().casefold() if payload.email else None
        if email and db.scalar(select(User.id).where(User.email == email, User.id != account.id)):
            raise DomainError("EMAIL_TAKEN", "That e-mail address is already registered.", 409)
        account.display_name = (payload.display_name or "").strip() or None
        account.email = email
    preference = db.get(UserPreference, account.id)
    if preference is None:
        preference = UserPreference(user_id=account.id)
        db.add(preference)
    preference.locale = payload.locale
    preference.accessibility_preferences = {"enabled": payload.accessibility_preferences}
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return _profile(db, account)
