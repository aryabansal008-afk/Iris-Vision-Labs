# ruff: noqa: E501  (user-facing copy and an HTML template keep their natural line length)
"""Unified assessment result: aggregates module outcomes, reliability, flags and advice.

Nothing here invents a number. Every value is copied from a backend-scored module
outcome; this layer only labels, flags and recommends.
"""

from __future__ import annotations

import math
from datetime import UTC, datetime
from typing import Any

RESULT_VERSION = "iris-assessment-result-v1"

MODULE_TITLES = {
    "near_visual_acuity": "Near visual acuity",
    "distance_visual_acuity": "Distance visual acuity",
    "contrast_sensitivity": "Contrast sensitivity",
    "colour_vision": "Colour vision",
    "astigmatism": "Astigmatism screen",
    "amsler_grid": "Amsler grid",
    "eye_alignment": "Eye alignment photo",
    "red_reflex": "Pupil reflex photo",
}

FLAG_TEXT = {
    "reduced_acuity_screen": "Reduced acuity on this screen (worse than about 6/12).",
    "markedly_reduced_acuity_screen": "Markedly reduced acuity on this screen (worse than about 6/19).",
    "interocular_acuity_difference": "A noticeable difference between the two eyes.",
    "reduced_contrast_sensitivity_screen": "Reduced contrast sensitivity on this screen.",
    "markedly_reduced_contrast_sensitivity_screen": "Markedly reduced contrast sensitivity on this screen.",
    "possible_red_green_colour_difficulty": "Possible red-green colour discrimination difficulty.",
    "colour_vision_borderline": "Borderline colour-vision screen; a repeat is advisable.",
    "reported_line_asymmetry": "You reported some lines looking darker than others, which can occur with astigmatism.",
    "amsler_distortion_reported": "You reported wavy, blurred or missing squares on the Amsler grid. Distortion of straight lines should be examined promptly.",
    "amsler_central_dot_not_seen": "You reported that the centre dot of the Amsler grid disappeared, which can indicate a central blind spot.",
    "asymmetric_corneal_reflections": "The screen's reflection sat in different places in your two eyes on the photo, which can occur when the eyes are not aligned.",
    "asymmetric_pupil_reflection": "Your two pupils reflected light differently on the photo.",
    "white_pupil_reflection_captured": "A whitish reflection was captured in a pupil. This should be checked by an eye doctor promptly even though webcam photos often mislead.",
}
PROMPT_FLAGS = {
    "amsler_distortion_reported",
    "amsler_central_dot_not_seen",
    "white_pupil_reflection_captured",
}

GENERAL_LIMITATIONS = [
    "This is a preliminary screening on a consumer display. It is not an eye examination, a diagnosis or a prescription.",
    "Screen size and viewing distance are user-measured; display brightness, gamma and colour profile are not measured.",
    "A clear screen does not rule out eye disease. Routine professional eye care remains important.",
    "Photo screens are measured by your own camera in the browser and are not independently verified; a camera cannot replace an ophthalmoscope.",
]


def logmar_to_snellen_label(logmar: float) -> str:
    denominator_6 = 6 * (10**logmar)
    denominator_20 = 20 * (10**logmar)
    return f"about 6/{denominator_6:.0f} (20/{denominator_20:.0f})"


def acuity_outcomes(
    report_data: dict[str, Any] | None, session_status: str
) -> list[dict[str, Any]]:
    """Convert the acuity engine's report into unified outcome rows."""
    rows: list[dict[str, Any]] = []
    outcomes = (report_data or {}).get("outcomes", []) if report_data else []
    for eye in ("right", "left"):
        found = next((o for o in outcomes if isinstance(o, dict) and o.get("eye") == eye), None)
        if not found or session_status not in {"COMPLETED", "INCONCLUSIVE"}:
            rows.append(
                _row(
                    eye,
                    "incomplete",
                    None,
                    None,
                    "No result for this eye",
                    ["acuity_incomplete"],
                    "insufficient",
                    {},
                )
            )
            continue
        kind = found.get("kind")
        value = found.get("value")
        if kind == "experimental_visual_acuity_threshold" and isinstance(value, int | float):
            logmar = float(value)
            flags: list[str] = []
            if logmar > 0.5:
                flags.append("markedly_reduced_acuity_screen")
            elif logmar > 0.3:
                flags.append("reduced_acuity_screen")
            label = f"logMAR {logmar:.2f}, {logmar_to_snellen_label(logmar)}; uncalibrated screening estimate"
            rows.append(
                _row(
                    eye,
                    "acuity_threshold_estimate",
                    round(logmar, 2),
                    "logMAR",
                    label,
                    flags,
                    "adequate",
                    {"snellen_equivalent_note": "approximate conversion of a screening estimate"},
                )
            )
        elif kind == "below_available_display_range":
            rows.append(
                _row(
                    eye,
                    "better_than_display_floor",
                    None,
                    None,
                    "Better than the smallest letter this display can show",
                    [],
                    "adequate",
                    {},
                )
            )
        else:
            rows.append(
                _row(
                    eye,
                    "no_numeric_result",
                    None,
                    None,
                    "The software could not confirm a reliable result for this eye",
                    ["acuity_inconclusive"],
                    "insufficient",
                    {},
                )
            )
    values = [r["value"] for r in rows if r["kind"] == "acuity_threshold_estimate"]
    if len(values) == 2 and abs(values[0] - values[1]) >= 0.2:
        for r in rows:
            r["flags"].append("interocular_acuity_difference")
    return rows


def _row(eye, kind, value, unit, label, flags, reliability, details) -> dict[str, Any]:
    return {
        "eye": eye,
        "kind": kind,
        "value": value,
        "unit": unit,
        "label": label,
        "flags": list(flags),
        "reliability": reliability,
        "clinical_validation_status": "not_validated",
        "details": details,
    }


def build_result(
    *,
    assessment_id: str,
    calibration: dict[str, Any],
    calibration_status: str | None,
    modules: list[dict[str, Any]],
) -> dict[str, Any]:
    """modules: [{module, status, outcomes: [...], limitations: [...]}] in protocol order."""
    flags: list[str] = []
    reliability_notes: list[str] = []
    completed = 0
    for module in modules:
        module["title"] = MODULE_TITLES.get(module["module"], module["module"])
        if module["status"] == "completed":
            completed += 1
        for outcome in module.get("outcomes", []):
            flags.extend(outcome.get("flags", []))
            if outcome.get("reliability") == "insufficient" and module["status"] == "completed":
                reliability_notes.append(
                    f"{module['title']}: result not interpretable ({outcome['eye']} eye)."
                )
            elif outcome.get("reliability") == "reduced":
                reliability_notes.append(
                    f"{module['title']}: reduced reliability ({outcome['eye']} eye)."
                )

    camera = calibration.get("position_monitoring") == "monitored"
    environment = calibration.get("environment", {})
    environment_ok = all(
        environment.get(key) is True
        for key in (
            "room_lighting_even",
            "screen_free_of_glare",
            "screen_brightness_at_max",
            "browser_fullscreen",
        )
    )
    if not camera:
        reliability_notes.append("Head position was not monitored by the camera during the tests.")
    if not environment_ok:
        reliability_notes.append("Room and screen conditions were not all confirmed.")
    if calibration_status != "passed":
        reliability_notes.append("Screen calibration did not pass; sizes may be wrong.")

    insufficient = (
        calibration_status != "passed"
        or completed == 0
        or any(
            o.get("reliability") == "insufficient"
            for m in modules
            if m["status"] == "completed"
            for o in m.get("outcomes", [])
        )
    )
    overall = "insufficient" if insufficient else ("reduced" if reliability_notes else "adequate")

    unique_flags = sorted(set(f for f in flags if f in FLAG_TEXT))
    recommendations: list[dict[str, str]] = []
    if set(unique_flags) & PROMPT_FLAGS:
        recommendations.append(
            {
                "code": "prompt_examination",
                "urgency": "prompt",
                "text": "New distortion of straight lines, a missing centre, or a whitish pupil reflection should be examined within days, not months. Contact an optometrist or ophthalmologist promptly.",
            }
        )
    if unique_flags:
        recommendations.append(
            {
                "code": "book_comprehensive_examination",
                "urgency": "soon",
                "text": "One or more screens raised a flag. Book a comprehensive eye examination with an optometrist or ophthalmologist, and take this report with you.",
            }
        )
    if overall != "adequate":
        recommendations.append(
            {
                "code": "repeat_under_better_conditions",
                "urgency": "optional",
                "text": "Reliability was limited. Repeating in an evenly lit room, at full brightness, with the camera position check, gives a more trustworthy screen.",
            }
        )
    if not unique_flags and overall == "adequate":
        recommendations.append(
            {
                "code": "routine_care",
                "urgency": "routine",
                "text": "No screening flags were raised. Keep routine eye examinations; many eye conditions have no early symptoms.",
            }
        )
    recommendations.append(
        {
            "code": "urgent_symptoms",
            "urgency": "urgent_if_present",
            "text": "Sudden vision loss, eye pain, flashes, new floaters or a curtain over vision need same-day care regardless of this result.",
        }
    )

    limitations = list(GENERAL_LIMITATIONS)
    for module in modules:
        limitations.extend(module.get("limitations", []))

    return {
        "version": RESULT_VERSION,
        "generated_at": datetime.now(UTC).isoformat(),
        "assessment_id": assessment_id,
        "title": "IRIS vision screening summary",
        "disclaimer": "Preliminary screening only. Not a diagnosis, eye examination or prescription.",
        "calibration": {
            "status": calibration_status,
            "viewing_distance_mm": calibration.get("viewing_distance_mm"),
            "display_width_mm": calibration.get("display_width_mm"),
            "mm_per_css_px": calibration.get("mm_per_css_px"),
            "position_monitoring": "monitored" if camera else "not_monitored",
            "environment_attested": environment_ok,
        },
        "reliability": {"overall": overall, "notes": reliability_notes},
        "modules": modules,
        "flags": [{"code": code, "text": FLAG_TEXT[code]} for code in unique_flags],
        "recommendations": recommendations,
        "limitations": list(dict.fromkeys(limitations)),
        "clinical_validation_status": "not_validated",
    }


def summary_for_list(result: dict[str, Any], status: str) -> dict[str, Any]:
    if status != "COMPLETED" or not result:
        return {"flags": 0, "reliability": None, "headline": None}
    flags = result.get("flags", [])
    reliability = result.get("reliability", {}).get("overall")
    completed = sum(1 for m in result.get("modules", []) if m.get("status") == "completed")
    headline = (
        f"{len(flags)} flag{'s' if len(flags) != 1 else ''} raised" if flags else "No flags raised"
    )
    return {
        "flags": len(flags),
        "reliability": reliability,
        "headline": headline,
        "modules_completed": completed,
        "modules_total": len(result.get("modules", [])),
    }


def clamp_finite(value: float | None) -> float | None:
    return value if value is not None and math.isfinite(value) else None
