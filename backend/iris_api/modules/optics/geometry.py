"""Deterministic display geometry. These functions do not infer ocular power."""

from __future__ import annotations

import hashlib
import math

MIN_OPTOTYPE_DEVICE_PIXELS = 10
ARC_MINUTES_PER_DEGREE = 60.0


def css_pixels_per_mm(display_width_mm: float, screen_width_css_px: int) -> float:
    if display_width_mm <= 0 or screen_width_css_px <= 0:
        raise ValueError("Display width and screen CSS width must be positive.")
    return screen_width_css_px / display_width_mm


def millimeters_per_css_pixel(display_width_mm: float, screen_width_css_px: int) -> float:
    return 1 / css_pixels_per_mm(display_width_mm, screen_width_css_px)


def optotype_height_mm(viewing_distance_mm: float, logmar: float) -> float:
    """Full optotype height for a 5-arcminute MAR letter at the requested logMAR."""
    if viewing_distance_mm <= 0 or not math.isfinite(logmar):
        raise ValueError("Distance must be positive and logMAR must be finite.")
    mar = 10**logmar
    angle_radians = math.radians(5 * mar / ARC_MINUTES_PER_DEGREE)
    return 2 * viewing_distance_mm * math.tan(angle_radians / 2)


def stimulus_geometry(
    *,
    viewing_distance_mm: float,
    logmar: float,
    display_width_mm: float,
    screen_width_css_px: int,
    device_pixel_ratio: float,
) -> dict[str, float]:
    if device_pixel_ratio <= 0 or not math.isfinite(device_pixel_ratio):
        raise ValueError("Device pixel ratio must be positive and finite.")
    height_mm = optotype_height_mm(viewing_distance_mm, logmar)
    mm_per_css_px = millimeters_per_css_pixel(display_width_mm, screen_width_css_px)
    height_css_px = height_mm / mm_per_css_px
    return {
        "height_mm": height_mm,
        "height_css_px": height_css_px,
        "height_device_px": height_css_px * device_pixel_ratio,
        "mm_per_css_px": mm_per_css_px,
        "stroke_width_mm": height_mm / 5,
    }


def minimum_renderable_logmar(
    *,
    viewing_distance_mm: float,
    display_width_mm: float,
    screen_width_css_px: int,
    device_pixel_ratio: float,
    minimum_device_pixels: int = MIN_OPTOTYPE_DEVICE_PIXELS,
) -> float:
    """Return the smallest logMAR whose 5x5 optotype is at least 10 device pixels high."""
    mm_per_css_px = millimeters_per_css_pixel(display_width_mm, screen_width_css_px)
    required_height_mm = minimum_device_pixels * mm_per_css_px / device_pixel_ratio
    angle_radians = 2 * math.atan(required_height_mm / (2 * viewing_distance_mm))
    mar = math.degrees(angle_radians) * ARC_MINUTES_PER_DEGREE / 5
    return math.log10(mar)


def decimal_acuity_from_logmar(logmar: float) -> float:
    return 10**-logmar


def snellen_denominator_from_logmar(logmar: float, numerator: float = 20.0) -> float:
    return numerator * 10**logmar


def configuration_fingerprint(configuration: dict[str, int | float | str]) -> str:
    canonical = "|".join(
        (
            str(configuration["screen_css_width"]),
            str(configuration["screen_css_height"]),
            str(configuration["viewport_css_width"]),
            str(configuration["viewport_css_height"]),
            f"{float(configuration['device_pixel_ratio']):.4f}",
            f"{float(configuration['visual_viewport_scale']):.4f}",
            str(configuration["device_orientation"]),
        )
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
