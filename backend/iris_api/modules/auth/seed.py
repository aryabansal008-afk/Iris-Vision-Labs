import re
from datetime import UTC, datetime

from argon2.exceptions import VerificationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from iris_api.core.config import Settings
from iris_api.database.models import User
from iris_api.modules.auth.security import PASSWORD_HASHER

USERNAME_PATTERN = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$")


def seed_demo_account(db: Session, settings: Settings) -> User:
    if settings.demo_passcode is None:
        raise RuntimeError("DEMO_PASSCODE must be configured in the backend environment")

    username = settings.demo_username.strip()
    if not USERNAME_PATTERN.fullmatch(username):
        raise RuntimeError("DEMO_USERNAME contains unsupported characters")
    normalized = username.casefold()

    existing = db.scalar(
        select(User).where(User.username_normalized == normalized).with_for_update()
    )
    other_users = db.scalar(select(func.count()).select_from(User)) or 0
    if existing is None and other_users > 0:
        raise RuntimeError("Refusing to create a second registered account")
    if existing is not None and (not existing.is_demo or other_users != 1):
        raise RuntimeError("Database does not contain exactly the configured demo account")

    passcode = settings.demo_passcode.get_secret_value()
    if existing is None:
        user = User(
            username=username,
            username_normalized=normalized,
            password_hash=PASSWORD_HASHER.hash(passcode),
            is_demo=True,
            is_active=True,
            failed_login_attempts=0,
        )
        db.add(user)
    else:
        try:
            matches = PASSWORD_HASHER.verify(existing.password_hash, passcode)
        except VerificationError:
            matches = False
        if not matches or PASSWORD_HASHER.check_needs_rehash(existing.password_hash):
            existing.password_hash = PASSWORD_HASHER.hash(passcode)
        existing.username = username
        existing.is_active = True
        existing.failed_login_attempts = 0
        existing.locked_until = None
        user = existing

    db.commit()
    db.refresh(user)
    if user.password_hash.startswith("$argon2id$") is False:
        raise RuntimeError("Demo passcode was not stored using Argon2id")
    if user.id is None or user.created_at > datetime.now(UTC):
        raise RuntimeError("Demo account persistence returned an invalid result")
    return user
