# ruff: noqa: E501
"""Deterministic scoring tests for the colour, contrast and astigmatism protocols."""

from uuid import UUID

import pytest

from iris_api.modules.assessment.protocols import PROTOCOLS
from iris_api.modules.assessment.protocols.colour import PLATE_COUNT, _plate_specs, render_plate
from iris_api.modules.assessment.protocols.contrast import LEVELS, nominal_log_cs
from iris_api.modules.assessment.results import acuity_outcomes, build_result

EXAM = UUID(int=42)
CAL = {
    "viewing_distance_mm": 400,
    "display_width_mm": 300,
    "screen_css_width": 1470,
    "device_pixel_ratio": 2,
}


def _drive(module, eye, answer_fn):
    protocol = PROTOCOLS[module]
    state = protocol.initial_state(CAL)
    responses = []
    while not protocol.is_finished(state):
        item = protocol.next_item(EXAM, eye, state, CAL)
        verdict = protocol.verify(EXAM, eye, state, CAL, {"selected": answer_fn(item, state)})
        responses.append(verdict.response_value)
        state = verdict.next_state
    return protocol.outcome(eye, state, responses).as_dict(), state


def test_colour_plates_are_deterministic_and_keep_answer_keys_server_side():
    specs = _plate_specs(EXAM)
    assert len(specs) == PLATE_COUNT
    assert [s.kind for s in specs][0] == "control" and specs[-1].kind == "control"
    assert _plate_specs(EXAM) == specs
    first = render_plate(EXAM, specs[1])
    assert first == render_plate(EXAM, specs[1])
    assert first.count("<circle") > 300
    item = PROTOCOLS["colour_vision"].next_item(EXAM, "both", {"item_count": 1}, CAL)
    assert specs[1].digit in item["choices"] and "none" in item["choices"]
    assert "digit" not in item and "target" not in item


def test_colour_scoring_bands():
    specs = _plate_specs(EXAM)
    perfect, _ = _drive("colour_vision", "both", lambda item, st: specs[st["item_count"]].digit)
    assert perfect["kind"] == "no_difficulty_detected" and perfect["value"] == 1.0
    missed, _ = _drive(
        "colour_vision",
        "both",
        lambda item, st: (
            specs[st["item_count"]].digit
            if specs[st["item_count"]].kind == "control" or st["item_count"] % 3
            else "none"
        ),
    )
    assert missed["kind"] == "possible_red_green_difficulty"
    assert "possible_red_green_colour_difficulty" in missed["flags"]
    controls_failed, _ = _drive(
        "colour_vision",
        "both",
        lambda item, st: (
            "none" if specs[st["item_count"]].kind == "control" else specs[st["item_count"]].digit
        ),
    )
    assert (
        controls_failed["kind"] == "invalid_controls"
        and controls_failed["reliability"] == "insufficient"
    )


def test_contrast_levels_and_scoring():
    greys = [level["grey"] for level in LEVELS]
    assert greys == sorted(greys) and greys[0] == 0 and greys[-1] == 254
    assert nominal_log_cs(0) == 0 and 2.0 < nominal_log_cs(254) < 2.1
    ceiling, state = _drive(
        "contrast_sensitivity", "right", lambda item, st: item["stimulus"]["orientation"]
    )
    assert (
        state["stop_reason"] == "ceiling_reached"
        and ceiling["value"] == LEVELS[-1]["nominal_log_cs"]
    )
    failed, state = _drive(
        "contrast_sensitivity",
        "left",
        lambda item, st: (
            item["stimulus"]["orientation"]
            if item["stimulus"]["nominal_log_cs"] < 1.0
            else "up"
            if item["stimulus"]["orientation"] != "up"
            else "down"
        ),
    )
    assert state["stop_reason"] == "level_failed"
    assert failed["value"] == 0.89
    assert "markedly_reduced_contrast_sensitivity_screen" in failed["flags"]
    blind, _ = _drive(
        "contrast_sensitivity",
        "left",
        lambda item, st: "up" if item["stimulus"]["orientation"] != "up" else "down",
    )
    assert blind["kind"] == "not_measurable" and blind["reliability"] == "insufficient"


def test_astigmatism_consistency_rule():
    uniform, _ = _drive("astigmatism", "right", lambda item, st: "uniform")
    assert uniform["kind"] == "no_asymmetry_reported" and uniform["flags"] == []
    answers = iter(["2", "8"])  # same line through the centre
    same_line, _ = _drive("astigmatism", "right", lambda item, st: next(answers))
    assert same_line["kind"] == "asymmetry_reported" and same_line["value"] == 2.0
    answers = iter(["12", "3"])
    inconsistent, _ = _drive("astigmatism", "left", lambda item, st: next(answers))
    assert inconsistent["kind"] == "inconsistent" and inconsistent["reliability"] == "reduced"


def test_acuity_rows_and_unified_result_flags():
    report = {
        "outcomes": [
            {
                "eye": "right",
                "kind": "experimental_visual_acuity_threshold",
                "value": 0.1,
                "unit": "logMAR",
            },
            {
                "eye": "left",
                "kind": "experimental_visual_acuity_threshold",
                "value": 0.42,
                "unit": "logMAR",
            },
        ]
    }
    rows = acuity_outcomes(report, "COMPLETED")
    assert rows[0]["flags"] == ["interocular_acuity_difference"]
    assert rows[1]["flags"] == ["reduced_acuity_screen", "interocular_acuity_difference"]
    result = build_result(
        assessment_id="x",
        calibration={
            "position_monitoring": "monitored",
            "environment": {
                "room_lighting_even": True,
                "screen_free_of_glare": True,
                "screen_brightness_at_max": True,
                "browser_fullscreen": True,
            },
        },
        calibration_status="passed",
        modules=[
            {
                "module": "near_visual_acuity",
                "status": "completed",
                "outcomes": rows,
                "limitations": [],
            }
        ],
    )
    assert result["reliability"]["overall"] == "adequate"
    assert {f["code"] for f in result["flags"]} == {
        "reduced_acuity_screen",
        "interocular_acuity_difference",
    }
    assert result["recommendations"][0]["code"] == "book_comprehensive_examination"
    assert "6/" in rows[1]["label"] and "uncalibrated" in rows[1]["label"]


def test_amsler_grid_scores_only_what_was_reported():
    from iris_api.modules.assessment.protocols.amsler import AmslerGridProtocol

    protocol = AmslerGridProtocol()
    exam = EXAM
    item = protocol.next_item(exam, "right", protocol.initial_state(CAL), CAL)
    assert item["stimulus"]["type"] == "amsler_grid"
    assert item["stimulus"]["css_size_px"] == pytest.approx(
        100 / 0.25, rel=0.01
    )  # fallback scale when calibration lacks mm_per_css_px

    clear = protocol.verify(exam, "right", protocol.initial_state(CAL), CAL, {"marked": []})
    assert (
        protocol.outcome("right", clear.next_state, [clear.response_value]).kind
        == "no_distortion_reported"
    )

    missing_centre = protocol.verify(
        exam,
        "left",
        protocol.initial_state(CAL),
        CAL,
        {"marked": [], "central_dot_visible": False},
    )
    outcome = protocol.outcome("left", missing_centre.next_state, [missing_centre.response_value])
    assert outcome.flags == ["amsler_central_dot_not_seen"]

    with pytest.raises(ValueError):
        protocol.verify(exam, "left", protocol.initial_state(CAL), CAL, {"marked": [400]})


def test_eye_alignment_flags_hirschberg_asymmetry():
    from iris_api.modules.assessment.protocols.camera import EyeAlignmentProtocol

    protocol = EyeAlignmentProtocol()
    exam = EXAM
    state = protocol.initial_state(CAL)
    eye = lambda dx: {"reflex_found": True, "iris_radius_px": 20, "reflex_dx": dx, "reflex_dy": 0.0}  # noqa: E731
    verdict = protocol.verify(
        exam,
        "both",
        state,
        CAL,
        {"status": "measured", "right": eye(0.0), "left": eye(0.25)},
    )
    outcome = protocol.outcome("both", verdict.next_state, [verdict.response_value])
    assert outcome.kind == "asymmetric_corneal_reflections"
    assert outcome.details["approximate_prism_dioptres"] == pytest.approx(22.5, abs=0.1)

    not_found = protocol.verify(
        exam,
        "both",
        state,
        CAL,
        {"status": "measured", "right": eye(0.0), "left": {**eye(0.0), "reflex_found": False}},
    )
    assert (
        protocol.outcome("both", not_found.next_state, [not_found.response_value]).kind
        == "could_not_evaluate"
    )


def test_pupil_reflex_white_and_asymmetric_rules():
    from iris_api.modules.assessment.protocols.camera import RedReflexProtocol

    protocol = RedReflexProtocol()
    exam = EXAM
    state = protocol.initial_state(CAL)

    def answer(right, left, ambient=20):
        return {
            "status": "measured",
            "right": {"pupil_found": True, "pupil_radius_px": 9, "mean_rgb": right},
            "left": {"pupil_found": True, "pupil_radius_px": 9, "mean_rgb": left},
            "ambient_brightness": ambient,
        }

    white = protocol.verify(exam, "both", state, CAL, answer([200, 195, 190], [40, 20, 18]))
    outcome = protocol.outcome("both", white.next_state, [white.response_value])
    assert "white_pupil_reflection_captured" in outcome.flags
    assert "asymmetric_pupil_reflection" in outcome.flags

    same = protocol.verify(exam, "both", state, CAL, answer([60, 25, 20], [58, 26, 22]))
    assert (
        protocol.outcome("both", same.next_state, [same.response_value]).kind
        == "no_asymmetry_captured"
    )

    bright = protocol.verify(
        exam, "both", state, CAL, answer([60, 25, 20], [58, 26, 22], ambient=150)
    )
    assert (
        protocol.outcome("both", bright.next_state, [bright.response_value]).details["reason"]
        == "room_too_bright"
    )
