# ruff: noqa: E501  (user-facing copy and an HTML template keep their natural line length)
"""Guided multi-test vision assessment: one consent and calibration, several modules.

Acuity keeps its proven engine in modules/examination; the assessment creates a
calibrated child examination for it and the browser drives it through the existing
/examinations endpoints. Colour vision, contrast sensitivity and astigmatism run through
the protocol registry in this package. The unified result is scored here from stored
responses only.
"""

from __future__ import annotations

from datetime import UTC, datetime
from html import escape
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Request, Response
from fastapi.responses import HTMLResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from iris_api.core.config import get_settings
from iris_api.core.errors import DomainError
from iris_api.database.models import (
    Assessment,
    AuditLog,
    Consent,
    DeviceCalibration,
    ExamProtocol,
    ExamSession,
    EyeResult,
    ScreeningReport,
    TestResponse,
    TestRun,
)
from iris_api.database.session import get_db
from iris_api.modules.assessment.protocols import (
    ACUITY_MODULES,
    ALL_MODULES,
    DEFAULT_MODULES,
    PROTOCOLS,
)
from iris_api.modules.assessment.results import (
    MODULE_TITLES,
    RESULT_VERSION,
    acuity_outcomes,
    build_result,
    summary_for_list,
)
from iris_api.modules.assessment.schemas import (
    AnswerRequest,
    AnswerResponse,
    AssessmentAction,
    AssessmentCalibrationRequest,
    AssessmentConsentRequest,
    AssessmentCreateRequest,
    AssessmentListItem,
    AssessmentListResponse,
    AssessmentResponse,
    AssessmentResultResponse,
    CalibrationOutcome,
    ItemResponse,
    ModuleState,
)
from iris_api.modules.auth.dependencies import require_principal
from iris_api.modules.auth.security import Principal, ensure_allowed_origin, ensure_csrf
from iris_api.modules.calibration.evaluation import evaluate_calibration
from iris_api.modules.examination.protocol import PROTOCOL_KEY as ACUITY_PROTOCOL_KEY
from iris_api.modules.examination.protocol import PROTOCOL_VERSION as ACUITY_PROTOCOL_VERSION
from iris_api.modules.examination.state_machine import transition

router = APIRouter(prefix="/assessments", tags=["assessments"])
DbSession = Annotated[Session, Depends(get_db)]
CurrentPrincipal = Annotated[Principal, Depends(require_principal)]
TERMINAL = {"COMPLETED", "INCONCLUSIVE", "CANCELLED", "SKIPPED"}


# ---------------------------------------------------------------- helpers


def _csrf(request: Request, principal: Principal, db: Session) -> None:
    ensure_allowed_origin(request, get_settings())
    ensure_csrf(request, principal, db, datetime.now(UTC))


def _owner_filter(principal: Principal):
    if principal.kind == "user":
        return Assessment.user_id == principal.user_id
    return Assessment.guest_session_id == principal.guest_session_id


def _owned(
    db: Session, assessment_id: UUID, principal: Principal, *, lock: bool = False
) -> Assessment:
    statement = select(Assessment).where(Assessment.id == assessment_id, _owner_filter(principal))
    if lock:
        statement = statement.with_for_update()
    assessment = db.scalar(statement)
    if assessment is None:
        raise DomainError("RESOURCE_NOT_FOUND", "The requested resource was not found.", 404)
    return assessment


def _children(db: Session, assessment: Assessment) -> dict[str, ExamSession]:
    rows = db.scalars(select(ExamSession).where(ExamSession.assessment_id == assessment.id)).all()
    return {row.module: row for row in rows}


def _protocol_row(db: Session, key: str, version: int) -> ExamProtocol:
    row = db.scalar(
        select(ExamProtocol).where(
            ExamProtocol.protocol_key == key,
            ExamProtocol.version == version,
            ExamProtocol.status == "active",
        )
    )
    if row is None:
        raise DomainError("PROTOCOL_UNAVAILABLE", f"Protocol {key} is not enabled.", 503)
    return row


def _latest_run(
    db: Session, exam: ExamSession, eye: str | None, *, lock: bool = False
) -> TestRun | None:
    if eye is None:
        return None
    statement = (
        select(TestRun)
        .where(TestRun.exam_session_id == exam.id, TestRun.test_code == f"{exam.module}_{eye}")
        .order_by(TestRun.sequence_number.desc())
        .limit(1)
    )
    if lock:
        statement = statement.with_for_update()
    return db.scalar(statement)


def _module_state(db: Session, module: str, exam: ExamSession | None) -> ModuleState:
    engine = "examination" if module in ACUITY_MODULES else "assessment"
    lateralities = (
        ["right", "left"] if module in ACUITY_MODULES else list(PROTOCOLS[module].lateralities)
    )
    step, total = 0, None
    if exam is not None and exam.current_eye:
        run = _latest_run(db, exam, exam.current_eye)
        if run is not None:
            step = int(
                run.adaptive_state.get("item_count", run.adaptive_state.get("trial_count", 0))
            )
            if module == "colour_vision":
                total = 14
            elif module == "astigmatism":
                total = 2
            elif module in {"amsler_grid", "eye_alignment", "red_reflex"}:
                total = 1
    capabilities = dict(exam.device_capabilities or {}) if exam is not None else {}
    return ModuleState(
        module=module,
        title=MODULE_TITLES.get(module, module),
        exam_id=exam.id if exam else None,
        status=exam.status if exam else "PENDING",
        current_eye=exam.current_eye if exam else None,
        lateralities=lateralities,
        engine=engine,
        step=step,
        total_steps=total,
        viewing_distance_mm=capabilities.get("viewing_distance_mm"),
        mirror=bool(capabilities.get("mirror", False)),
    )


def _current_module(modules: list[ModuleState]) -> str | None:
    for state in modules:
        if state.status not in TERMINAL:
            return state.module
    return None


def _response(db: Session, assessment: Assessment) -> AssessmentResponse:
    children = _children(db, assessment)
    states = [_module_state(db, module, children.get(module)) for module in assessment.modules]
    acuity = _protocol_row(db, ACUITY_PROTOCOL_KEY, ACUITY_PROTOCOL_VERSION)
    return AssessmentResponse(
        id=assessment.id,
        status=assessment.status,
        device_class=assessment.device_class,
        calibration_status=assessment.calibration_status,
        configuration_fingerprint=assessment.configuration_fingerprint,
        consent_copy=str(acuity.definition.get("consent_copy", "")),
        modules=states,
        current_module=_current_module(states)
        if assessment.status in {"CALIBRATED", "IN_PROGRESS"}
        else None,
        started_at=assessment.started_at,
        completed_at=assessment.completed_at,
        created_at=assessment.created_at,
    )


def _audit(db: Session, assessment: Assessment, principal: Principal, code: str) -> None:
    db.add(
        AuditLog(
            actor_user_id=principal.user_id,
            guest_session_id=principal.guest_session_id,
            event_code=code,
            subject_type="assessment",
            subject_id=assessment.id,
        )
    )


def _protocol_child(db: Session, assessment: Assessment, module: str) -> ExamSession:
    exam = _children(db, assessment).get(module)
    if exam is None:
        raise DomainError("MODULE_UNAVAILABLE", "This module is not part of the assessment.", 404)
    if module in ACUITY_MODULES:
        raise DomainError(
            "USE_EXAMINATION_ENDPOINTS",
            "Visual acuity runs through the /examinations endpoints for its child examination.",
            409,
        )
    exam = db.scalar(select(ExamSession).where(ExamSession.id == exam.id).with_for_update())
    assert exam is not None
    return exam


def _calibration_params(db: Session, exam: ExamSession) -> dict[str, Any]:
    calibration = db.scalar(
        select(DeviceCalibration)
        .where(DeviceCalibration.exam_session_id == exam.id)
        .order_by(DeviceCalibration.created_at.desc())
        .limit(1)
    )
    if calibration is None or calibration.status != "passed":
        raise DomainError("CALIBRATION_UNAVAILABLE", "A passing calibration is required.", 409)
    return calibration.parameters


def _require_fingerprint(assessment: Assessment, supplied: str) -> None:
    if not assessment.configuration_fingerprint or supplied != assessment.configuration_fingerprint:
        raise DomainError(
            "RECALIBRATION_REQUIRED", "The display configuration changed after calibration.", 409
        )


def _new_run(db: Session, exam: ExamSession, eye: str, state: dict[str, Any]) -> TestRun:
    code = f"{exam.module}_{eye}"
    sequence = (
        db.scalar(
            select(func.max(TestRun.sequence_number)).where(
                TestRun.exam_session_id == exam.id, TestRun.test_code == code
            )
        )
        or 0
    )
    run = TestRun(
        exam_session_id=exam.id,
        test_code=code,
        sequence_number=sequence + 1,
        status="in_progress",
        started_at=datetime.now(UTC),
        adaptive_state=state,
    )
    db.add(run)
    db.flush()
    return run


# ---------------------------------------------------------------- lifecycle


@router.post("", response_model=AssessmentAction, status_code=201)
def create_assessment(
    payload: AssessmentCreateRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> AssessmentAction:
    _csrf(request, principal, db)
    if principal.is_demo:
        raise DomainError(
            "DEMO_ACCOUNT_SCREENING_DISABLED",
            "The shared demo account cannot store personal screening data. "
            "Create your own account or continue as a guest.",
            403,
        )
    modules = list(dict.fromkeys(payload.modules or DEFAULT_MODULES))
    # Keep the canonical order so the person moves back once (distance first) and
    # then stays at the near position for everything else.
    modules.sort(key=lambda m: ALL_MODULES.index(m) if m in ALL_MODULES else 99)
    if any(module not in ALL_MODULES for module in modules):
        raise DomainError(
            "UNSUPPORTED_EXAMINATION_MODULE", "A requested module is unavailable.", 422
        )
    # Confirm every protocol is enabled before creating anything.
    _protocol_row(db, ACUITY_PROTOCOL_KEY, ACUITY_PROTOCOL_VERSION)
    for module in modules:
        if module in PROTOCOLS:
            _protocol_row(db, PROTOCOLS[module].key, PROTOCOLS[module].version)
    assessment = Assessment(
        user_id=principal.user_id,
        guest_session_id=principal.guest_session_id,
        status="CREATED",
        modules=modules,
        device_class=payload.device_class,
    )
    db.add(assessment)
    db.flush()
    _audit(db, assessment, principal, "assessment.created")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return AssessmentAction(message="Assessment created.", assessment=_response(db, assessment))


@router.get("", response_model=AssessmentListResponse)
def list_assessments(
    response: Response, db: DbSession, principal: CurrentPrincipal
) -> AssessmentListResponse:
    rows = db.scalars(
        select(Assessment)
        .where(_owner_filter(principal))
        .order_by(Assessment.created_at.desc())
        .limit(100)
    ).all()
    items = [
        AssessmentListItem(
            id=row.id,
            status=row.status,
            created_at=row.created_at,
            completed_at=row.completed_at,
            modules=list(row.modules),
            summary=summary_for_list(row.result, row.status),
        )
        for row in rows
    ]
    in_progress = next(
        (
            item
            for item in items
            if item.status in {"CREATED", "CONSENTED", "CALIBRATED", "IN_PROGRESS"}
        ),
        None,
    )
    response.headers["Cache-Control"] = "no-store"
    return AssessmentListResponse(items=items, total=len(items), in_progress=in_progress)


@router.get("/{assessment_id}", response_model=AssessmentResponse)
def get_assessment(
    assessment_id: UUID, response: Response, db: DbSession, principal: CurrentPrincipal
) -> AssessmentResponse:
    assessment = _owned(db, assessment_id, principal)
    response.headers["Cache-Control"] = "no-store"
    return _response(db, assessment)


@router.post("/{assessment_id}/consent", response_model=AssessmentAction)
def record_consent(
    assessment_id: UUID,
    payload: AssessmentConsentRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> AssessmentAction:
    _csrf(request, principal, db)
    assessment = _owned(db, assessment_id, principal, lock=True)
    if assessment.status != "CREATED":
        raise DomainError("INVALID_ASSESSMENT_STATE", "Consent can only be recorded once.", 409)
    if not payload.accepted:
        assessment.status = "CANCELLED"
        db.commit()
        raise DomainError(
            "CONSENT_REQUIRED", "Consent was declined; the assessment was cancelled.", 403
        )
    consent = Consent(
        user_id=assessment.user_id,
        guest_session_id=assessment.guest_session_id,
        consent_code="vision-screening",
        consent_version=payload.consent_version,
    )
    db.add(consent)
    db.flush()
    assessment.consent_id = consent.id
    assessment.status = "CONSENTED"
    _audit(db, assessment, principal, "assessment.consent_recorded")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return AssessmentAction(message="Consent recorded.", assessment=_response(db, assessment))


@router.post("/{assessment_id}/calibrate", response_model=CalibrationOutcome)
def calibrate(
    assessment_id: UUID,
    payload: AssessmentCalibrationRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> CalibrationOutcome:
    _csrf(request, principal, db)
    assessment = _owned(db, assessment_id, principal, lock=True)
    if assessment.status not in {"CONSENTED", "CALIBRATED"}:
        raise DomainError(
            "INVALID_ASSESSMENT_STATE", "Calibration is not permitted at this stage.", 409
        )
    # Each acuity module runs at its own viewing distance (near 40 cm; distance
    # 1.5-6 m, optionally via a mirror), so each is evaluated separately against
    # the same display measurement. Non-acuity modules inherit the near evaluation.
    acuity_modules = [m for m in assessment.modules if m in ACUITY_MODULES] or [
        "near_visual_acuity"
    ]
    if (
        "distance_visual_acuity" in assessment.modules
        and payload.distance_viewing_distance_mm is None
    ):
        raise DomainError(
            "DISTANCE_REQUIRED",
            "Enter the viewing distance for the distance acuity test.",
            422,
        )
    evaluations = {m: evaluate_calibration(m, payload) for m in acuity_modules}
    primary_module = (
        "near_visual_acuity" if "near_visual_acuity" in evaluations else acuity_modules[0]
    )
    evaluation = evaluations[primary_module]
    reasons: list[str] = []
    for module, module_evaluation in evaluations.items():
        for reason in module_evaluation.reasons:
            tagged = reason if len(evaluations) == 1 else f"{module}:{reason}"
            if tagged not in reasons:
                reasons.append(tagged)
    status = "passed" if not reasons else "failed"
    if any("display_cannot_render" in r or "resolution" in r for r in reasons):
        status = "unsupported"
    warnings = [] if payload.camera_access_granted else ["position_not_monitored"]
    if payload.mirror and "distance_visual_acuity" in assessment.modules:
        warnings.append("mirror_path_user_measured")
    assessment.calibration_status = status
    assessment.calibration = {
        **evaluation.parameters,
        "fingerprint": evaluation.fingerprint,
        "reasons": reasons,
        "per_module": {
            m: {
                "viewing_distance_mm": e.parameters.get("viewing_distance_mm"),
                "mirror": e.parameters.get("mirror", False),
                "minimum_renderable_logmar": e.minimum_logmar,
                "reasons": list(e.reasons),
            }
            for m, e in evaluations.items()
        },
    }
    assessment.configuration_fingerprint = evaluation.fingerprint if status == "passed" else None
    if status == "passed":
        # Replace any earlier children so a recalibration starts the modules fresh.
        for child in _children(db, assessment).values():
            if child.status not in TERMINAL:
                child.status = "CANCELLED"
        for module in assessment.modules:
            if module in ACUITY_MODULES:
                protocol = _protocol_row(db, ACUITY_PROTOCOL_KEY, ACUITY_PROTOCOL_VERSION)
                module_evaluation = evaluations[module]
            else:
                protocol = _protocol_row(db, PROTOCOLS[module].key, PROTOCOLS[module].version)
                module_evaluation = evaluation
            child = ExamSession(
                user_id=assessment.user_id,
                guest_session_id=assessment.guest_session_id,
                protocol_id=protocol.id,
                assessment_id=assessment.id,
                consent_id=assessment.consent_id,
                status="READY",
                module=module,
                device_class=assessment.device_class,
                device_capabilities={
                    "calibration_fingerprint": evaluation.fingerprint,
                    "screen_css_width": payload.screen_css_width,
                    "screen_css_height": payload.screen_css_height,
                    "device_pixel_ratio": payload.device_pixel_ratio,
                    "viewing_distance_mm": module_evaluation.parameters.get("viewing_distance_mm"),
                    "mirror": module_evaluation.parameters.get("mirror", False),
                },
                configuration_fingerprint=evaluation.fingerprint,
            )
            db.add(child)
            db.flush()
            db.add(
                DeviceCalibration(
                    exam_session_id=child.id,
                    calibration_code="laptop-display-manual",
                    calibration_version="laptop-display-manual-v1",
                    status="passed",
                    parameters=module_evaluation.parameters,
                )
            )
        assessment.status = "CALIBRATED"
    _audit(db, assessment, principal, "assessment.calibrated")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return CalibrationOutcome(
        status=status,
        reasons=reasons,
        warnings=warnings,
        mm_per_css_px=evaluation.parameters.get("mm_per_css_px"),
        minimum_renderable_logmar=evaluation.minimum_logmar,
        device_configuration_fingerprint=evaluation.fingerprint if status == "passed" else None,
        assessment=_response(db, assessment),
    )


# ---------------------------------------------------------------- protocol modules


@router.post("/{assessment_id}/modules/{module}/start", response_model=AssessmentAction)
def start_module(
    assessment_id: UUID,
    module: str,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> AssessmentAction:
    _csrf(request, principal, db)
    assessment = _owned(db, assessment_id, principal, lock=True)
    if assessment.status not in {"CALIBRATED", "IN_PROGRESS"}:
        raise DomainError("INVALID_ASSESSMENT_STATE", "Calibrate before starting a module.", 409)
    exam = _protocol_child(db, assessment, module)
    if exam.status != "READY":
        raise DomainError("INVALID_EXAMINATION_STATE", f"This module is {exam.status}.", 409)
    protocol = PROTOCOLS[module]
    eye = protocol.lateralities[0]
    transition(exam, "TESTING_BOTH_EYES" if eye == "both" else "TESTING_RIGHT_EYE")
    exam.current_eye = eye
    exam.started_at = datetime.now(UTC)
    _new_run(db, exam, eye, protocol.initial_state(_calibration_params(db, exam)))
    if assessment.status == "CALIBRATED":
        assessment.status = "IN_PROGRESS"
        assessment.started_at = assessment.started_at or datetime.now(UTC)
    _audit(db, assessment, principal, f"assessment.{module}.started")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return AssessmentAction(
        message=f"{protocol.title} started.", assessment=_response(db, assessment)
    )


@router.get("/{assessment_id}/modules/{module}/next-item", response_model=ItemResponse)
def next_item(
    assessment_id: UUID,
    module: str,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
    fingerprint: Annotated[str, Header(alias="X-IRIS-Device-Fingerprint")],
) -> ItemResponse:
    assessment = _owned(db, assessment_id, principal)
    _require_fingerprint(assessment, fingerprint)
    exam = _protocol_child(db, assessment, module)
    if exam.current_eye is None or exam.status not in {
        "TESTING_RIGHT_EYE",
        "TESTING_LEFT_EYE",
        "TESTING_BOTH_EYES",
    }:
        raise DomainError("INVALID_EXAMINATION_STATE", "This module is not accepting answers.", 409)
    run = _latest_run(db, exam, exam.current_eye)
    if run is None or run.status != "in_progress":
        raise DomainError("TEST_RUN_UNAVAILABLE", "The current stage is incomplete.", 409)
    protocol = PROTOCOLS[module]
    item = protocol.next_item(
        exam.id, exam.current_eye, run.adaptive_state, _calibration_params(db, exam)
    )
    response.headers["Cache-Control"] = "no-store"
    return ItemResponse(
        module=module,
        eye=exam.current_eye,
        method_version=protocol.method_version,
        **{k: v for k, v in item.items() if k != "is_practice"},
    )


@router.post("/{assessment_id}/modules/{module}/responses", response_model=AnswerResponse)
def answer_item(
    assessment_id: UUID,
    module: str,
    payload: AnswerRequest,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> AnswerResponse:
    _csrf(request, principal, db)
    assessment = _owned(db, assessment_id, principal, lock=True)
    _require_fingerprint(assessment, payload.device_configuration_fingerprint)
    exam = _protocol_child(db, assessment, module)
    if exam.current_eye is None or exam.status not in {
        "TESTING_RIGHT_EYE",
        "TESTING_LEFT_EYE",
        "TESTING_BOTH_EYES",
    }:
        raise DomainError("INVALID_EXAMINATION_STATE", "This module is not accepting answers.", 409)
    run = _latest_run(db, exam, exam.current_eye, lock=True)
    if run is None or run.status != "in_progress":
        raise DomainError("TEST_RUN_UNAVAILABLE", "The current stage is incomplete.", 409)
    protocol = PROTOCOLS[module]
    state = run.adaptive_state
    expected = f"item-{int(state['item_count']) + 1:04d}"
    if payload.item_id != expected:
        raise DomainError(
            "OUT_OF_ORDER_TEST_RESPONSE", "The answer does not match the pending item.", 409
        )
    if db.scalar(
        select(TestResponse).where(
            TestResponse.test_run_id == run.id, TestResponse.item_code == expected
        )
    ):
        raise DomainError("DUPLICATE_TEST_RESPONSE", "This item has already been answered.", 409)
    try:
        verdict = protocol.verify(
            exam.id, exam.current_eye, state, _calibration_params(db, exam), payload.answer
        )
    except ValueError as error:
        raise DomainError("INVALID_TEST_RESPONSE", str(error), 422) from error
    db.add(
        TestResponse(test_run_id=run.id, item_code=expected, response_value=verdict.response_value)
    )
    run.adaptive_state = verdict.next_state
    message = "Answer recorded."
    if protocol.is_finished(verdict.next_state):
        run.status = "completed"
        run.completed_at = datetime.now(UTC)
        index = protocol.lateralities.index(exam.current_eye)
        remaining = list(protocol.lateralities[index + 1 :])
        if remaining:
            exam.current_eye = remaining[0]
            transition(exam, "TESTING_LEFT_EYE")
            _new_run(
                db, exam, exam.current_eye, protocol.initial_state(_calibration_params(db, exam))
            )
            message = "Right eye finished. Cover the right eye and continue with the left."
        else:
            exam.current_eye = None
            transition(exam, "COMPLETED")
            exam.completed_at = datetime.now(UTC)
            message = f"{protocol.title} finished."
    following: ItemResponse | None = None
    if not protocol.is_finished(verdict.next_state):
        item = protocol.next_item(
            exam.id, exam.current_eye, verdict.next_state, _calibration_params(db, exam)
        )
        following = ItemResponse(
            module=module,
            eye=exam.current_eye,
            method_version=protocol.method_version,
            **{k: v for k, v in item.items() if k != "is_practice"},
        )
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return AnswerResponse(
        message=message,
        is_correct=verdict.is_correct,
        module_status=exam.status,
        current_eye=exam.current_eye,
        assessment=None if following is not None else _response(db, assessment),
        next_item=following,
    )


@router.post("/{assessment_id}/modules/{module}/skip", response_model=AssessmentAction)
def skip_module(
    assessment_id: UUID,
    module: str,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> AssessmentAction:
    _csrf(request, principal, db)
    assessment = _owned(db, assessment_id, principal, lock=True)
    if assessment.status not in {"CALIBRATED", "IN_PROGRESS"}:
        raise DomainError("INVALID_ASSESSMENT_STATE", "Nothing to skip at this stage.", 409)
    children = _children(db, assessment)
    exam = children.get(module)
    if exam is None:
        raise DomainError("MODULE_UNAVAILABLE", "This module is not part of the assessment.", 404)
    exam = db.scalar(select(ExamSession).where(ExamSession.id == exam.id).with_for_update())
    assert exam is not None
    if exam.status in TERMINAL:
        raise DomainError(
            "INVALID_EXAMINATION_STATE", f"This module is already {exam.status}.", 409
        )
    if module in ACUITY_MODULES:
        # The acuity engine has no SKIPPED state of its own; cancel it and mark the module skipped.
        exam.status = "SKIPPED"
    else:
        transition(exam, "SKIPPED")
    exam.current_eye = None
    exam.completed_at = datetime.now(UTC)
    if assessment.status == "CALIBRATED":
        assessment.status = "IN_PROGRESS"
    _audit(db, assessment, principal, f"assessment.{module}.skipped")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return AssessmentAction(message="Module skipped.", assessment=_response(db, assessment))


# ---------------------------------------------------------------- completion and results


def _module_result(db: Session, module: str, exam: ExamSession) -> dict[str, Any]:
    if module in ACUITY_MODULES:
        report = db.scalar(
            select(ScreeningReport).where(ScreeningReport.exam_session_id == exam.id)
        )
        status = (
            "completed"
            if exam.status == "COMPLETED"
            else "inconclusive"
            if exam.status == "INCONCLUSIVE"
            else "skipped"
        )
        protocol_def = db.get(ExamProtocol, exam.protocol_id)
        return {
            "module": module,
            "status": status,
            "exam_id": str(exam.id),
            "outcomes": acuity_outcomes(report.report_data if report else None, exam.status)
            if status != "skipped"
            else [],
            "limitations": list(
                (protocol_def.definition if protocol_def else {}).get("limitations", [])
            )[:3],
            "report_id": str(report.id) if report else None,
        }
    protocol = PROTOCOLS[module]
    status = "completed" if exam.status == "COMPLETED" else "skipped"
    outcomes = []
    if status == "completed":
        for eye in protocol.lateralities:
            run = _latest_run(db, exam, eye)
            rows = (
                db.scalars(
                    select(TestResponse)
                    .where(TestResponse.test_run_id == run.id)
                    .order_by(TestResponse.created_at)
                ).all()
                if run
                else []
            )
            state = run.adaptive_state if run else protocol.initial_state({})
            outcomes.append(
                protocol.outcome(eye, state, [row.response_value for row in rows]).as_dict()
            )
            if run is not None:
                outcome = outcomes[-1]
                if outcome["value"] is not None:
                    db.add(
                        EyeResult(
                            exam_session_id=exam.id,
                            test_run_id=run.id,
                            metric_code=f"{module}_{outcome['kind']}",
                            laterality=eye,
                            value_numeric=outcome["value"],
                            value_label=outcome["label"][:120],
                            unit=outcome["unit"],
                            method_version=protocol.method_version,
                            is_valid=outcome["reliability"] != "insufficient",
                            provenance={
                                "protocol_key": protocol.key,
                                "protocol_version": protocol.version,
                                "clinical_validation_status": "not_validated",
                            },
                        )
                    )
    return {
        "module": module,
        "status": status,
        "exam_id": str(exam.id),
        "outcomes": outcomes,
        "limitations": protocol.definition()["limitations"],
    }


@router.post("/{assessment_id}/complete", response_model=AssessmentResultResponse)
def complete_assessment(
    assessment_id: UUID,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> AssessmentResultResponse:
    _csrf(request, principal, db)
    assessment = _owned(db, assessment_id, principal, lock=True)
    if assessment.status == "COMPLETED":
        return AssessmentResultResponse(
            assessment_id=assessment.id,
            status=assessment.status,
            result_version=assessment.result_version,
            result=assessment.result,
        )
    if assessment.status not in {"CALIBRATED", "IN_PROGRESS"}:
        raise DomainError(
            "INVALID_ASSESSMENT_STATE", "The assessment cannot be completed from this stage.", 409
        )
    children = _children(db, assessment)
    pending = [
        m
        for m in assessment.modules
        if children.get(m) is None or children[m].status not in TERMINAL
    ]
    if pending:
        raise DomainError(
            "MODULES_PENDING",
            "Finish or skip every module first: "
            + ", ".join(MODULE_TITLES.get(m, m) for m in pending),
            409,
        )
    modules = [_module_result(db, module, children[module]) for module in assessment.modules]
    if all(m["status"] == "skipped" for m in modules):
        raise DomainError(
            "NO_MODULES_COMPLETED", "Every module was skipped; there is nothing to report.", 409
        )
    assessment.result = build_result(
        assessment_id=str(assessment.id),
        calibration=assessment.calibration,
        calibration_status=assessment.calibration_status,
        modules=modules,
    )
    assessment.result_version = RESULT_VERSION
    assessment.status = "COMPLETED"
    assessment.completed_at = datetime.now(UTC)
    _audit(db, assessment, principal, "assessment.completed")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return AssessmentResultResponse(
        assessment_id=assessment.id,
        status=assessment.status,
        result_version=assessment.result_version,
        result=assessment.result,
    )


@router.get("/{assessment_id}/result", response_model=AssessmentResultResponse)
def get_result(
    assessment_id: UUID, response: Response, db: DbSession, principal: CurrentPrincipal
) -> AssessmentResultResponse:
    assessment = _owned(db, assessment_id, principal)
    if assessment.status != "COMPLETED":
        raise DomainError("REPORT_NOT_READY", "This assessment has no result yet.", 409)
    response.headers["Cache-Control"] = "no-store"
    return AssessmentResultResponse(
        assessment_id=assessment.id,
        status=assessment.status,
        result_version=assessment.result_version,
        result=assessment.result,
    )


@router.post("/{assessment_id}/cancel", response_model=AssessmentAction)
def cancel_assessment(
    assessment_id: UUID,
    request: Request,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> AssessmentAction:
    _csrf(request, principal, db)
    assessment = _owned(db, assessment_id, principal, lock=True)
    if assessment.status in {"COMPLETED", "CANCELLED", "EXPIRED"}:
        raise DomainError(
            "INVALID_ASSESSMENT_STATE", f"The assessment is already {assessment.status}.", 409
        )
    for child in _children(db, assessment).values():
        if child.status not in TERMINAL:
            child.status = "CANCELLED"
            child.current_eye = None
    assessment.status = "CANCELLED"
    _audit(db, assessment, principal, "assessment.cancelled")
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return AssessmentAction(message="Assessment cancelled.", assessment=_response(db, assessment))


@router.get("/{assessment_id}/result/download", response_class=HTMLResponse)
def download_result(
    assessment_id: UUID, db: DbSession, principal: CurrentPrincipal
) -> HTMLResponse:
    assessment = _owned(db, assessment_id, principal)
    if assessment.status != "COMPLETED":
        raise DomainError("REPORT_NOT_READY", "This assessment has no result yet.", 409)
    html = _result_html(assessment.result, principal.username)
    return HTMLResponse(
        html,
        headers={
            "Cache-Control": "no-store",
            "Content-Disposition": f'inline; filename="iris-screening-{assessment.id}.html"',
        },
    )


def _result_html(result: dict[str, Any], username: str | None) -> str:
    e = lambda value: escape(str(value))  # noqa: E731
    module_blocks = []
    for module in result.get("modules", []):
        rows = (
            "".join(
                f"<tr><th scope='row'>{e(o['eye']).title()} eye</th><td>{e(o['label'])}</td>"
                f"<td>{e(o['reliability'])}</td></tr>"
                for o in module.get("outcomes", [])
            )
            or f"<tr><td colspan='3'>{e(module['status']).title()}</td></tr>"
        )
        module_blocks.append(
            f"<section><h2>{e(module['title'])}</h2><table><tbody>{rows}</tbody></table></section>"
        )
    flags = (
        "".join(f"<li>{e(f['text'])}</li>" for f in result.get("flags", []))
        or "<li>No screening flags were raised.</li>"
    )
    recs = "".join(
        f"<li><strong>{e(r['urgency']).replace('_', ' ')}:</strong> {e(r['text'])}</li>"
        for r in result.get("recommendations", [])
    )
    limits = "".join(f"<li>{e(item)}</li>" for item in result.get("limitations", []))
    notes = "".join(f"<li>{e(n)}</li>" for n in result.get("reliability", {}).get("notes", []))
    calibration = result.get("calibration", {})
    styles = (
        "body{margin:0;padding:40px;background:#f8fafc;color:#202b46;font:15px/1.6 Inter,Arial,sans-serif}"
        "main{max-width:820px;margin:auto;padding:clamp(24px,6vw,56px);background:#fff;border:1px solid #d8dfec;border-radius:20px}"
        "h1{font:600 clamp(26px,5vw,40px)/1.1 Manrope,Arial,sans-serif;letter-spacing:-.03em;margin:.2em 0}"
        ".label{color:#3559c7;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}"
        ".notice{padding:14px 16px;border:1px solid #d8dfec;border-radius:12px;background:#f1f4fa}"
        "table{width:100%;border-collapse:collapse;margin:12px 0 24px}th,td{padding:10px;border-bottom:1px solid #d8dfec;text-align:left;vertical-align:top}"
        "h2{margin:28px 0 6px;font-size:18px}.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin:18px 0}"
        ".meta div{padding:12px;border:1px solid #d8dfec;border-radius:12px}.meta b{display:block;font-size:12px;color:#586780}"
        "footer{color:#586780;font-size:13px;margin-top:28px}@media print{body{padding:0;background:#fff}main{border:0;border-radius:0;max-width:none}}"
    )
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(result.get("title", "IRIS vision screening summary"))}</title><style>{styles}</style></head><body><main>
<p class="label">IRIS / preliminary vision screening</p><h1>{e(result.get("title", "IRIS vision screening summary"))}</h1>
<p class="notice">{e(result.get("disclaimer", ""))}</p>
<div class="meta"><div><b>Prepared for</b>{e(username or "Guest session")}</div><div><b>Generated</b>{e(result.get("generated_at", ""))}</div>
<div><b>Overall reliability</b>{e(result.get("reliability", {}).get("overall", "unknown"))}</div>
<div><b>Calibration</b>{e(calibration.get("status", "unknown"))} · {e(calibration.get("viewing_distance_mm", "?"))} mm · camera {e(calibration.get("position_monitoring", "unknown")).replace("_", " ")}</div></div>
<h2>Flags</h2><ul>{flags}</ul>
{"".join(module_blocks)}
<h2>Reliability notes</h2><ul>{notes or "<li>No reliability concerns were recorded.</li>"}</ul>
<h2>Recommendations</h2><ul>{recs}</ul>
<h2>Limitations</h2><ul>{limits}</ul>
<footer>Clinical accuracy has not been validated. Do not use this report to select or change glasses or contact lenses.</footer>
</main></body></html>"""
