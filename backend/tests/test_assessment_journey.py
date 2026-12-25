# ruff: noqa: E501
"""End-to-end API journey: guest → assessment with four modules → register → history."""

from __future__ import annotations

from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlalchemy.orm import Session

from iris_api.database.engine import get_engine
from iris_api.database.models import Assessment, User
from iris_api.main import app

ORIGIN = "http://localhost:3000"
CALIBRATION = {
    "display_width_mm": 300,
    "screen_css_width": 1470,
    "screen_css_height": 956,
    "viewport_css_width": 1470,
    "viewport_css_height": 860,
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
    "camera_access_granted": False,
    "camera_relative_position_stable": False,
    "camera_sample_count": 0,
    "camera_face_present_fraction": 0,
    "camera_exposure_in_band": False,
}


def _csrf(client: TestClient) -> dict[str, str]:
    return {"Origin": ORIGIN, "X-CSRF-Token": client.cookies["iris_csrf"]}


def _run_acuity(client: TestClient, exam_id: str, fingerprint: str) -> None:
    started = client.post(
        f"/api/v1/examinations/{exam_id}/start",
        headers=_csrf(client),
        json={"device_configuration_fingerprint": fingerprint},
    )
    assert started.status_code == 200, started.text
    for _ in range(90):
        trial = client.get(
            f"/api/v1/examinations/{exam_id}/next-test",
            headers={"X-IRIS-Device-Fingerprint": fingerprint},
        )
        if trial.status_code == 409:
            break
        assert trial.status_code == 200, trial.text
        body = trial.json()
        # Answer correctly down to logMAR 0.6, then at chance below it.
        answer = body["orientation"] if body["logmar"] >= 0.6 else body["choices"][0]
        submitted = client.post(
            f"/api/v1/examinations/{exam_id}/responses",
            headers=_csrf(client),
            json={
                "trial_id": body["trial_id"],
                "selected_direction": answer,
                "device_configuration_fingerprint": fingerprint,
            },
        )
        assert submitted.status_code == 200, submitted.text
        if submitted.json()["exam"]["status"] == "VALIDATING":
            break
    exam = client.get(f"/api/v1/examinations/{exam_id}").json()
    if exam["status"] == "VALIDATING":
        quality = client.post(
            f"/api/v1/examinations/{exam_id}/quality-check",
            headers=_csrf(client),
            json={
                "device_configuration_fingerprint": fingerprint,
                "camera_access_granted": False,
                "camera_relative_position_stable": False,
                "camera_face_present_fraction": 0,
                "camera_exposure_in_band": False,
            },
        )
        assert quality.status_code == 200, quality.text
        assert quality.json()["status"] == "pass", quality.text
        done = client.post(f"/api/v1/examinations/{exam_id}/complete", headers=_csrf(client))
        assert done.status_code == 200, done.text


def _run_module(client: TestClient, assessment_id: str, module: str, fingerprint: str, answer_fn):
    started = client.post(
        f"/api/v1/assessments/{assessment_id}/modules/{module}/start", headers=_csrf(client)
    )
    assert started.status_code == 200, started.text
    for _ in range(120):
        item = client.get(
            f"/api/v1/assessments/{assessment_id}/modules/{module}/next-item",
            headers={"X-IRIS-Device-Fingerprint": fingerprint},
        )
        if item.status_code == 409:
            break
        assert item.status_code == 200, item.text
        body = item.json()
        answered = client.post(
            f"/api/v1/assessments/{assessment_id}/modules/{module}/responses",
            headers=_csrf(client),
            json={
                "item_id": body["item_id"],
                "answer": (
                    answer if isinstance(answer := answer_fn(body), dict) else {"selected": answer}
                ),
                "device_configuration_fingerprint": fingerprint,
            },
        )
        assert answered.status_code == 200, answered.text
        if answered.json()["module_status"] == "COMPLETED":
            return
    raise AssertionError(f"{module} did not complete")


def test_full_assessment_journey_with_registration():
    username = f"journey_{uuid4().hex[:10]}"
    with TestClient(app) as client:
        guest = client.post("/api/v1/auth/guest", headers={"Origin": ORIGIN})
        assert guest.status_code == 200

        created = client.post(
            "/api/v1/assessments",
            headers=_csrf(client),
            json={
                "device_class": "laptop",
                "modules": [
                    "near_visual_acuity",
                    "distance_visual_acuity",
                    "contrast_sensitivity",
                    "colour_vision",
                    "astigmatism",
                    "amsler_grid",
                    "eye_alignment",
                    "red_reflex",
                ],
            },
        )
        assert created.status_code == 201, created.text
        assessment = created.json()["assessment"]
        assessment_id = assessment["id"]
        # Canonical order: the person moves back once for distance, then stays near.
        assert [m["module"] for m in assessment["modules"]] == [
            "distance_visual_acuity",
            "near_visual_acuity",
            "colour_vision",
            "contrast_sensitivity",
            "astigmatism",
            "amsler_grid",
            "eye_alignment",
            "red_reflex",
        ]

        consent = client.post(
            f"/api/v1/assessments/{assessment_id}/consent",
            headers=_csrf(client),
            json={"accepted": True, "consent_version": "iris-exam-consent-v1"},
        )
        assert consent.status_code == 200, consent.text

        # Distance acuity needs its own distance; without it calibration is refused.
        missing = client.post(
            f"/api/v1/assessments/{assessment_id}/calibrate",
            headers=_csrf(client),
            json=CALIBRATION,
        )
        assert missing.status_code == 422, missing.text
        assert missing.json()["error"]["code"] == "DISTANCE_REQUIRED"

        calibrated = client.post(
            f"/api/v1/assessments/{assessment_id}/calibrate",
            headers=_csrf(client),
            json={**CALIBRATION, "distance_viewing_distance_mm": 2400, "mirror": True},
        )
        assert calibrated.status_code == 200, calibrated.text
        body = calibrated.json()
        assert body["status"] == "passed", body
        assert body["warnings"] == ["position_not_monitored", "mirror_path_user_measured"]
        fingerprint = body["device_configuration_fingerprint"]
        modules = {m["module"]: m for m in body["assessment"]["modules"]}
        assert all(m["status"] == "READY" for m in modules.values())
        assert modules["distance_visual_acuity"]["viewing_distance_mm"] == 2400
        assert modules["distance_visual_acuity"]["mirror"] is True
        assert modules["near_visual_acuity"]["viewing_distance_mm"] == 400
        assert modules["near_visual_acuity"]["mirror"] is False

        _run_acuity(client, modules["distance_visual_acuity"]["exam_id"], fingerprint)
        _run_acuity(client, modules["near_visual_acuity"]["exam_id"], fingerprint)
        _run_module(
            client,
            assessment_id,
            "contrast_sensitivity",
            fingerprint,
            lambda item: (
                item["stimulus"]["orientation"]
                if item["stimulus"]["nominal_log_cs"] < 1.3
                else "up"
            ),
        )
        _run_module(
            client, assessment_id, "colour_vision", fingerprint, lambda item: item["choices"][0]
        )
        _run_module(client, assessment_id, "astigmatism", fingerprint, lambda item: "uniform")
        _run_module(
            client,
            assessment_id,
            "amsler_grid",
            fingerprint,
            lambda item: {"marked": [210, 211, 231], "central_dot_visible": True},
        )
        _run_module(
            client,
            assessment_id,
            "eye_alignment",
            fingerprint,
            lambda item: {
                "status": "measured",
                "right": {
                    "reflex_found": True,
                    "iris_radius_px": 22,
                    "reflex_dx": -0.02,
                    "reflex_dy": 0.05,
                },
                "left": {
                    "reflex_found": True,
                    "iris_radius_px": 21,
                    "reflex_dx": -0.03,
                    "reflex_dy": 0.06,
                },
                "image_quality": {"face_count": 1},
            },
        )
        _run_module(
            client,
            assessment_id,
            "red_reflex",
            fingerprint,
            lambda item: {"status": "unavailable", "reason": "camera_declined"},
        )

        completed = client.post(
            f"/api/v1/assessments/{assessment_id}/complete", headers=_csrf(client)
        )
        assert completed.status_code == 200, completed.text
        result = completed.json()["result"]
        assert result["clinical_validation_status"] == "not_validated"
        assert result["calibration"]["position_monitoring"] == "not_monitored"
        assert result["reliability"]["overall"] in {"reduced", "insufficient"}
        by_module = {m["module"]: m for m in result["modules"]}
        assert by_module["contrast_sensitivity"]["status"] == "completed"
        assert by_module["astigmatism"]["outcomes"][0]["kind"] == "no_asymmetry_reported"
        assert by_module["colour_vision"]["outcomes"][0]["eye"] == "both"
        assert by_module["distance_visual_acuity"]["status"] == "completed"
        amsler = {o["eye"]: o for o in by_module["amsler_grid"]["outcomes"]}
        assert amsler["right"]["kind"] == "distortion_reported"
        assert amsler["right"]["value"] == 3
        assert "amsler_distortion_reported" in amsler["right"]["flags"]
        alignment = by_module["eye_alignment"]["outcomes"][0]
        assert alignment["kind"] == "symmetric_corneal_reflections"
        reflex = by_module["red_reflex"]["outcomes"][0]
        assert reflex["kind"] == "could_not_evaluate"
        codes = [r["code"] for r in result["recommendations"]]
        assert "prompt_examination" in codes
        assert "urgent_symptoms" in codes

        download = client.get(f"/api/v1/assessments/{assessment_id}/result/download")
        assert download.status_code == 200
        assert "IRIS vision screening summary" in download.text

        registered = client.post(
            "/api/v1/account/register",
            headers=_csrf(client),
            json={
                "username": username,
                "password": "correct-horse-battery",
                "display_name": "Journey",
            },
        )
        assert registered.status_code == 201, registered.text
        reg = registered.json()
        assert reg["claimed_assessments"] == 1
        assert reg["principal"]["is_authenticated"] is True
        recovery_code = reg["recovery_code"]

        history = client.get("/api/v1/assessments")
        assert history.status_code == 200
        assert history.json()["total"] == 1
        assert history.json()["items"][0]["status"] == "COMPLETED"

        profile = client.get("/api/v1/account/profile")
        assert profile.status_code == 200 and profile.json()["username"] == username

        out = client.post("/api/v1/auth/logout", headers=_csrf(client))
        assert out.status_code == 200 and out.json()["principal"]["principal_type"] == "guest"
        assert client.get("/api/v1/assessments").json()["total"] == 0

        back = client.post(
            "/api/v1/auth/login",
            headers=_csrf(client),
            json={"username": username, "passcode": "correct-horse-battery"},
        )
        assert back.status_code == 200, back.text
        assert client.get("/api/v1/assessments").json()["total"] == 1
        again = client.get(f"/api/v1/assessments/{assessment_id}/result")
        assert (
            again.status_code == 200
            and again.json()["result"]["version"] == "iris-assessment-result-v1"
        )

        client.post("/api/v1/auth/logout", headers=_csrf(client))
        recovered = client.post(
            "/api/v1/account/recover",
            headers={"Origin": ORIGIN},
            json={
                "username": username,
                "recovery_code": recovery_code,
                "new_password": "another-long-password",
            },
        )
        assert recovered.status_code == 200, recovered.text
        relogin = client.post(
            "/api/v1/auth/login",
            headers=_csrf(client),
            json={"username": username, "passcode": "another-long-password"},
        )
        assert relogin.status_code == 200, relogin.text

    with Session(get_engine()) as db:
        db.execute(delete(Assessment).where(Assessment.id == assessment_id))
        db.execute(delete(User).where(User.username == username))
        db.commit()


def test_assessment_rejects_out_of_order_and_wrong_fingerprint():
    with TestClient(app) as client:
        client.post("/api/v1/auth/guest", headers={"Origin": ORIGIN})
        created = client.post(
            "/api/v1/assessments", headers=_csrf(client), json={"modules": ["astigmatism"]}
        )
        assessment_id = created.json()["assessment"]["id"]
        client.post(
            f"/api/v1/assessments/{assessment_id}/consent",
            headers=_csrf(client),
            json={"accepted": True, "consent_version": "iris-exam-consent-v1"},
        )
        fingerprint = client.post(
            f"/api/v1/assessments/{assessment_id}/calibrate",
            headers=_csrf(client),
            json=CALIBRATION,
        ).json()["device_configuration_fingerprint"]
        assert (
            client.post(
                f"/api/v1/assessments/{assessment_id}/modules/astigmatism/start",
                headers=_csrf(client),
            ).status_code
            == 200
        )
        wrong = client.get(
            f"/api/v1/assessments/{assessment_id}/modules/astigmatism/next-item",
            headers={"X-IRIS-Device-Fingerprint": "0" * 64},
        )
        assert (
            wrong.status_code == 409 and wrong.json()["error"]["code"] == "RECALIBRATION_REQUIRED"
        )
        bad_order = client.post(
            f"/api/v1/assessments/{assessment_id}/modules/astigmatism/responses",
            headers=_csrf(client),
            json={
                "item_id": "item-0002",
                "answer": {"selected": "3"},
                "device_configuration_fingerprint": fingerprint,
            },
        )
        assert bad_order.status_code == 409
        invalid = client.post(
            f"/api/v1/assessments/{assessment_id}/modules/astigmatism/responses",
            headers=_csrf(client),
            json={
                "item_id": "item-0001",
                "answer": {"selected": "13"},
                "device_configuration_fingerprint": fingerprint,
            },
        )
        assert invalid.status_code == 422
        pending = client.post(
            f"/api/v1/assessments/{assessment_id}/complete", headers=_csrf(client)
        )
        assert pending.status_code == 409 and pending.json()["error"]["code"] == "MODULES_PENDING"
        cancelled = client.post(
            f"/api/v1/assessments/{assessment_id}/cancel", headers=_csrf(client)
        )
        assert cancelled.status_code == 200
    with Session(get_engine()) as db:
        db.execute(delete(Assessment).where(Assessment.id == assessment_id))
        db.commit()
