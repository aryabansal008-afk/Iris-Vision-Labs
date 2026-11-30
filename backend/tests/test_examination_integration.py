from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlalchemy.orm import Session

from iris_api.database.engine import get_engine
from iris_api.database.models import GuestSession
from iris_api.main import app

ORIGIN = "http://localhost:3000"


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_guest_examination_runs_both_eyes_and_generates_labeled_report(client: TestClient):
    guest_id = None
    try:
        created_guest = client.post("/api/v1/auth/guest", headers={"Origin": ORIGIN})
        assert created_guest.status_code == 200
        guest_id = UUID(created_guest.json()["principal"]["guest_session_id"])
        csrf = {"Origin": ORIGIN, "X-CSRF-Token": client.cookies["iris_csrf"]}

        created = client.post(
            "/api/v1/examinations",
            headers=csrf,
            json={"module": "distance_visual_acuity", "device_class": "laptop"},
        )
        assert created.status_code == 201
        exam = created.json()["exam"]
        exam_id = exam["id"]
        assert exam["status"] == "CREATED"
        assert exam["clinical_validation_status"] == "not_validated"

        skipped = client.post(
            f"/api/v1/examinations/{exam_id}/start",
            headers=csrf,
            json={"device_configuration_fingerprint": "0" * 64},
        )
        assert skipped.status_code == 409

        consented = client.post(
            f"/api/v1/examinations/{exam_id}/consent",
            headers=csrf,
            json={"accepted": True, "consent_version": "iris-exam-consent-v1"},
        )
        assert consented.status_code == 200

        calibration_body = {
            "display_width_mm": 300,
            "screen_css_width": 1920,
            "screen_css_height": 1080,
            "viewport_css_width": 1280,
            "viewport_css_height": 720,
            "device_pixel_ratio": 2,
            "visual_viewport_scale": 1,
            "viewing_distance_mm": 4000,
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
        calibration = client.post(
            f"/api/v1/examinations/{exam_id}/calibrate",
            headers=csrf,
            json=calibration_body,
        )
        assert calibration.status_code == 200, calibration.text
        assert calibration.json()["status"] == "passed"
        fingerprint = calibration.json()["device_configuration_fingerprint"]
        assert fingerprint

        started = client.post(
            f"/api/v1/examinations/{exam_id}/start",
            headers=csrf,
            json={"device_configuration_fingerprint": fingerprint},
        )
        assert started.status_code == 200, started.text
        assert started.json()["exam"]["current_eye"] == "right"

        eye_trial_counts = {"right": 0, "left": 0}
        previous_eye = "right"
        duplicate_checked = False
        while True:
            trial_response = client.get(
                f"/api/v1/examinations/{exam_id}/next-test",
                headers={"X-IRIS-Device-Fingerprint": fingerprint},
            )
            assert trial_response.status_code == 200, trial_response.text
            trial = trial_response.json()
            eye = trial["eye"]
            assert eye in eye_trial_counts
            if eye != previous_eye:
                assert previous_eye == "right" and eye == "left"
                previous_eye = eye
            eye_trial_counts[eye] += 1
            index = eye_trial_counts[eye]
            # Descend to a mid-range level, then alternate to produce repeatable reversals.
            correct = index <= 12 or (index - 13) % 3 != 2
            selected = trial["orientation"]
            if not correct:
                selected = next(choice for choice in trial["choices"] if choice != selected)
            response_body = {
                "trial_id": trial["trial_id"],
                "selected_direction": selected,
                "device_configuration_fingerprint": fingerprint,
            }
            recorded = client.post(
                f"/api/v1/examinations/{exam_id}/responses",
                headers=csrf,
                json=response_body,
            )
            assert recorded.status_code == 200, recorded.text
            if not duplicate_checked:
                duplicate = client.post(
                    f"/api/v1/examinations/{exam_id}/responses",
                    headers=csrf,
                    json=response_body,
                )
                assert duplicate.status_code == 409
                duplicate_checked = True
            if recorded.json()["exam"]["status"] == "VALIDATING":
                break

        assert eye_trial_counts["right"] > 0 and eye_trial_counts["left"] > 0
        quality = client.post(
            f"/api/v1/examinations/{exam_id}/quality-check",
            headers=csrf,
            json={
                "device_configuration_fingerprint": fingerprint,
                "camera_access_granted": True,
                "camera_relative_position_stable": True,
                "camera_face_present_fraction": 1,
                "camera_exposure_in_band": True,
            },
        )
        assert quality.status_code == 200, quality.text
        assert quality.json()["status"] == "pass"
        assert quality.json()["clinical_accuracy"] == "not_validated"

        completed = client.post(f"/api/v1/examinations/{exam_id}/complete", headers=csrf)
        assert completed.status_code == 200, completed.text
        report = client.get(f"/api/v1/examinations/{exam_id}/report")
        assert report.status_code == 200, report.text
        body = report.json()["report"]
        assert body["clinical_accuracy"] == "not_validated"
        assert {outcome["eye"] for outcome in body["outcomes"]} == {"right", "left"}
        assert all(outcome["unit"] == "logMAR" for outcome in body["outcomes"])
        assert all(
            "power" not in outcome and "prescription" not in outcome for outcome in body["outcomes"]
        )
        assert report.json()["exam_id"] == exam_id
        assert report.json()["session_status"] == "COMPLETED"
        report_id = report.json()["report_id"]
        detail = client.get(f"/api/v1/reports/{report_id}")
        assert detail.status_code == 200
        assert detail.json()["report"]["outcomes"] == body["outcomes"]
        download = client.get(f"/api/v1/reports/{report_id}/download")
        assert download.status_code == 200
        assert "attachment;" in download.headers["content-disposition"]
        assert "not a spectacle prescription" in download.text

        other_client = TestClient(app)
        try:
            other_guest = other_client.post("/api/v1/auth/guest", headers={"Origin": ORIGIN})
            assert other_guest.status_code == 200
            assert other_client.get(f"/api/v1/reports/{report_id}").status_code == 404
            assert other_client.get(f"/api/v1/reports/{report_id}/download").status_code == 404
        finally:
            other_client.close()
    finally:
        if guest_id is not None:
            with Session(get_engine()) as db:
                db.execute(delete(GuestSession).where(GuestSession.id == guest_id))
                db.commit()
