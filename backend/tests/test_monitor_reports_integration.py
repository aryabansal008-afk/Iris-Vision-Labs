from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from iris_api.core.config import get_settings
from iris_api.database.engine import get_engine
from iris_api.database.models import ExamSession, GuestSession, ScreeningReport
from iris_api.database.session import SessionLocal
from iris_api.main import app
from iris_api.modules.monitor.seed import seed_demo_history

ORIGIN = "http://localhost:3000"


def test_demo_monitor_is_synthetic_and_reports_are_authorized():
    settings = get_settings()
    assert settings.demo_passcode is not None
    with SessionLocal(bind=get_engine()) as db:
        demo_user_id, seeded_count = seed_demo_history(db, settings)
        same_user_id, repeated_seed_count = seed_demo_history(db, settings)
        assert same_user_id == demo_user_id
        assert seeded_count == repeated_seed_count == 3
        report_ids = list(
            db.scalars(
                select(ScreeningReport.id)
                .join(ExamSession, ExamSession.id == ScreeningReport.exam_session_id)
                .where(
                    ScreeningReport.is_synthetic.is_(True),
                    ExamSession.user_id == demo_user_id,
                    ExamSession.is_synthetic.is_(True),
                )
                .order_by(ScreeningReport.generated_at.desc())
            )
        )
    assert report_ids

    demo_client = TestClient(app)
    other_client = TestClient(app)
    demo_guest_id: UUID | None = None
    other_guest_id: UUID | None = None
    try:
        created = demo_client.post("/api/v1/auth/guest", headers={"Origin": ORIGIN})
        assert created.status_code == 200, created.text
        demo_guest_id = UUID(created.json()["principal"]["guest_session_id"])
        guest_history = demo_client.get("/api/v1/monitor/history")
        assert guest_history.status_code == 403
        csrf = demo_client.cookies["iris_csrf"]
        login = demo_client.post(
            "/api/v1/auth/login",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json={
                "username": settings.demo_username,
                "passcode": settings.demo_passcode.get_secret_value(),
            },
        )
        assert login.status_code == 200, login.text
        assert login.json()["principal"]["is_demo"] is True

        history = demo_client.get("/api/v1/monitor/history")
        assert history.status_code == 200, history.text
        data = history.json()
        assert data["synthetic_only"] is True
        assert data["total"] >= 3
        assert all(item["is_synthetic"] for item in data["items"])
        assert all(
            outcome["value"] is None
            for item in data["items"]
            for outcome in item["outcomes"]
        )

        trends = demo_client.get("/api/v1/monitor/trends")
        assert trends.status_code == 200, trends.text
        assert trends.json()["numeric_measurements_available"] is False
        assert trends.json()["right_eye"] == []
        assert trends.json()["left_eye"] == []

        preferences = demo_client.get("/api/v1/monitor/preferences")
        assert preferences.status_code == 200, preferences.text
        saved = demo_client.put(
            "/api/v1/monitor/preferences",
            headers={
                "Origin": ORIGIN,
                "X-CSRF-Token": demo_client.cookies["iris_csrf"],
            },
            json={
                "locale": preferences.json()["locale"],
                "accessibility_preferences": ["reduced_motion"],
            },
        )
        assert saved.status_code == 200, saved.text
        assert "reduced_motion" in saved.json()["accessibility_preferences"]
        demo_client.put(
            "/api/v1/monitor/preferences",
            headers={
                "Origin": ORIGIN,
                "X-CSRF-Token": demo_client.cookies["iris_csrf"],
            },
            json=preferences.json(),
        ).raise_for_status()

        demo_exam = demo_client.post(
            "/api/v1/examinations",
            headers={
                "Origin": ORIGIN,
                "X-CSRF-Token": demo_client.cookies["iris_csrf"],
            },
            json={"module": "near_visual_acuity", "device_class": "laptop"},
        )
        assert demo_exam.status_code == 403
        assert demo_exam.json()["error"]["code"] == "DEMO_ACCOUNT_SCREENING_DISABLED"

        report_id = report_ids[0]
        report = demo_client.get(f"/api/v1/reports/{report_id}")
        assert report.status_code == 200, report.text
        assert report.json()["is_synthetic"] is True
        download = demo_client.get(f"/api/v1/reports/{report_id}/download")
        assert download.status_code == 200
        assert "attachment;" in download.headers["content-disposition"]
        assert "SYNTHETIC DEMONSTRATION RECORD" in download.text
        assert "No numeric result" in download.text

        other_guest = other_client.post("/api/v1/auth/guest", headers={"Origin": ORIGIN})
        assert other_guest.status_code == 200
        other_guest_id = UUID(other_guest.json()["principal"]["guest_session_id"])
        assert other_client.get(f"/api/v1/reports/{report_id}").status_code == 404
        assert other_client.get(f"/api/v1/reports/{report_id}/download").status_code == 404
    finally:
        demo_client.close()
        other_client.close()
        guest_ids = [item for item in (demo_guest_id, other_guest_id) if item is not None]
        if guest_ids:
            with Session(get_engine()) as db:
                db.execute(delete(GuestSession).where(GuestSession.id.in_(guest_ids)))
                db.commit()
        assert demo_user_id is not None
