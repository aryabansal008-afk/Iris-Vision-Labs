import math
from uuid import uuid4

import pytest

from iris_api.core.errors import DomainError
from iris_api.modules.examination.protocol import (
    MAX_TRIALS,
    MIN_REVERSALS,
    advance_staircase,
    initial_adaptive_state,
    make_trial,
    threshold_from_reversals,
)
from iris_api.modules.examination.state_machine import transition
from iris_api.modules.optics.geometry import (
    css_pixels_per_mm,
    decimal_acuity_from_logmar,
    millimeters_per_css_pixel,
    minimum_renderable_logmar,
    optotype_height_mm,
    snellen_denominator_from_logmar,
    stimulus_geometry,
)


def test_physical_optotype_geometry_and_unit_conversion_are_repeatable():
    height = optotype_height_mm(4000, 0.0)
    assert height == pytest.approx(5.8178, abs=0.001)
    assert optotype_height_mm(4000, 1.0) == pytest.approx(height * 10, rel=0.001)
    assert css_pixels_per_mm(300, 1920) == pytest.approx(6.4)
    assert millimeters_per_css_pixel(300, 1920) == pytest.approx(0.15625)
    assert decimal_acuity_from_logmar(0.0) == pytest.approx(1.0)
    assert snellen_denominator_from_logmar(0.0) == pytest.approx(20.0)
    assert snellen_denominator_from_logmar(1.0) == pytest.approx(200.0)

    first = stimulus_geometry(
        viewing_distance_mm=4000,
        logmar=0.4,
        display_width_mm=300,
        screen_width_css_px=1920,
        device_pixel_ratio=2,
    )
    second = stimulus_geometry(
        viewing_distance_mm=4000,
        logmar=0.4,
        display_width_mm=300,
        screen_width_css_px=1920,
        device_pixel_ratio=2,
    )
    assert first == second
    assert math.isclose(first["height_device_px"], first["height_css_px"] * 2)


def test_minimum_renderable_logmar_respects_physical_pixel_limit():
    floor = minimum_renderable_logmar(
        viewing_distance_mm=4000,
        display_width_mm=300,
        screen_width_css_px=1920,
        device_pixel_ratio=2,
    )
    geometry = stimulus_geometry(
        viewing_distance_mm=4000,
        logmar=floor,
        display_width_mm=300,
        screen_width_css_px=1920,
        device_pixel_ratio=2,
    )
    assert geometry["height_device_px"] == pytest.approx(10.0, abs=1e-5)


def test_two_down_one_up_progression_is_deterministic():
    state = initial_adaptive_state(0.0)
    state = advance_staircase(state, is_correct=True)
    assert state["logmar"] == 1.0
    state = advance_staircase(state, is_correct=True)
    assert state["logmar"] == pytest.approx(0.9)
    state = advance_staircase(state, is_correct=False)
    assert state["logmar"] == pytest.approx(1.0)
    assert state["reversals"] == [0.9]
    assert state["trial_count"] == 3
    assert MAX_TRIALS == 40
    assert MIN_REVERSALS == 6


def test_randomized_tumbling_e_trial_is_repeatable_and_two_alternative():
    session_id = uuid4()
    first = make_trial(session_id, "right", 1, 0.8)
    repeat = make_trial(session_id, "right", 1, 0.8)
    other = make_trial(session_id, "left", 1, 0.8)
    assert first == repeat
    assert first["orientation"] in first["choices"]
    assert sorted(first["choices"]) == ["down", "left", "right", "up"]
    assert first != other


def test_threshold_is_not_returned_without_six_reversals():
    assert threshold_from_reversals({"reversals": [0.8] * 5}) is None
    assert threshold_from_reversals({"reversals": [0.8] * 6}) == pytest.approx(0.8)


def test_state_machine_allows_only_documented_progression():
    class Session:
        status = "CREATED"

    session = Session()
    transition(session, "CONSENTED")
    transition(session, "CALIBRATING")
    transition(session, "READY")
    transition(session, "TESTING_RIGHT_EYE")
    assert session.status == "TESTING_RIGHT_EYE"
    with pytest.raises(DomainError) as error:
        transition(session, "COMPLETED")
    assert error.value.code == "INVALID_EXAMINATION_TRANSITION"
