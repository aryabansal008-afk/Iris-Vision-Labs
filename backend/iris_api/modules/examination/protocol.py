"""Versioned deterministic pilot protocol and psychophysical staircase rules."""

from __future__ import annotations

import hashlib
import random
from collections.abc import Sequence
from typing import Any
from uuid import UUID

PROTOCOL_KEY = "iris_va_laptop_pilot"
PROTOCOL_VERSION = 2
PROTOCOL_METHOD_VERSION = "tumbling-e-2down1up-4afc-v2"
DISTANCE_MIN_VIEWING_MM = 1500
DISTANCE_MAX_VIEWING_MM = 6000
NEAR_VIEWING_MM = 400
SUPPORTED_MODULES = {"near_visual_acuity", "distance_visual_acuity"}
SUPPORTED_LATERALITIES = ("right", "left")
ORIENTATIONS = ("up", "right", "down", "left")
# "I can't see the letter": accepted on every trial and scored exactly like a wrong
# answer (the staircase steps the letter up). It removes the 25% chance of a lucky
# guess, so it can only make the threshold equal or more conservative, and it is
# stored separately so reports can tell an invisible letter from a misread one.
CANNOT_SEE = "cannot_see"
DEFAULT_START_LOGMAR = 1.0
DISTANCE_MIN_LOGMAR = 0.0
MIN_STEP_LOGMAR = 0.1
MIN_REVERSALS = 6
MAX_TRIALS = 40
MAX_EASY_LEVEL_INCORRECT = 3
EASY_LEVEL_MIN_TRIALS = 5


def initial_adaptive_state(minimum_logmar: float) -> dict[str, Any]:
    return {
        "trial_count": 0,
        "logmar": DEFAULT_START_LOGMAR,
        "minimum_logmar": round(minimum_logmar, 4),
        "consecutive_correct": 0,
        "last_direction": None,
        "reversals": [],
        "stop_reason": None,
    }


def trial_item_code(trial_number: int) -> str:
    return f"trial-{trial_number:04d}"


def make_trial(session_id: UUID, eye: str, trial_number: int, logmar: float) -> dict[str, Any]:
    seed_material = f"{session_id}:{eye}:{trial_number}:{PROTOCOL_VERSION}"
    seed = int.from_bytes(hashlib.sha256(seed_material.encode()).digest()[:8], "big")
    rng = random.Random(seed)
    target = rng.choice(ORIENTATIONS)
    # Four-alternative forced choice (protocol v2): all four orientations are
    # always offered, so guessing scores 25% instead of 50% and the staircase
    # converges in fewer trials. The order is shuffled so position carries no cue.
    choices = list(ORIENTATIONS)
    rng.shuffle(choices)
    return {
        "trial_id": trial_item_code(trial_number),
        "optotype": "tumbling_e",
        "logmar": round(logmar, 4),
        "orientation": target,
        "choices": choices,
    }


def advance_staircase(state: dict[str, Any], *, is_correct: bool) -> dict[str, Any]:
    """2-down/1-up staircase; exact algorithm is stored with protocol version 1."""
    next_state = dict(state)
    reversals = list(state["reversals"])
    current = float(state["logmar"])
    next_state["trial_count"] = int(state["trial_count"]) + 1
    next_state["stop_reason"] = None

    if is_correct:
        consecutive = int(state["consecutive_correct"]) + 1
        if consecutive == 2:
            proposed = max(float(state["minimum_logmar"]), current - MIN_STEP_LOGMAR)
            next_state["consecutive_correct"] = 0
            direction = "down"
        else:
            proposed = current
            next_state["consecutive_correct"] = consecutive
            direction = None
    else:
        proposed = min(DEFAULT_START_LOGMAR, current + MIN_STEP_LOGMAR)
        next_state["consecutive_correct"] = 0
        direction = "up"

    if direction is not None and proposed != current:
        previous_direction = state["last_direction"]
        if previous_direction is not None and previous_direction != direction:
            reversals.append(current)
        next_state["last_direction"] = direction

    next_state["logmar"] = round(proposed, 4)
    next_state["reversals"] = reversals

    if current == float(state["minimum_logmar"]) and direction == "down" and is_correct:
        next_state["logmar"] = current
        next_state["stop_reason"] = "below_renderable_range"
    elif next_state["trial_count"] >= MAX_TRIALS and len(reversals) < MIN_REVERSALS:
        next_state["stop_reason"] = "insufficient_reversals"
    elif len(reversals) >= MIN_REVERSALS:
        next_state["stop_reason"] = "threshold_reached"
    return next_state


def threshold_from_reversals(state: dict[str, Any]) -> float | None:
    reversals: Sequence[float] = state["reversals"]
    if len(reversals) < MIN_REVERSALS:
        return None
    latest = reversals[-MIN_REVERSALS:]
    return round(sum(latest) / len(latest), 4)


def easy_level_inconsistent(responses: Sequence[dict[str, Any]]) -> bool:
    easy = [row for row in responses if float(row["logmar"]) == DEFAULT_START_LOGMAR]
    incorrect = sum(not bool(row["is_correct"]) for row in easy)
    return len(easy) >= EASY_LEVEL_MIN_TRIALS and incorrect >= MAX_EASY_LEVEL_INCORRECT


def protocol_definition() -> dict[str, Any]:
    return {
        "protocol_key": PROTOCOL_KEY,
        "version": PROTOCOL_VERSION,
        "protocol_kind": "software_pilot_not_clinically_validated",
        "response_options": (
            "four orientations (4AFC) plus 'cannot_see', which is scored as incorrect"
        ),
        "supported_device_class": "laptop",
        "supported_modules": {
            "distance_visual_acuity": {
                "nominal_viewing_distance_mm": 3000,
                "accepted_viewing_distance_mm": [DISTANCE_MIN_VIEWING_MM, DISTANCE_MAX_VIEWING_MM],
                "distance_basis": (
                    "user-measured optical path, 1.5-6 m; a mirror may fold the path "
                    "(eyes-to-mirror plus mirror-to-screen) and the stimulus is then "
                    "rendered mirrored so the reflected E has the graded orientation"
                ),
            },
            "near_visual_acuity": {
                "nominal_viewing_distance_mm": 400,
                "distance_basis": "common near test distance; manually measured",
            },
        },
        "test_method": {
            "optotype": "custom vector Tumbling E; not a licensed font asset",
            "optotype_geometry": "5x5 grid, 5 arc-minute full height at logMAR 0",
            "response_format": (
                "four-alternative forced choice; all orientations offered, order randomised"
            ),
            "adaptive_rule": "2-down/1-up staircase, 0.1 logMAR step",
            "target_probability_correct": 0.707,
            "threshold": "mean of the latest 6 reversal levels",
            "minimum_reversals": MIN_REVERSALS,
            "maximum_trials_per_eye": MAX_TRIALS,
            "starting_logmar": DEFAULT_START_LOGMAR,
            "distance_min_logmar": DISTANCE_MIN_LOGMAR,
            "rendering_minimum_device_pixels": 10,
            "easy_level_consistency_trials": EASY_LEVEL_MIN_TRIALS,
            "easy_level_incorrect_limit": MAX_EASY_LEVEL_INCORRECT,
            "randomization": (
                "deterministic SHA-256 seed of exam, eye, trial number, protocol version"
            ),
        },
        "limitations": [
            "Not clinically validated; software quality is not clinical accuracy.",
            "Display width and viewing distance are user-measured and reported.",
            "Stimulus answer keys are returned to the browser renderer; responses are not "
            "independently verified.",
            "Camera monitoring estimates only relative face movement, never physical distance.",
            "Ambient illuminance and display luminance cannot be verified by the browser.",
            "Not a diagnosis, comprehensive eye examination, or prescription.",
        ],
        "disabled_modules": {
            "myopia_estimation": (
                "Smartphone moving-device refraction method not transferable to a stationary "
                "laptop; patent and clinical review required."
            ),
            "astigmatism": "No laptop-validated method implemented.",
            "colour_vision": "No reviewed screening protocol implemented.",
            "contrast_sensitivity": "No calibrated display luminance protocol implemented.",
            "hypermetropia": "Research only; disabled.",
        },
    }
