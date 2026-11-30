from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from iris_api.core.config import get_settings
from iris_api.core.errors import DomainError
from iris_api.database.models import ExamSession, ScreeningReport, UserPreference
from iris_api.database.session import get_db
from iris_api.modules.auth.dependencies import require_principal
from iris_api.modules.auth.security import Principal, ensure_allowed_origin, ensure_csrf
from iris_api.modules.monitor.schemas import (
    HistoryItem,
    HistoryResponse,
    OutcomeSummary,
    PreferencesResponse,
    PreferencesUpdate,
    TrendPoint,
    TrendsResponse,
)

router = APIRouter(prefix="/monitor", tags=["monitor"])
DbSession = Annotated[Session, Depends(get_db)]
CurrentPrincipal = Annotated[Principal, Depends(require_principal)]

ALLOWED_PREFERENCES = {
    "large_text",
    "high_contrast",
    "reduced_motion",
    "screen_reader_support",
    "simplified_language",
    "spoken_instructions",
}


def _require_demo(principal: Principal) -> None:
    if principal.kind != "user" or not principal.is_demo:
        raise DomainError(
            "DEMO_ACCOUNT_REQUIRED",
            "Sign in to the IRIS demonstration account to view Monitor.",
            403,
        )


def _records(db: Session, principal: Principal) -> list[tuple[ScreeningReport, ExamSession]]:
    return list(
        db.execute(
            select(ScreeningReport, ExamSession)
            .join(ExamSession, ExamSession.id == ScreeningReport.exam_session_id)
            .where(
                ExamSession.user_id == principal.user_id,
                ExamSession.is_synthetic.is_(True),
                ScreeningReport.is_synthetic.is_(True),
            )
            .order_by(ScreeningReport.generated_at.desc(), ScreeningReport.id)
        ).all()
    )


def _item(report: ScreeningReport, session: ExamSession) -> HistoryItem:
    data = report.report_data
    outcomes = []
    for outcome in data.get("outcomes", []):
        if not isinstance(outcome, dict) or outcome.get("eye") not in {"right", "left"}:
            continue
        raw_value = outcome.get("value")
        value = (
            float(raw_value)
            if isinstance(raw_value, int | float) and not isinstance(raw_value, bool)
            else None
        )
        outcomes.append(
            OutcomeSummary(
                eye=outcome["eye"],
                kind=str(outcome.get("kind", "no_numeric_result")),
                value=value,
                unit=outcome.get("unit") if isinstance(outcome.get("unit"), str) else None,
                clinical_validation_status=str(
                    outcome.get("clinical_validation_status", "not_validated")
                ),
            )
        )
    return HistoryItem(
        report_id=report.id,
        exam_id=session.id,
        report_version=report.report_version,
        module=session.module,
        session_status=session.status,
        is_synthetic=True,
        generated_at=report.generated_at,
        event_label=str(data.get("demo_event_label", data.get("title", "Demo screening record"))),
        measurement_quality=str(data.get("measurement_quality", "not assessed")),
        outcomes=outcomes,
    )


@router.get("/history", response_model=HistoryResponse)
def get_history(db: DbSession, principal: CurrentPrincipal) -> HistoryResponse:
    _require_demo(principal)
    records = _records(db, principal)
    return HistoryResponse(
        items=[_item(report, session) for report, session in records],
        total=len(records),
        synthetic_only=True,
    )


@router.get("/trends", response_model=TrendsResponse)
def get_trends(db: DbSession, principal: CurrentPrincipal) -> TrendsResponse:
    _require_demo(principal)
    right: list[TrendPoint] = []
    left: list[TrendPoint] = []
    for report, _session in reversed(_records(db, principal)):
        for outcome in report.report_data.get("outcomes", []):
            if (
                not isinstance(outcome, dict)
                or outcome.get("kind") != "experimental_visual_acuity_threshold"
                or outcome.get("unit") != "logMAR"
                or outcome.get("eye") not in {"right", "left"}
                or not isinstance(outcome.get("value"), int | float)
                or isinstance(outcome.get("value"), bool)
            ):
                continue
            point = TrendPoint(
                report_id=report.id,
                generated_at=report.generated_at,
                value=float(outcome["value"]),
                unit="logMAR",
                is_synthetic=True,
            )
            (right if outcome["eye"] == "right" else left).append(point)
    available = bool(right or left)
    return TrendsResponse(
        right_eye=right,
        left_eye=left,
        numeric_measurements_available=available,
        unavailable_reason=(
            None
            if available
            else (
                "No synthetic visual-acuity values are seeded; the demo archive does not "
                "invent eye measurements."
            )
        ),
    )


@router.get("/preferences", response_model=PreferencesResponse)
def get_preferences(db: DbSession, principal: CurrentPrincipal) -> PreferencesResponse:
    _require_demo(principal)
    record = db.get(UserPreference, principal.user_id)
    values = (record.accessibility_preferences if record else {}).get("enabled", [])
    return PreferencesResponse(
        locale=record.locale if record else "en",
        accessibility_preferences=[item for item in values if item in ALLOWED_PREFERENCES],
    )


@router.put("/preferences", response_model=PreferencesResponse)
def update_preferences(
    payload: PreferencesUpdate,
    request: Request,
    db: DbSession,
    principal: CurrentPrincipal,
) -> PreferencesResponse:
    _require_demo(principal)
    ensure_allowed_origin(request, get_settings())
    ensure_csrf(request, principal, db, datetime.now(UTC))
    if not set(payload.accessibility_preferences).issubset(ALLOWED_PREFERENCES):
        raise DomainError(
            "INVALID_PREFERENCES", "One or more accessibility preferences are unsupported.", 422
        )
    record = db.get(UserPreference, principal.user_id)
    if record is None:
        record = UserPreference(user_id=principal.user_id)
        db.add(record)
    record.locale = payload.locale
    record.accessibility_preferences = {"enabled": payload.accessibility_preferences}
    db.commit()
    return PreferencesResponse(
        locale=record.locale,
        accessibility_preferences=payload.accessibility_preferences,
    )
