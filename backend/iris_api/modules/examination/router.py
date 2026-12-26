from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from iris_api.core.config import get_settings
from iris_api.core.errors import DomainError
from iris_api.database.models import (
    AuditLog,
    Consent,
    DeviceCalibration,
    ExamProtocol,
    ExamSession,
    EyeResult,
    QualityAssessment,
    ScreeningReport,
    TestResponse,
    TestRun,
)
from iris_api.database.session import get_db
from iris_api.modules.adaption.schemas import SafeTaskInput
from iris_api.modules.adaption.service import AdaptionAdapter
from iris_api.modules.auth.dependencies import get_owned_exam_session, require_principal
from iris_api.modules.auth.security import Principal, ensure_allowed_origin, ensure_csrf
from iris_api.modules.calibration.evaluation import evaluate_calibration
from iris_api.modules.examination.content import SCAN_GUIDE
from iris_api.modules.examination.protocol import (
    CANNOT_SEE,
    PROTOCOL_KEY,
    PROTOCOL_METHOD_VERSION,
    PROTOCOL_VERSION,
    SUPPORTED_LATERALITIES,
    SUPPORTED_MODULES,
    advance_staircase,
    easy_level_inconsistent,
    initial_adaptive_state,
    make_trial,
    threshold_from_reversals,
    trial_item_code,
)
from iris_api.modules.examination.schemas import (
    AssistanceRequest,
    AssistanceResponse,
    CalibrationRequest,
    CalibrationResponse,
    ConsentRequest,
    ExamActionResponse,
    ExamCreateRequest,
    ExamGuideResponse,
    ExamSessionResponse,
    PauseRequest,
    QualityCheckRequest,
    QualityResponse,
    ReportResponse,
    StartRequest,
    TrialResponse,
    TrialResponseRequest,
)
from iris_api.modules.examination.state_machine import transition
from iris_api.modules.optics.geometry import stimulus_geometry

router = APIRouter(prefix="/examinations", tags=["examinations"])
DbSession = Annotated[Session, Depends(get_db)]
CurrentPrincipal = Annotated[Principal, Depends(require_principal)]
MAX_EXAM_DURATION = timedelta(minutes=30)
REPORT_VERSION = "iris-screening-report-v1"


def _active_protocol(db: Session) -> ExamProtocol:
    protocol = db.scalar(
        select(ExamProtocol).where(
            ExamProtocol.protocol_key == PROTOCOL_KEY,
            ExamProtocol.version == PROTOCOL_VERSION,
            ExamProtocol.status == "active",
        )
    )
    if protocol is None:
        raise DomainError(
            "PROTOCOL_UNAVAILABLE", "No enabled examination protocol is available.", 503
        )
    return protocol


def _session_response(db: Session, session: ExamSession) -> ExamSessionResponse:
    protocol = db.get(ExamProtocol, session.protocol_id)
    if protocol is None:
        raise DomainError("PROTOCOL_UNAVAILABLE", "The examination protocol is unavailable.", 503)
    return ExamSessionResponse(
        id=session.id,
        status=session.status,
        module=session.module,
        protocol_key=protocol.protocol_key,
        protocol_version=protocol.version,
        consent_copy=str(protocol.definition.get("consent_copy", "")),
        current_eye=session.current_eye,
        is_synthetic=session.is_synthetic,
        created_at=session.created_at,
        completed_at=session.completed_at,
    )


def _owned(db: Session, exam_id: UUID, principal: Principal, *, lock: bool = False) -> ExamSession:
    session = get_owned_exam_session(db, exam_id, principal)
    if lock:
        session = db.scalar(
            select(ExamSession).where(ExamSession.id == session.id).with_for_update()
        )
    if session is None:
        raise DomainError("RESOURCE_NOT_FOUND", "The requested resource was not found.", 404)
    return session


def _require_csrf(request: Request, principal: Principal, db: Session) -> None:
    now = datetime.now(UTC)
    ensure_allowed_origin(request, get_settings())
    ensure_csrf(request, principal, db, now)


def _latest_calibration(db: Session, session_id: UUID) -> DeviceCalibration | None:
    return db.scalar(
        select(DeviceCalibration)
        .where(DeviceCalibration.exam_session_id == session_id)
        .order_by(DeviceCalibration.created_at.desc())
        .limit(1)
    )


def _persist_no_result_report(
    db: Session, session: ExamSession, reason_codes: list[str]
) -> ScreeningReport:
    existing = db.scalar(
        select(ScreeningReport).where(ScreeningReport.exam_session_id == session.id)
    )
    if existing is not None:
        return existing
    calibration = _latest_calibration(db, session.id)
    report = ScreeningReport(
        exam_session_id=session.id,
        report_version=REPORT_VERSION,
        is_synthetic=session.is_synthetic,
        report_data={
            "title": "IRIS preliminary screening — no reportable result",
            "disclaimer": (
                "This examination was inconclusive. No numeric measurement was generated. "
                "This is not a diagnosis or spectacle prescription."
            ),
            "is_synthetic": session.is_synthetic,
            "module": session.module,
            "protocol": {"key": PROTOCOL_KEY, "version": PROTOCOL_VERSION},
            "method_version": PROTOCOL_METHOD_VERSION,
            "session_status": session.status,
            "measurement_quality": "insufficient",
            "clinical_accuracy": "not_validated",
            "calibration_status": calibration.status if calibration else "not_completed",
            "reported_viewing_distance_mm": (
                calibration.parameters.get("viewing_distance_mm") if calibration else None
            ),
            "outcomes": [
                {
                    "eye": eye,
                    "kind": "no_numeric_result",
                    "display_label": "No numeric result",
                    "value": None,
                    "unit": None,
                    "clinical_validation_status": "not_validated",
                }
                for eye in SUPPORTED_LATERALITIES
            ],
            "reason_codes": sorted(set(reason_codes)),
            "limitations": [
                "The software could not confirm adequate conditions or sufficient evidence.",
                "No visual acuity or refractive measurement is reported.",
                "This laptop pilot has not been clinically validated.",
                "Do not use this report to select or change glasses or contact lenses.",
            ],
        },
    )
    db.add(report)
    return report


def _active_run(db: Session, session: ExamSession) -> TestRun:
    if session.status not in {"TESTING_RIGHT_EYE", "TESTING_LEFT_EYE"}:
        raise DomainError(
            "INVALID_EXAMINATION_STATE", "The examination is not accepting test responses.", 409
        )
    eye = session.current_eye
    test_code = f"{session.module}_{eye}"
    run = db.scalar(
        select(TestRun)
        .where(
            TestRun.exam_session_id == session.id,
            TestRun.test_code == test_code,
            TestRun.status == "in_progress",
        )
        .order_by(TestRun.sequence_number.desc())
        .limit(1)
        .with_for_update()
    )
    if run is None:
        raise DomainError(
            "TEST_RUN_UNAVAILABLE", "The current examination stage is incomplete.", 409
        )
    return run


def _configuration_matches(session: ExamSession, supplied: str) -> bool:
    return bool(session.configuration_fingerprint) and supplied == session.configuration_fingerprint


def _audit(db: Session, session: ExamSession, principal: Principal, event_code: str) -> None:
    db.add(
        AuditLog(
            actor_user_id=principal.user_id,
            guest_session_id=principal.guest_session_id,
            event_code=event_code,
            subject_type="exam_session",
            subject_id=session.id,
        )
    )


def _mark_recalibration_required(db: Session, session: ExamSession, code: str) -> None:
    if session.status in {"TESTING_RIGHT_EYE", "TESTING_LEFT_EYE"}:
        run = _active_run(db, session)
        run.status = "failed"
        run.completed_at = datetime.now(UTC)
        session.current_eye = None
    if session.status != "RECALIBRATION_REQUIRED":
        transition(session, "RECALIBRATION_REQUIRED")
    db.add(
        QualityAssessment(
            exam_session_id=session.id,
            assessment_code=code,
            status="fail",
            details={"reason": code, "source": "deterministic_server_check"},
        )
    )
    db.commit()


def _reject_expired_examination(db: Session, session: ExamSession) -> None:
    if (
        session.started_at is None
        or session.status not in {"TESTING_RIGHT_EYE", "TESTING_LEFT_EYE", "VALIDATING"}
        or datetime.now(UTC) - session.started_at <= MAX_EXAM_DURATION
    ):
        return
    transition(session, "INCONCLUSIVE")
    db.add(
        QualityAssessment(
            exam_session_id=session.id,
            assessment_code="interrupted_or_expired_examination",
            status="incomplete",
            details={
                "reason": "maximum_engineering_session_duration_exceeded",
                "numeric_result_generated": False,
            },
        )
    )
    _persist_no_result_report(db, session, ["maximum_engineering_session_duration_exceeded"])
    db.commit()
    raise DomainError(
        "EXAMINATION_EXPIRED", "The examination timed out and must be restarted.", 409
    )


@router.post("", response_model=ExamActionResponse, status_code=201)
def create_examination(
    payload: ExamCreateRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ExamActionResponse:
    _require_csrf(request, principal, db)
    if principal.is_demo:
        raise DomainError(
            "DEMO_ACCOUNT_SCREENING_DISABLED",
            "The shared demo account cannot store personal screening data. "
            "Sign out and continue as a guest to run a private examination.",
            403,
        )
    if payload.module not in SUPPORTED_MODULES:
        raise DomainError(
            "UNSUPPORTED_EXAMINATION_MODULE", "This examination module is unavailable.", 422
        )
    protocol = _active_protocol(db)
    session = ExamSession(
        user_id=principal.user_id,
        guest_session_id=principal.guest_session_id,
        protocol_id=protocol.id,
        consent_id=None,
        status="CREATED",
        module=payload.module,
        current_eye=None,
        is_synthetic=principal.is_demo,
        device_class=payload.device_class,
        device_capabilities={"reported_device_class": payload.device_class},
    )
    db.add(session)
    db.flush()
    _audit(db, session, principal, "examination.created")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return ExamActionResponse(
        message="Examination created. Review and accept consent to continue.",
        exam=_session_response(db, session),
    )


@router.get("/protocol", response_model=ExamGuideResponse)
def get_examination_guide(
    response: Response,
    db: DbSession,
) -> ExamGuideResponse:
    protocol = _active_protocol(db)
    response.headers["Cache-Control"] = "public, max-age=60"
    return ExamGuideResponse(
        protocol_key=protocol.protocol_key,
        protocol_version=protocol.version,
        guide=SCAN_GUIDE,
    )


@router.post("/{exam_id}/pause", response_model=ExamActionResponse)
def pause_for_recalibration(
    exam_id: UUID,
    payload: PauseRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ExamActionResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal, lock=True)
    if session.status not in {"TESTING_RIGHT_EYE", "TESTING_LEFT_EYE"}:
        raise DomainError(
            "INVALID_EXAMINATION_STATE",
            "Only an active visual test can be paused for recalibration.",
            409,
        )
    _mark_recalibration_required(db, session, payload.reason_code)
    _audit(db, session, principal, "examination.paused_for_recalibration")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return ExamActionResponse(
        message="The test was paused. Recalibrate before starting again.",
        exam=_session_response(db, session),
    )


@router.post("/{exam_id}/assistance", response_model=AssistanceResponse)
async def examination_assistance(
    exam_id: UUID,
    payload: AssistanceRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> AssistanceResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal)
    guide = SCAN_GUIDE
    if payload.task == "calibration_explanation":
        calibration = _latest_calibration(db, session.id)
        if calibration is None:
            state_code = "calibration_not_run"
            state_summary = "Display and camera calibration have not been completed."
        else:
            reasons = calibration.parameters.get("reasons", [])
            state_code = str(reasons[0]) if reasons else f"calibration_{calibration.status}"
            message = guide["calibration_messages"].get(
                state_code,
                "Check the measured screen width, distance, and environment, then retry.",
            )
            state_summary = f"Calibration outcome: {calibration.status}. Backend reason: {message}"
    elif payload.task == "report_explanation":
        if session.status not in {"COMPLETED", "INCONCLUSIVE"}:
            raise DomainError(
                "REPORT_NOT_READY", "A report is not available for this examination.", 409
            )
        report = db.scalar(
            select(ScreeningReport).where(ScreeningReport.exam_session_id == session.id)
        )
        if report is None:
            raise DomainError(
                "REPORT_NOT_READY", "A report is not available for this examination.", 404
            )
        state_code = "report_not_validated"
        report_data = report.report_data
        outcome_kinds = [str(item.get("kind", "")) for item in report_data.get("outcomes", [])]
        question_context = {
            "visual_acuity_meaning": (
                "Explain the general meaning of visual acuity without interpreting a diagnosis "
                "or giving a prescription."
            ),
            "why_inconclusive": (
                "Explain that the backend did not confirm adequate screening conditions or "
                "evidence, so no numeric result is available."
            ),
            "why_repeat": (
                "Explain only backend-recorded setup or evidence reasons for repeating; do not "
                "promise that a repeat will produce a result."
            ),
            "relevant_education": (
                "Explain that educational reading is optional and cannot change or validate "
                "this report."
            ),
        }.get(payload.question_code or "", "Explain the report limitations in plain language.")
        state_summary = (
            "This is an experimental, not clinically validated report. "
            f"Measurement quality: {report_data.get('measurement_quality', 'not assessed')}. "
            f"Clinical accuracy: {report_data.get('clinical_accuracy', 'not validated')}. "
            f"Outcome types: {', '.join(outcome_kinds)}. "
            f"Synthetic demonstration record: {report.is_synthetic}. "
            f"User asks: {question_context} "
            "No numeric values or identifiers are shared."
        )
    else:
        state_code = session.status.lower()
        state_summary = (
            "Explain only the current screening step in plain, accessible language. "
            f"The backend session state is {session.status}; the measurement protocol and "
            "result are controlled by the backend. Do not add medical advice."
        )

    assistance = await AdaptionAdapter(get_settings(), request.app.state.http_client)._run(
        payload.task,
        SafeTaskInput(
            task=payload.task,
            state_code=state_code,
            state_summary=state_summary,
            locale=payload.locale,
            accessibility_preferences=payload.accessibility_preferences,
            source_ids=[],
        ),
    )
    response.headers["Cache-Control"] = "no-store"
    return AssistanceResponse(**assistance.model_dump())


@router.post("/{exam_id}/consent", response_model=ExamActionResponse)
def consent_to_examination(
    exam_id: UUID,
    payload: ConsentRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ExamActionResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal, lock=True)
    if session.status != "CREATED":
        raise DomainError(
            "INVALID_EXAMINATION_STATE",
            "Consent can only be recorded once for a new examination.",
            409,
        )
    if not payload.accepted:
        transition(session, "CANCELLED")
        db.commit()
        raise DomainError(
            "CONSENT_REQUIRED", "Consent was declined; no examination can proceed.", 403
        )
    consent = Consent(
        user_id=session.user_id,
        guest_session_id=session.guest_session_id,
        consent_code="vision-screening",
        consent_version=payload.consent_version,
    )
    db.add(consent)
    db.flush()
    session.consent_id = consent.id
    transition(session, "CONSENTED")
    _audit(db, session, principal, "examination.consent_recorded")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return ExamActionResponse(message="Consent recorded.", exam=_session_response(db, session))


@router.get("/{exam_id}", response_model=ExamSessionResponse)
def get_examination(
    exam_id: UUID,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ExamSessionResponse:
    session = _owned(db, exam_id, principal)
    response.headers["Cache-Control"] = "no-store"
    return _session_response(db, session)


@router.post("/{exam_id}/calibrate", response_model=CalibrationResponse)
def calibrate_examination(
    exam_id: UUID,
    payload: CalibrationRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> CalibrationResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal, lock=True)
    if session.status not in {"CONSENTED", "READY", "RECALIBRATION_REQUIRED"}:
        raise DomainError(
            "INVALID_EXAMINATION_STATE", "Calibration is not permitted in the current stage.", 409
        )
    transition(session, "CALIBRATING")
    evaluation = evaluate_calibration(session.module, payload)
    calibration_status = evaluation.status
    if any(
        "display_cannot_render" in reason or "resolution" in reason for reason in evaluation.reasons
    ):
        calibration_status = "unsupported"
    calibration = DeviceCalibration(
        exam_session_id=session.id,
        calibration_code="laptop-display-manual",
        calibration_version="laptop-display-manual-v1",
        status=calibration_status,
        parameters=evaluation.parameters,
    )
    db.add(calibration)
    session.device_capabilities = {
        **session.device_capabilities,
        "calibration_fingerprint": evaluation.fingerprint,
        "screen_css_width": payload.screen_css_width,
        "screen_css_height": payload.screen_css_height,
        "device_pixel_ratio": payload.device_pixel_ratio,
        "viewing_distance_mm": payload.viewing_distance_mm,
    }
    session.configuration_fingerprint = evaluation.fingerprint
    if calibration_status == "passed":
        transition(session, "READY")
    elif calibration_status == "unsupported":
        transition(session, "INCONCLUSIVE")
        _persist_no_result_report(db, session, list(evaluation.reasons))
    else:
        transition(session, "RECALIBRATION_REQUIRED")
    _audit(db, session, principal, "examination.calibrated")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return CalibrationResponse(
        status=calibration_status,
        reasons=list(evaluation.reasons),
        measurement_basis="user_reported_physical_measurement",
        mm_per_css_px=evaluation.parameters.get("mm_per_css_px"),
        minimum_renderable_logmar=evaluation.minimum_logmar,
        device_configuration_fingerprint=evaluation.fingerprint,
        exam=_session_response(db, session),
    )


@router.post("/{exam_id}/start", response_model=ExamActionResponse)
def start_examination(
    exam_id: UUID,
    payload: StartRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ExamActionResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal, lock=True)
    if session.status != "READY":
        raise DomainError(
            "INVALID_EXAMINATION_STATE", "The calibrated examination is not ready to start.", 409
        )
    if not _configuration_matches(session, payload.device_configuration_fingerprint):
        _mark_recalibration_required(db, session, "device_configuration_changed")
        raise DomainError("RECALIBRATION_REQUIRED", "The display changed after calibration.", 409)
    calibration = _latest_calibration(db, session.id)
    if calibration is None or calibration.status != "passed":
        _mark_recalibration_required(db, session, "valid_calibration_missing")
        raise DomainError("RECALIBRATION_REQUIRED", "A passing calibration is required.", 409)
    minimum_logmar = max(float(calibration.parameters["minimum_renderable_logmar"]), 0.0)
    if session.module == "distance_visual_acuity":
        minimum_logmar = max(minimum_logmar, 0.0)
    session.started_at = datetime.now(UTC)
    session.current_eye = "right"
    transition(session, "TESTING_RIGHT_EYE")
    _create_test_run(db, session, "right", minimum_logmar)
    _audit(db, session, principal, "examination.started")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return ExamActionResponse(
        message="Right-eye pilot test started.", exam=_session_response(db, session)
    )


def _create_test_run(db: Session, session: ExamSession, eye: str, minimum_logmar: float) -> TestRun:
    test_code = f"{session.module}_{eye}"
    sequence = (
        db.scalar(
            select(func.max(TestRun.sequence_number)).where(
                TestRun.exam_session_id == session.id,
                TestRun.test_code == test_code,
            )
        )
        or 0
    )
    run = TestRun(
        exam_session_id=session.id,
        test_code=test_code,
        sequence_number=sequence + 1,
        status="in_progress",
        started_at=datetime.now(UTC),
        adaptive_state=initial_adaptive_state(minimum_logmar),
    )
    db.add(run)
    return run


@router.get("/{exam_id}/next-test", response_model=TrialResponse)
def next_test(
    exam_id: UUID,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
    device_configuration_fingerprint: Annotated[str, Header(alias="X-IRIS-Device-Fingerprint")],
) -> TrialResponse:
    session = _owned(db, exam_id, principal, lock=True)
    if not _configuration_matches(session, device_configuration_fingerprint):
        _mark_recalibration_required(db, session, "device_configuration_changed")
        raise DomainError("RECALIBRATION_REQUIRED", "The display changed after calibration.", 409)
    _reject_expired_examination(db, session)
    run = _active_run(db, session)
    state = run.adaptive_state
    if state.get("stop_reason") is not None:
        raise DomainError("NO_PENDING_TEST", "This eye's adaptive test has no pending trial.", 409)
    response.headers["Cache-Control"] = "no-store"
    return _trial_payload(db, session, state)


def _trial_payload(db: Session, session: ExamSession, state: dict) -> TrialResponse:
    """The pending trial for the current eye, sized from the session's calibration."""
    trial_number = int(state["trial_count"]) + 1
    trial = make_trial(session.id, session.current_eye, trial_number, float(state["logmar"]))
    calibration = _latest_calibration(db, session.id)
    if calibration is None:
        raise DomainError("CALIBRATION_UNAVAILABLE", "A passing calibration is required.", 409)
    dimensions = calibration.parameters
    geometry = stimulus_geometry(
        viewing_distance_mm=float(dimensions["viewing_distance_mm"]),
        logmar=float(trial["logmar"]),
        display_width_mm=float(dimensions["display_width_mm"]),
        screen_width_css_px=int(dimensions["screen_css_width"]),
        device_pixel_ratio=float(dimensions["device_pixel_ratio"]),
    )
    return TrialResponse(
        **trial,
        eye=session.current_eye,
        module=session.module,
        physical_height_mm=geometry["height_mm"],
        css_height_px=geometry["height_css_px"],
        stroke_width_css_px=geometry["height_css_px"] / 5,
        step=trial_number,
        method_version=PROTOCOL_METHOD_VERSION,
    )


@router.post("/{exam_id}/responses", response_model=ExamActionResponse)
def submit_response(
    exam_id: UUID,
    payload: TrialResponseRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ExamActionResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal, lock=True)
    _reject_expired_examination(db, session)
    if not _configuration_matches(session, payload.device_configuration_fingerprint):
        _mark_recalibration_required(db, session, "device_configuration_changed")
        raise DomainError("RECALIBRATION_REQUIRED", "The display changed after calibration.", 409)
    run = _active_run(db, session)
    state = run.adaptive_state
    trial_number = int(state["trial_count"]) + 1
    expected_item = trial_item_code(trial_number)
    existing = db.scalar(
        select(TestResponse).where(
            TestResponse.test_run_id == run.id,
            TestResponse.item_code == payload.trial_id,
        )
    )
    if existing is not None:
        raise DomainError(
            "DUPLICATE_TEST_RESPONSE", "This test item has already been answered.", 409
        )
    if payload.trial_id != expected_item:
        raise DomainError(
            "OUT_OF_ORDER_TEST_RESPONSE", "The response does not match the pending test item.", 409
        )
    trial = make_trial(session.id, session.current_eye, trial_number, float(state["logmar"]))
    cannot_see = payload.selected_direction == CANNOT_SEE
    if not cannot_see and payload.selected_direction not in trial["choices"]:
        raise DomainError("INVALID_TEST_RESPONSE", "Select one of the presented orientations.", 422)
    is_correct = not cannot_see and payload.selected_direction == trial["orientation"]
    db.add(
        TestResponse(
            test_run_id=run.id,
            item_code=expected_item,
            response_value={
                "selected_direction": payload.selected_direction,
                "target_direction": trial["orientation"],
                "choice_directions": trial["choices"],
                "is_correct": is_correct,
                "cannot_see": cannot_see,
                "logmar": trial["logmar"],
                "method_version": PROTOCOL_METHOD_VERSION,
            },
        )
    )
    next_state = advance_staircase(state, is_correct=is_correct)
    run.adaptive_state = next_state
    finished = next_state["stop_reason"] in {"threshold_reached", "below_renderable_range"}
    failed = next_state["stop_reason"] == "insufficient_reversals"
    if failed:
        run.status = "failed"
        run.completed_at = datetime.now(UTC)
        transition(session, "INCONCLUSIVE")
        session.current_eye = None
        db.add(
            QualityAssessment(
                exam_session_id=session.id,
                test_run_id=run.id,
                assessment_code="insufficient_adaptive_evidence",
                status="incomplete",
                details={
                    "trial_count": next_state["trial_count"],
                    "reversal_count": len(next_state["reversals"]),
                },
            )
        )
        _persist_no_result_report(db, session, ["insufficient_adaptive_evidence"])
    elif finished:
        run.status = "completed"
        run.completed_at = datetime.now(UTC)
        if session.current_eye == "right":
            session.current_eye = "left"
            transition(session, "TESTING_LEFT_EYE")
            calibration = _latest_calibration(db, session.id)
            _create_test_run(
                db,
                session,
                "left",
                max(float(calibration.parameters["minimum_renderable_logmar"]), 0.0),
            )
        else:
            session.current_eye = None
            transition(session, "VALIDATING")
    following = None if (failed or finished) else _trial_payload(db, session, next_state)
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return ExamActionResponse(
        message=(
            f"Response recorded for the {session.current_eye or 'final'} eye; "
            "no spectacle power or diagnosis was calculated."
        ),
        exam=_session_response(db, session),
        next_trial=following,
    )


@router.post("/{exam_id}/quality-check", response_model=QualityResponse)
def quality_check(
    exam_id: UUID,
    payload: QualityCheckRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> QualityResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal, lock=True)
    _reject_expired_examination(db, session)
    if session.status != "VALIDATING":
        raise DomainError(
            "INVALID_EXAMINATION_STATE", "Both eye tests must finish before quality review.", 409
        )
    checks: list[dict[str, str | bool | int | float]] = []
    recalibration_reasons = []
    inconclusive_reasons = []
    calibration = _latest_calibration(db, session.id)
    if calibration is None or calibration.status != "passed":
        recalibration_reasons.append("valid_calibration_missing")
    if not _configuration_matches(session, payload.device_configuration_fingerprint):
        recalibration_reasons.append("device_configuration_changed")
    camera_monitored = (
        bool((calibration.parameters if calibration else {}).get("camera_access_granted"))
        and payload.camera_access_granted
    )
    camera_ok = (
        payload.camera_relative_position_stable
        and payload.camera_face_present_fraction >= 0.9
        and payload.camera_exposure_in_band
    )
    checks.append(
        {
            "code": "local_camera_position_and_exposure",
            "passed": camera_ok if camera_monitored else True,
            "monitored": camera_monitored,
            "face_present_fraction": payload.camera_face_present_fraction,
            "source": "client_reported_aggregate_no_images_or_landmarks_sent",
        }
    )
    if camera_monitored and not camera_ok:
        recalibration_reasons.append("camera_position_or_exposure_check_failed")
    warnings: list[str] = [] if camera_monitored else ["position_not_monitored"]

    latest_runs = _latest_eye_runs(db, session)
    if set(latest_runs) != set(SUPPORTED_LATERALITIES) or any(
        run.status != "completed" for run in latest_runs.values()
    ):
        inconclusive_reasons.append("missing_eye_test_or_responses")
    responses_by_eye: dict[str, list[dict]] = {}
    for eye, run in latest_runs.items():
        rows = db.scalars(
            select(TestResponse)
            .where(TestResponse.test_run_id == run.id)
            .order_by(TestResponse.created_at)
        ).all()
        response_data = [row.response_value for row in rows]
        responses_by_eye[eye] = response_data
        state = run.adaptive_state
        has_threshold = threshold_from_reversals(state) is not None
        floor_censored = state.get("stop_reason") == "below_renderable_range"
        if not has_threshold and not floor_censored:
            inconclusive_reasons.append(f"insufficient_evidence_{eye}")
        if easy_level_inconsistent(response_data):
            inconclusive_reasons.append(f"inconsistent_responses_{eye}")
        checks.append(
            {
                "code": f"adaptive_evidence_{eye}",
                "passed": has_threshold or floor_censored,
                "trial_count": state["trial_count"],
                "reversal_count": len(state["reversals"]),
                "floor_censored": floor_censored,
            }
        )

    calibration_environment = (calibration.parameters if calibration else {}).get("environment", {})
    environment_attested = all(
        calibration_environment.get(key) is True
        for key in (
            "room_lighting_even",
            "screen_free_of_glare",
            "screen_brightness_at_max",
            "browser_fullscreen",
        )
    )
    checks.append(
        {
            "code": "environment_self_attestation",
            "passed": environment_attested,
            "source": "user_attestation_not_sensor_measurement",
        }
    )
    if not environment_attested:
        recalibration_reasons.append("environment_conditions_not_confirmed")

    if recalibration_reasons:
        status = "fail"
        transition(session, "RECALIBRATION_REQUIRED")
        details = {
            "reasons": sorted(set(recalibration_reasons)),
            "measurement_quality": "insufficient",
        }
    elif inconclusive_reasons:
        status = "incomplete"
        transition(session, "INCONCLUSIVE")
        details = {
            "reasons": sorted(set(inconclusive_reasons)),
            "measurement_quality": "insufficient",
        }
        _persist_no_result_report(db, session, details["reasons"])
    else:
        status = "pass"
        details = {
            "reasons": [],
            "warnings": warnings,
            "measurement_quality": "engineering_checks_passed"
            if not warnings
            else "engineering_checks_passed_with_warnings",
            "clinical_accuracy": "not_validated",
            "camera_summary_source": "client_reported_aggregate",
        }
    _audit(db, session, principal, "examination.quality_checked")
    db.add(
        QualityAssessment(
            exam_session_id=session.id,
            assessment_code="laptop_visual_acuity_quality_v1",
            status=status,
            details=details,
        )
    )
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return QualityResponse(status=status, checks=checks, session_status=session.status)


def _latest_eye_runs(db: Session, session: ExamSession) -> dict[str, TestRun]:
    runs: dict[str, TestRun] = {}
    for eye in SUPPORTED_LATERALITIES:
        code = f"{session.module}_{eye}"
        run = db.scalar(
            select(TestRun)
            .where(TestRun.exam_session_id == session.id, TestRun.test_code == code)
            .order_by(TestRun.sequence_number.desc())
            .limit(1)
        )
        if run is not None:
            runs[eye] = run
    return runs


@router.post("/{exam_id}/complete", response_model=ExamActionResponse)
def complete_examination(
    exam_id: UUID,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ExamActionResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal, lock=True)
    _reject_expired_examination(db, session)
    if session.status != "VALIDATING":
        raise DomainError(
            "INVALID_EXAMINATION_STATE", "The examination has not passed quality validation.", 409
        )
    quality = db.scalar(
        select(QualityAssessment)
        .where(
            QualityAssessment.exam_session_id == session.id,
            QualityAssessment.assessment_code == "laptop_visual_acuity_quality_v1",
            QualityAssessment.status == "pass",
        )
        .order_by(QualityAssessment.created_at.desc())
        .limit(1)
    )
    if quality is None:
        raise DomainError(
            "QUALITY_VALIDATION_REQUIRED", "A passing quality assessment is required.", 409
        )
    calibration = _latest_calibration(db, session.id)
    if calibration is None or calibration.status != "passed":
        raise DomainError("CALIBRATION_UNAVAILABLE", "A passing calibration is required.", 409)

    outcomes = []
    for eye, run in _latest_eye_runs(db, session).items():
        threshold = threshold_from_reversals(run.adaptive_state)
        if threshold is not None:
            db.add(
                EyeResult(
                    exam_session_id=session.id,
                    test_run_id=run.id,
                    calibration_id=calibration.id,
                    metric_code="visual_acuity_logmar_pilot",
                    laterality=eye,
                    value_numeric=Decimal(str(threshold)),
                    unit="logMAR",
                    method_version=PROTOCOL_METHOD_VERSION,
                    is_valid=True,
                    provenance={
                        "protocol_key": PROTOCOL_KEY,
                        "protocol_version": PROTOCOL_VERSION,
                        "staircase": "2-down/1-up; 0.1 logMAR steps; mean of latest 6 reversals",
                        "trial_count": run.adaptive_state["trial_count"],
                        "quality_assessment_id": str(quality.id),
                        "display_width_source": "user_reported_physical_measurement",
                        "clinical_validation_status": "not_validated",
                        "not_a_refraction_or_prescription": True,
                    },
                )
            )
            outcomes.append(
                {
                    "eye": eye,
                    "kind": "experimental_visual_acuity_threshold",
                    "value": threshold,
                    "unit": "logMAR",
                    "clinical_validation_status": "not_validated",
                }
            )
        elif run.adaptive_state.get("stop_reason") == "below_renderable_range":
            outcomes.append(
                {
                    "eye": eye,
                    "kind": "below_available_display_range",
                    "value": None,
                    "unit": None,
                    "clinical_validation_status": "not_validated",
                }
            )
        else:
            raise DomainError(
                "INSUFFICIENT_EVIDENCE", "A valid result cannot be generated for this eye.", 409
            )

    report_data = {
        "title": "IRIS preliminary vision screening report",
        "disclaimer": (
            "Experimental screening only. Not a diagnosis, comprehensive eye examination, "
            "or spectacle prescription."
        ),
        "is_synthetic": session.is_synthetic,
        "module": session.module,
        "protocol": {"key": PROTOCOL_KEY, "version": PROTOCOL_VERSION},
        "method_version": PROTOCOL_METHOD_VERSION,
        "viewing_distance_mm": calibration.parameters["viewing_distance_mm"],
        "calibration_status": calibration.status,
        "measurement_quality": quality.details.get(
            "measurement_quality", "engineering_checks_passed"
        ),
        "quality_warnings": quality.details.get("warnings", []),
        "clinical_accuracy": "not_validated",
        "environment_source": "user_attestation_not_instrument_measurement",
        "camera_source": "client_reported_relative_movement_only_not_physical_distance",
        "outcomes": outcomes,
        "limitations": [
            "This laptop pilot has not been clinically validated.",
            "Browser reports do not measure panel DPI, luminance, or true physical viewing "
            "distance.",
            "Do not use this report to select or change glasses or contact lenses.",
        ],
    }
    report = ScreeningReport(
        exam_session_id=session.id,
        report_version=REPORT_VERSION,
        is_synthetic=session.is_synthetic,
        report_data=report_data,
    )
    db.add(report)
    transition(session, "COMPLETED")
    session.completed_at = datetime.now(UTC)
    _audit(db, session, principal, "examination.completed")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return ExamActionResponse(
        message="The screening report is ready.", exam=_session_response(db, session)
    )


@router.get("/{exam_id}/report", response_model=ReportResponse)
def get_examination_report(
    exam_id: UUID,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ReportResponse:
    session = _owned(db, exam_id, principal)
    if session.status not in {"COMPLETED", "INCONCLUSIVE"}:
        raise DomainError(
            "REPORT_NOT_READY", "A report is not available for this examination.", 409
        )
    report = db.scalar(select(ScreeningReport).where(ScreeningReport.exam_session_id == session.id))
    if report is None:
        raise DomainError(
            "REPORT_NOT_READY", "A report is not available for this examination.", 404
        )
    response.headers["Cache-Control"] = "no-store"
    return ReportResponse(
        report_id=report.id,
        exam_id=session.id,
        report_version=report.report_version,
        session_status=session.status,
        is_synthetic=report.is_synthetic,
        report=report.report_data,
    )


@router.post("/{exam_id}/cancel", response_model=ExamActionResponse)
def cancel_examination(
    exam_id: UUID,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ExamActionResponse:
    _require_csrf(request, principal, db)
    session = _owned(db, exam_id, principal, lock=True)
    transition(session, "CANCELLED")
    _audit(db, session, principal, "examination.cancelled")
    db.add(
        QualityAssessment(
            exam_session_id=session.id,
            assessment_code="user_cancelled_or_interrupted",
            status="incomplete",
            details={"reason": "user_cancelled", "numeric_result_generated": False},
        )
    )
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return ExamActionResponse(
        message="Examination cancelled without generating a result.",
        exam=_session_response(db, session),
    )
