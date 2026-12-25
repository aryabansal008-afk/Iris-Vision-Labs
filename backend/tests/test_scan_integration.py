from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import delete, update
from sqlalchemy.orm import Session

from iris_api.database.engine import get_engine
from iris_api.database.models import ExamSession, GuestSession
from iris_api.main import app

ORIGIN = "http://localhost:3000"


def test_scan_guide_invalid_calibration_distance_pause_and_interruption():
    guest_id = None
    with TestClient(app) as client:
        try:
            guest = client.post("/api/v1/auth/guest", headers={"Origin": ORIGIN})
            assert guest.status_code == 200
            guest_id = UUID(guest.json()["principal"]["guest_session_id"])
            csrf = {"Origin": ORIGIN, "X-CSRF-Token": client.cookies["iris_csrf"]}

            guide = client.get("/api/v1/examinations/protocol")
            assert guide.status_code == 200
            assert guide.json()["clinical_validation_status"] == "not_validated"
            assert "display_width_instructions" in guide.json()["guide"]["calibration"]

            created = client.post(
                "/api/v1/examinations",
                headers=csrf,
                json={"module": "near_visual_acuity", "device_class": "laptop"},
            )
            exam_id = created.json()["exam"]["id"]
            consent = client.post(
                f"/api/v1/examinations/{exam_id}/consent",
                headers=csrf,
                json={"accepted": True, "consent_version": "iris-exam-consent-v1"},
            )
            assert consent.status_code == 200

            calibration = {
                "display_width_mm": 300,
                "screen_css_width": 1920,
                "screen_css_height": 1080,
                "viewport_css_width": 1280,
                "viewport_css_height": 720,
                "device_pixel_ratio": 2,
                "visual_viewport_scale": 1,
                "viewing_distance_mm": 400,
                "device_orientation": "landscape-primary",
                "environment": {
                    "room_lighting_even": True,
                    "screen_free_of_glare": True,
                    "screen_brightness_at_max": True,
                    "browser_fullscreen": True,
                },
                "camera_access_granted": True,
                "camera_relative_position_stable": True,
                "camera_sample_count": 10,
                "camera_face_present_fraction": 1,
                "camera_exposure_in_band": True,
            }
            invalid = {**calibration, "visual_viewport_scale": 1.2}
            failed = client.post(
                f"/api/v1/examinations/{exam_id}/calibrate", headers=csrf, json=invalid
            )
            assert failed.status_code == 200
            assert failed.json()["status"] == "failed"
            assert "browser_visual_zoom_active" in failed.json()["reasons"]

            insufficient_samples = {**calibration, "camera_sample_count": 9}
            sample_rejection = client.post(
                f"/api/v1/examinations/{exam_id}/calibrate",
                headers=csrf,
                json=insufficient_samples,
            )
            assert sample_rejection.status_code == 200
            assert sample_rejection.json()["status"] == "failed"
            assert "insufficient_camera_samples" in sample_rejection.json()["reasons"]

            passed = client.post(
                f"/api/v1/examinations/{exam_id}/calibrate",
                headers=csrf,
                json=calibration,
            )
            fingerprint = passed.json()["device_configuration_fingerprint"]
            started = client.post(
                f"/api/v1/examinations/{exam_id}/start",
                headers=csrf,
                json={"device_configuration_fingerprint": fingerprint},
            )
            assert started.json()["exam"]["status"] == "TESTING_RIGHT_EYE"

            paused = client.post(
                f"/api/v1/examinations/{exam_id}/pause",
                headers=csrf,
                json={"reason_code": "distance_may_have_changed"},
            )
            assert paused.status_code == 200
            assert paused.json()["exam"]["status"] == "RECALIBRATION_REQUIRED"

            recalibrated = client.post(
                f"/api/v1/examinations/{exam_id}/calibrate",
                headers=csrf,
                json=calibration,
            )
            fingerprint = recalibrated.json()["device_configuration_fingerprint"]
            restarted = client.post(
                f"/api/v1/examinations/{exam_id}/start",
                headers=csrf,
                json={"device_configuration_fingerprint": fingerprint},
            )
            assert restarted.json()["exam"]["status"] == "TESTING_RIGHT_EYE"

            with Session(get_engine()) as db:
                db.execute(
                    update(ExamSession)
                    .where(ExamSession.id == UUID(exam_id))
                    .values(started_at=datetime.now(UTC) - timedelta(minutes=31))
                )
                db.commit()
            expired = client.get(
                f"/api/v1/examinations/{exam_id}/next-test",
                headers={"X-IRIS-Device-Fingerprint": fingerprint},
            )
            assert expired.status_code == 409
            assert expired.json()["error"]["code"] == "EXAMINATION_EXPIRED"
            state = client.get(f"/api/v1/examinations/{exam_id}")
            assert state.json()["status"] == "INCONCLUSIVE"
        finally:
            if guest_id is not None:
                with Session(get_engine()) as db:
                    db.execute(delete(GuestSession).where(GuestSession.id == guest_id))
                    db.commit()
