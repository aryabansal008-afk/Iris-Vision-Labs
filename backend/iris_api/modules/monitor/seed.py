from datetime import UTC, datetime
from uuid import UUID, uuid5

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from iris_api.core.config import Settings
from iris_api.database.models import (
    ExamProtocol,
    ExamSession,
    ScreeningReport,
    User,
    UserPreference,
)

DEMO_HISTORY_NAMESPACE = UUID("6fa97a50-35b9-4cd6-b577-1d98e4b4c1ab")

SAMPLE_EVENTS = (
    (
        "calibration-example",
        datetime(2026, 9, 10, 9, tzinfo=UTC),
        "near_visual_acuity",
        "Calibration conditions were not supported",
    ),
    (
        "evidence-example",
        datetime(2026, 10, 8, 10, tzinfo=UTC),
        "near_visual_acuity",
        "Response evidence was insufficient",
    ),
    (
        "interruption-example",
        datetime(2026, 11, 12, 11, tzinfo=UTC),
        "distance_visual_acuity",
        "The example session was interrupted",
    ),
)


def seed_demo_history(db: Session, settings: Settings) -> tuple[UUID, int]:
    demo = db.scalar(
        select(User).where(
            User.username_normalized == settings.demo_username.strip().casefold(),
            User.is_demo.is_(True),
            User.is_active.is_(True),
        )
    )
    registered_count = db.scalar(select(func.count()).select_from(User)) or 0
    if demo is None or registered_count != 1:
        raise RuntimeError("Expected exactly the configured registered demo account")
    protocol = db.scalar(
        select(ExamProtocol).where(
            ExamProtocol.protocol_key == "iris_va_laptop_pilot",
            ExamProtocol.version == 1,
            ExamProtocol.status == "active",
        )
    )
    if protocol is None:
        raise RuntimeError("The active laptop pilot protocol is unavailable")
    preference = db.get(UserPreference, demo.id)
    if preference is None:
        db.add(
            UserPreference(user_id=demo.id, locale="en", accessibility_preferences={"enabled": []})
        )

    for key, created_at, module, label in SAMPLE_EVENTS:
        exam_id = uuid5(DEMO_HISTORY_NAMESPACE, key)
        session = db.get(ExamSession, exam_id)
        if session is None:
            session = ExamSession(
                id=exam_id,
                user_id=demo.id,
                guest_session_id=None,
                protocol_id=protocol.id,
                consent_id=None,
                status="INCONCLUSIVE",
                module=module,
                current_eye=None,
                is_synthetic=True,
                device_class="laptop",
                device_capabilities={"synthetic_demo_scenario": key},
                started_at=created_at,
                completed_at=created_at,
                created_at=created_at,
                updated_at=created_at,
            )
            db.add(session)
            db.flush()
        elif (
            session.user_id != demo.id
            or not session.is_synthetic
            or session.status != "INCONCLUSIVE"
        ):
            raise RuntimeError("Refusing to overwrite a non-synthetic demo history record")

        report = db.scalar(
            select(ScreeningReport).where(ScreeningReport.exam_session_id == exam_id)
        )
        if report is None:
            db.add(
                ScreeningReport(
                    exam_session_id=exam_id,
                    report_version="iris-screening-report-v1",
                    is_synthetic=True,
                    generated_at=created_at,
                    created_at=created_at,
                    report_data={
                        "title": "IRIS synthetic demonstration record",
                        "demo_event_label": f"Synthetic example · {label}",
                        "disclaimer": (
                            "This is a synthetic workflow example, not a real examination "
                            "or measurement. "
                            "No numeric eye result was generated."
                        ),
                        "is_synthetic": True,
                        "module": module,
                        "protocol": {"key": "iris_va_laptop_pilot", "version": 1},
                        "method_version": "iris-va-staircase-v1",
                        "session_status": "INCONCLUSIVE",
                        "measurement_quality": "insufficient",
                        "clinical_accuracy": "not_validated",
                        "synthetic_scenario": key,
                        "outcomes": [
                            {
                                "eye": eye,
                                "kind": "no_numeric_result",
                                "display_label": "No numeric result",
                                "value": None,
                                "unit": None,
                                "clinical_validation_status": "not_validated",
                            }
                            for eye in ("right", "left")
                        ],
                        "limitations": [
                            "Synthetic workflow scenario; not a real examination.",
                            "No visual acuity or refractive measurement is present.",
                            "IRIS is not clinically validated and does not generate prescriptions.",
                        ],
                    },
                )
            )
        elif (
            not report.is_synthetic
            or any(
                isinstance(item, dict)
                and isinstance(item.get("value"), int | float)
                and not isinstance(item.get("value"), bool)
                for item in report.report_data.get("outcomes", [])
            )
        ):
            raise RuntimeError("Refusing to keep an invalid synthetic no-result demo report")
    db.commit()
    return demo.id, len(SAMPLE_EVENTS)
