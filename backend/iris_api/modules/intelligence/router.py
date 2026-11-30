from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from iris_api.core.config import get_settings
from iris_api.core.errors import DomainError
from iris_api.database.models import (
    Article,
    ArticleSource,
    DeviceCalibration,
    ExamSession,
    MedicalSource,
    ScreeningReport,
)
from iris_api.database.session import get_db
from iris_api.modules.adaption.schemas import SafeTaskInput
from iris_api.modules.adaption.service import AdaptionAdapter
from iris_api.modules.auth.dependencies import get_owned_exam_session, require_principal
from iris_api.modules.auth.security import Principal, ensure_allowed_origin, ensure_csrf
from iris_api.modules.intelligence.schemas import (
    CalibrationAssistanceRequest,
    EducationalAssistanceRequest,
    ExaminationGuidanceRequest,
    IntelligenceResponse,
    ReportExplanationRequest,
)

router = APIRouter(prefix="/intelligence", tags=["adaptive-intelligence"])
DbSession = Annotated[Session, Depends(get_db)]
CurrentPrincipal = Annotated[Principal, Depends(require_principal)]

QUESTION_CONTEXT = {
    "visual_acuity_meaning": "Explain the general meaning of visual acuity, without diagnosing.",
    "why_inconclusive": (
        "Explain that this report did not establish adequate conditions or evidence; "
        "no numeric result is available."
    ),
    "why_repeat": "Explain the backend-recorded reason to repeat, without promising a result.",
    "relevant_education": "Explain that optional education cannot alter or validate this report.",
}


def _protect(request: Request, principal: Principal, db: Session) -> None:
    ensure_allowed_origin(request, get_settings())
    ensure_csrf(request, principal, db, datetime.now(UTC))
    now = datetime.now(UTC).timestamp()
    # Process-local backstop. Production deployments also need a shared gateway limiter.
    buckets = request.app.state.intelligence_rate_buckets
    key = str(principal.user_id or principal.guest_session_id)
    bucket = buckets[key]
    while bucket and bucket[0] <= now - 60:
        bucket.popleft()
    if len(bucket) >= 20:
        raise DomainError("RATE_LIMITED", "Please wait before requesting more assistance.", 429)
    bucket.append(now)


def _adapter(request: Request) -> AdaptionAdapter:
    return AdaptionAdapter(get_settings(), request.app.state.http_client)


def _fallback(text: str) -> IntelligenceResponse:
    return IntelligenceResponse(status="fallback", message=text)


def _safe_task(
    task: str,
    state_code: str,
    summary: str,
    locale: str,
    preferences: list[str],
    sources: list[str] | None = None,
) -> SafeTaskInput:
    return SafeTaskInput(
        task=task,
        state_code=state_code,
        state_summary=summary[:1200],
        locale=locale,
        accessibility_preferences=preferences,
        source_ids=sources or [],
    )


@router.post("/examination-guidance", response_model=IntelligenceResponse)
async def examination_guidance(
    payload: ExaminationGuidanceRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
):
    _protect(request, principal, db)
    exam = get_owned_exam_session(db, payload.examination_id, principal)
    if exam.consent_id is None:
        raise DomainError(
            "CONSENT_REQUIRED", "Examination consent is required for assistance.", 403
        )
    summary = (
        f"Provide short guidance for the current examination stage. Backend state: {exam.status}; "
        f"module: {exam.module}; eye stage: {exam.current_eye or 'not assigned'}. "
        "Do not recommend changing a measurement or result."
    )
    result = await _adapter(request).assist_exam(
        _safe_task(
            "exam_assistance",
            exam.status.lower(),
            summary,
            payload.locale,
            payload.accessibility_preferences,
        )
    )
    response.headers["Cache-Control"] = "no-store"
    return IntelligenceResponse(**result.model_dump())


@router.post("/calibration-assistance", response_model=IntelligenceResponse)
async def calibration_assistance(
    payload: CalibrationAssistanceRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
):
    _protect(request, principal, db)
    exam = get_owned_exam_session(db, payload.examination_id, principal)
    calibration = db.scalar(
        select(DeviceCalibration)
        .where(DeviceCalibration.exam_session_id == exam.id)
        .order_by(DeviceCalibration.created_at.desc())
        .limit(1)
    )
    if calibration is None:
        code = "calibration_not_run"
        summary = (
            "The backend has no calibration record yet. Explain that calibration must be "
            "completed first."
        )
    else:
        reasons = (
            calibration.parameters.get("reasons", [])
            if isinstance(calibration.parameters, dict)
            else []
        )
        code = str(reasons[0]) if reasons else f"calibration_{calibration.status}"
        summary = (
            f"Backend calibration status is {calibration.status}; reason code is {code}. "
            "Explain the recorded setup issue only."
        )
    result = await _adapter(request).explain_calibration(
        _safe_task(
            "calibration_explanation",
            code,
            summary,
            payload.locale,
            payload.accessibility_preferences,
        )
    )
    response.headers["Cache-Control"] = "no-store"
    return IntelligenceResponse(**result.model_dump())


@router.post("/report-explanation", response_model=IntelligenceResponse)
async def report_explanation(
    payload: ReportExplanationRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
):
    _protect(request, principal, db)
    row = db.execute(
        select(ScreeningReport, ExamSession)
        .join(ExamSession, ExamSession.id == ScreeningReport.exam_session_id)
        .where(ScreeningReport.id == payload.report_id)
    ).first()
    if row is None:
        raise DomainError("RESOURCE_NOT_FOUND", "The requested report was not found.", 404)
    report, exam = row
    owned = (
        exam.user_id == principal.user_id
        if principal.kind == "user"
        else exam.guest_session_id == principal.guest_session_id
    )
    if not owned:
        raise DomainError("RESOURCE_NOT_FOUND", "The requested report was not found.", 404)
    if exam.status not in {"COMPLETED", "INCONCLUSIVE"}:
        raise DomainError(
            "REPORT_NOT_READY", "A report is not available for this examination.", 409
        )
    data = report.report_data if isinstance(report.report_data, dict) else {}
    kinds = [
        str(item.get("kind", "")) for item in data.get("outcomes", []) if isinstance(item, dict)
    ]
    summary = (
        "This is preliminary, unvalidated screening. "
        f"Measurement quality: {data.get('measurement_quality', 'not assessed')}; "
        f"outcome types: {', '.join(kinds) or 'none'}; "
        f"question: {QUESTION_CONTEXT[payload.question_code]}. "
        "No numerical values or identifiers are shared."
    )
    result = await _adapter(request).explain_report(
        _safe_task(
            "report_explanation",
            payload.question_code,
            summary,
            payload.locale,
            payload.accessibility_preferences,
        )
    )
    response.headers["Cache-Control"] = "no-store"
    return IntelligenceResponse(**result.model_dump())


@router.post("/educational-assistance", response_model=IntelligenceResponse)
async def educational_assistance(
    payload: EducationalAssistanceRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
):
    _protect(request, principal, db)
    article = db.scalar(
        select(Article).where(
            Article.slug == payload.article_slug, Article.published_at.is_not(None)
        )
    )
    if article is None:
        raise DomainError("RESOURCE_NOT_FOUND", "The educational article was not found.", 404)
    source_rows = db.execute(
        select(MedicalSource, ArticleSource.claim_scope)
        .join(ArticleSource, ArticleSource.medical_source_id == MedicalSource.id)
        .where(ArticleSource.article_id == article.id)
    ).all()
    if (
        article.review_status != "approved"
        or not source_rows
        or any(source.review_status != "approved" for source, _ in source_rows)
    ):
        result = _fallback(
            "AI educational assistance is unavailable until this article and its sources "
            "receive qualified review. You can read the article and its linked references."
        )
    elif not get_settings().adaption_insights_retrieval_verified:
        result = _fallback(
            "Grounded educational assistance is unavailable because a verified Adaption "
            "retrieval index is not configured. Read the reviewed article and its sources "
            "directly."
        )
    else:
        result = _fallback(
            "Grounded educational assistance is unavailable because the Adaption file-search "
            "request and citation validation are not wired. Read the reviewed article and its "
            "sources directly."
        )
    response.headers["Cache-Control"] = "no-store"
    return IntelligenceResponse(**result.model_dump())
