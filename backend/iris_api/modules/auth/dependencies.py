from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from iris_api.core.errors import DomainError
from iris_api.database.models import ExamSession
from iris_api.database.session import get_db
from iris_api.modules.auth.security import SESSION_COOKIE, Principal, resolve_principal


def get_optional_principal(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> Principal | None:
    return resolve_principal(
        db,
        request.cookies.get(SESSION_COOKIE),
        datetime.now(UTC),
    )


def require_principal(
    principal: Annotated[Principal | None, Depends(get_optional_principal)],
) -> Principal:
    if principal is None:
        raise DomainError("AUTHENTICATION_REQUIRED", "An active session is required.", 401)
    return principal


def get_owned_exam_session(db: Session, exam_session_id: UUID, principal: Principal) -> ExamSession:
    owner_filter = (
        ExamSession.user_id == principal.user_id
        if principal.kind == "user"
        else ExamSession.guest_session_id == principal.guest_session_id
    )
    exam_session = db.scalar(
        select(ExamSession).where(
            ExamSession.id == exam_session_id,
            owner_filter,
        )
    )
    if exam_session is None:
        raise DomainError("RESOURCE_NOT_FOUND", "The requested resource was not found.", 404)
    return exam_session
