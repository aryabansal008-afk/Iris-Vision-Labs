from dataclasses import dataclass

from iris_api.modules.examination.protocol import (
    DEFAULT_START_LOGMAR,
    DISTANCE_MAX_VIEWING_MM,
    DISTANCE_MIN_LOGMAR,
    DISTANCE_MIN_VIEWING_MM,
    NEAR_VIEWING_MM,
)
from iris_api.modules.optics.geometry import (
    MIN_OPTOTYPE_DEVICE_PIXELS,
    configuration_fingerprint,
    millimeters_per_css_pixel,
    minimum_renderable_logmar,
    optotype_height_mm,
    stimulus_geometry,
)


@dataclass(frozen=True, slots=True)
class CalibrationEvaluation:
    status: str
    reasons: tuple[str, ...]
    parameters: dict
    fingerprint: str
    minimum_logmar: float | None


def configuration_from_payload(payload) -> dict[str, int | float | str]:
    return {
        "screen_css_width": payload.screen_css_width,
        "screen_css_height": payload.screen_css_height,
        "viewport_css_width": payload.viewport_css_width,
        "viewport_css_height": payload.viewport_css_height,
        "device_pixel_ratio": payload.device_pixel_ratio,
        "visual_viewport_scale": payload.visual_viewport_scale,
        "device_orientation": payload.device_orientation,
    }


def module_viewing_distance(module: str, payload) -> float:
    """Pick the viewing distance a module is run at from the calibration payload."""
    if module == "distance_visual_acuity":
        return float(payload.distance_viewing_distance_mm or payload.viewing_distance_mm)
    return float(payload.viewing_distance_mm)


def evaluate_calibration(module: str, payload) -> CalibrationEvaluation:
    fingerprint = configuration_fingerprint(configuration_from_payload(payload))
    reasons: list[str] = []
    minimum_logmar: float | None = None
    viewing_distance_mm = module_viewing_distance(module, payload)
    mirror = bool(getattr(payload, "mirror", False)) and module == "distance_visual_acuity"
    try:
        mm_per_css_px = millimeters_per_css_pixel(
            payload.display_width_mm, payload.screen_css_width
        )
    except ValueError:
        return CalibrationEvaluation(
            "unsupported", ("invalid_display_dimensions",), {}, fingerprint, None
        )

    if module == "distance_visual_acuity":
        # Any user-measured optical path from 1.5 m (accommodative demand 0.67 D)
        # to 6 m is accepted; the optotype is scaled to the distance entered.
        if not DISTANCE_MIN_VIEWING_MM <= viewing_distance_mm <= DISTANCE_MAX_VIEWING_MM:
            reasons.append("viewing_distance_outside_protocol_range")
    elif abs(viewing_distance_mm - NEAR_VIEWING_MM) > 20:
        reasons.append("viewing_distance_outside_protocol_range")
    if payload.visual_viewport_scale < 0.99 or payload.visual_viewport_scale > 1.01:
        reasons.append("browser_visual_zoom_active")
    if not all(
        (
            payload.environment.room_lighting_even,
            payload.environment.screen_free_of_glare,
            payload.environment.screen_brightness_at_max,
            payload.environment.browser_fullscreen,
        )
    ):
        reasons.append("environment_check_not_passed")
    # Camera position monitoring is optional. When the person grants it, it must be
    # usable; when they decline, the session continues with reduced reliability.
    position_monitoring = "unavailable"
    if payload.camera_access_granted:
        position_monitoring = "monitored"
        if payload.camera_sample_count < 10:
            reasons.append("insufficient_camera_samples")
        if not payload.camera_relative_position_stable:
            reasons.append("relative_position_not_stable")
        if payload.camera_face_present_fraction < 0.9:
            reasons.append("face_not_consistently_detected")
        if not payload.camera_exposure_in_band:
            reasons.append("camera_exposure_outside_engineering_band")

    if not reasons:
        maximum_target_css_px = (
            optotype_height_mm(viewing_distance_mm, DEFAULT_START_LOGMAR) / mm_per_css_px
        )
        if (
            payload.viewport_css_height < maximum_target_css_px
            or payload.viewport_css_width < maximum_target_css_px
        ):
            reasons.append("viewport_cannot_fit_largest_protocol_optotype")
        minimum_logmar = minimum_renderable_logmar(
            viewing_distance_mm=viewing_distance_mm,
            display_width_mm=payload.display_width_mm,
            screen_width_css_px=payload.screen_css_width,
            device_pixel_ratio=payload.device_pixel_ratio,
            minimum_device_pixels=MIN_OPTOTYPE_DEVICE_PIXELS,
        )
        floor = max(DISTANCE_MIN_LOGMAR, minimum_logmar)
        if not reasons and floor > DEFAULT_START_LOGMAR:
            reasons.append("display_cannot_render_protocol_optotype_range")
        elif not reasons:
            smallest_target = stimulus_geometry(
                viewing_distance_mm=viewing_distance_mm,
                logmar=floor,
                display_width_mm=payload.display_width_mm,
                screen_width_css_px=payload.screen_css_width,
                device_pixel_ratio=payload.device_pixel_ratio,
            )
            if smallest_target["height_device_px"] < MIN_OPTOTYPE_DEVICE_PIXELS:
                reasons.append("insufficient_native_display_resolution")

    status = "passed" if not reasons else "failed"
    parameters = {
        "calibration_version": "laptop-display-manual-v1",
        "measurement_source": "user_reported_physical_measurement",
        "device_class": "laptop_as_reported_by_client",
        "display_width_mm": payload.display_width_mm,
        "screen_css_width": payload.screen_css_width,
        "screen_css_height": payload.screen_css_height,
        "viewport_css_width": payload.viewport_css_width,
        "viewport_css_height": payload.viewport_css_height,
        "device_pixel_ratio": payload.device_pixel_ratio,
        "visual_viewport_scale": payload.visual_viewport_scale,
        "device_orientation": payload.device_orientation,
        "module": module,
        "viewing_distance_mm": viewing_distance_mm,
        "viewing_distance_source": "user_measured_optical_path",
        "mirror": mirror,
        "mm_per_css_px": mm_per_css_px,
        "minimum_renderable_logmar": minimum_logmar,
        "minimum_optotype_device_pixels": MIN_OPTOTYPE_DEVICE_PIXELS,
        "camera_access_granted": payload.camera_access_granted,
        "position_monitoring": position_monitoring,
        "camera_relative_position_stable": payload.camera_relative_position_stable,
        "camera_sample_count": payload.camera_sample_count,
        "camera_face_present_fraction": payload.camera_face_present_fraction,
        "camera_exposure_in_band": payload.camera_exposure_in_band,
        "camera_measurement_interpretation": (
            "relative_motion_and_exposure_only_not_physical_distance_or_lux"
        ),
        "environment": {
            **payload.environment.model_dump(),
            "source": "user_attestation",
            "display_luminance_cd_m2": None,
            "ambient_illuminance_lux": None,
        },
        "reasons": reasons,
        "quality_scope": "engineering_conditions_only_not_clinical_accuracy",
    }
    return CalibrationEvaluation(status, tuple(reasons), parameters, fingerprint, minimum_logmar)
