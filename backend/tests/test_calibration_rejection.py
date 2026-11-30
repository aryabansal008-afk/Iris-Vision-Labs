from iris_api.modules.calibration.evaluation import evaluate_calibration
from iris_api.modules.examination.schemas import CalibrationRequest


def _request(*, sample_count: int, position_stable: bool) -> CalibrationRequest:
    return CalibrationRequest(
        display_width_mm=300,
        screen_css_width=1920,
        screen_css_height=1080,
        viewport_css_width=1280,
        viewport_css_height=720,
        device_pixel_ratio=2,
        visual_viewport_scale=1,
        viewing_distance_mm=400,
        device_orientation="landscape-primary",
        environment={
            "room_lighting_even": True,
            "screen_free_of_glare": True,
            "screen_brightness_at_max": True,
            "browser_fullscreen": True,
        },
        camera_access_granted=True,
        camera_relative_position_stable=position_stable,
        camera_sample_count=sample_count,
        camera_face_present_fraction=0.97,
        camera_exposure_in_band=True,
    )


def test_calibration_rejects_insufficient_local_camera_samples():
    payload = _request(sample_count=9, position_stable=True)
    result = evaluate_calibration("near_visual_acuity", payload)

    assert result.status == "failed"
    assert result.reasons == ("insufficient_camera_samples",)


def test_calibration_preserves_position_stability_gate():
    payload = _request(sample_count=60, position_stable=False)
    result = evaluate_calibration("near_visual_acuity", payload)

    assert result.status == "failed"
    assert result.reasons == ("relative_position_not_stable",)
