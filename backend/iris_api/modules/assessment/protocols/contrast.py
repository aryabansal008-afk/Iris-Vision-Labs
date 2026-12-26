"""Contrast-sensitivity screening with a large Tumbling E at descending nominal contrast.

Method: for each eye, three trials per level (a Pelli-Robson style triplet) using a
four-alternative Tumbling E whose height is fixed at logMAR 1.0 for the calibrated
viewing distance. A level is passed when at least two of three orientations are
correct. Levels descend in contrast until a level is failed; the highest passed level
is the outcome.

"Can't see it" (``cannot_see``) is accepted alongside the four orientations and scored
as an incorrect response. It removes the 25% chance of a lucky guess, so it can only make
the estimate equal or more conservative, never better, and it is counted separately so a
report can say how often the letter was invisible rather than misread.

Honesty constraints:
- Letter grey levels are limited by 8-bit sRGB; the levels below are the nominal Weber
  contrasts that integer grey values actually produce on an ideal sRGB display.
- Display gamma, brightness and room light are unknown, so every value is a *nominal*
  screening estimate, not a clinical log contrast sensitivity.
"""

from __future__ import annotations

import math
from typing import Any
from uuid import UUID

from iris_api.modules.assessment.protocols.base import (
    ModuleOutcome,
    Verdict,
    item_code,
    seeded_rng,
)
from iris_api.modules.optics.geometry import stimulus_geometry

ORIENTATIONS = ("up", "right", "down", "left")
CANNOT_SEE = "cannot_see"
TRIALS_PER_LEVEL = 3
PASS_PER_LEVEL = 2
LETTER_LOGMAR = 1.0
# Integer sRGB greys on a white (255) background, coarsest to finest contrast.
GREY_LEVELS = (0, 145, 188, 209, 223, 233, 240, 245, 248, 250, 252, 253, 254)


def _srgb_to_linear(value: int) -> float:
    c = value / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def nominal_log_cs(grey: int) -> float:
    contrast = 1.0 - _srgb_to_linear(grey)
    return round(-math.log10(max(contrast, 1e-6)), 2)


LEVELS = tuple(
    {
        "index": index,
        "grey": grey,
        "weber_contrast": round(1.0 - _srgb_to_linear(grey), 4),
        "nominal_log_cs": nominal_log_cs(grey),
    }
    for index, grey in enumerate(GREY_LEVELS)
)
MAX_TRIALS = len(LEVELS) * TRIALS_PER_LEVEL


class ContrastSensitivityProtocol:
    key = "iris_contrast_sensitivity_screen"
    version = 1
    module = "contrast_sensitivity"
    method_version = "tumbling-e-triplet-descending-v1"
    lateralities = ("right", "left")
    title = "Contrast sensitivity screening"
    evidence = [
        {
            "id": "PELLI-ROBSON-1988",
            "url": "https://doi.org/10.1016/0275-5408(88)90025-8",
            "use": "Triplet-per-level letter chart design and 0.15 log unit step convention",
        },
        {
            "id": "SRGB-IEC61966",
            "url": "https://www.color.org/chardata/rgb/srgb.xalter",
            "use": "Nominal sRGB transfer function used to express integer greys as contrast",
        },
    ]

    def definition(self) -> dict[str, Any]:
        return {
            "protocol_key": self.key,
            "version": self.version,
            "module": self.module,
            "protocol_kind": "software_screening_not_clinically_validated",
            "optotype": "Tumbling E, logMAR 1.0 height at the calibrated viewing distance",
            "response_format": (
                "four-alternative choice plus 'can't see it', which is scored as incorrect"
            ),
            "levels": list(LEVELS),
            "trials_per_level": TRIALS_PER_LEVEL,
            "pass_rule": f"{PASS_PER_LEVEL} of {TRIALS_PER_LEVEL} correct",
            "stop_rule": "first failed level or ceiling reached",
            "limitations": [
                "Grey levels are nominal sRGB values; the display's gamma and brightness "
                "are not measured.",
                "8-bit quantisation prevents fine steps near white; the finest level is "
                "about 2.05 nominal.",
                "Not a clinical log contrast sensitivity measurement.",
            ],
        }

    def initial_state(self, calibration: dict[str, Any]) -> dict[str, Any]:
        return {
            "item_count": 0,
            "level_index": 0,
            "level_correct": 0,
            "level_trials": 0,
            "passed_level_index": None,
            "finished": False,
            "stop_reason": None,
            "full_contrast_errors": 0,
            "not_seen": 0,
        }

    def _orientation(self, exam_id: UUID, eye: str, number: int) -> str:
        return seeded_rng(exam_id, "contrast", eye, number, self.version).choice(ORIENTATIONS)

    def _geometry(self, calibration: dict[str, Any]) -> dict[str, float]:
        return stimulus_geometry(
            viewing_distance_mm=float(calibration["viewing_distance_mm"]),
            logmar=LETTER_LOGMAR,
            display_width_mm=float(calibration["display_width_mm"]),
            screen_width_css_px=int(calibration["screen_css_width"]),
            device_pixel_ratio=float(calibration["device_pixel_ratio"]),
        )

    def next_item(self, exam_id, eye, state, calibration) -> dict[str, Any]:
        number = int(state["item_count"]) + 1
        level = LEVELS[int(state["level_index"])]
        geometry = self._geometry(calibration)
        return {
            "item_id": item_code(number),
            "step": number,
            "total_steps": MAX_TRIALS,
            "stimulus": {
                "type": "tumbling_e",
                "orientation": self._orientation(exam_id, eye, number),
                "css_height_px": geometry["height_css_px"],
                "stroke_width_css_px": geometry["height_css_px"] / 5,
                "letter_rgb": [level["grey"]] * 3,
                "background_rgb": [255, 255, 255],
                "nominal_log_cs": level["nominal_log_cs"],
            },
            "prompt": "Which way does the open side of the E point?",
            "choices": [*ORIENTATIONS, CANNOT_SEE],
            "is_practice": False,
        }

    def verify(self, exam_id, eye, state, calibration, answer) -> Verdict:
        number = int(state["item_count"]) + 1
        selected = str(answer.get("selected", "")).lower()
        if selected not in (*ORIENTATIONS, CANNOT_SEE):
            raise ValueError(
                "Select one of the four orientations, or that you can't see the letter."
            )
        target = self._orientation(exam_id, eye, number)
        is_correct = selected == target
        level_index = int(state["level_index"])
        level = LEVELS[level_index]
        trials = int(state["level_trials"]) + 1
        correct = int(state["level_correct"]) + int(is_correct)
        full_errors = int(state["full_contrast_errors"]) + int(level_index == 0 and not is_correct)
        next_state = {
            **state,
            "item_count": number,
            "level_trials": trials,
            "level_correct": correct,
            "full_contrast_errors": full_errors,
            "not_seen": int(state.get("not_seen", 0)) + int(selected == CANNOT_SEE),
        }
        remaining = TRIALS_PER_LEVEL - trials
        if correct >= PASS_PER_LEVEL:
            next_state["passed_level_index"] = level_index
            if level_index + 1 >= len(LEVELS):
                next_state.update(finished=True, stop_reason="ceiling_reached")
            else:
                next_state.update(level_index=level_index + 1, level_trials=0, level_correct=0)
        elif correct + remaining < PASS_PER_LEVEL:
            next_state.update(finished=True, stop_reason="level_failed")
        return Verdict(
            is_correct,
            {
                "trial_number": number,
                "level_index": level_index,
                "nominal_log_cs": level["nominal_log_cs"],
                "weber_contrast": level["weber_contrast"],
                "selected": selected,
                "target": target,
                "is_correct": is_correct,
                "method_version": self.method_version,
            },
            next_state,
        )

    def is_finished(self, state: dict[str, Any]) -> bool:
        return bool(state.get("finished"))

    def outcome(self, eye, state, responses) -> ModuleOutcome:
        passed = state.get("passed_level_index")
        details = {
            "trials": int(state.get("item_count", 0)),
            "stop_reason": state.get("stop_reason"),
            "full_contrast_errors": int(state.get("full_contrast_errors", 0)),
            "not_seen": int(state.get("not_seen", 0)),
            "method_version": self.method_version,
            "scale": "nominal_srgb_weber_log_cs",
        }
        if not state.get("finished"):
            return ModuleOutcome(
                eye,
                "incomplete",
                None,
                None,
                "Screening not completed",
                ["contrast_incomplete"],
                "insufficient",
                details,
            )
        if passed is None:
            return ModuleOutcome(
                eye,
                "not_measurable",
                None,
                None,
                "Could not identify the full-contrast letter; result not interpretable",
                ["contrast_full_contrast_failed"],
                "insufficient",
                details,
            )
        value = LEVELS[int(passed)]["nominal_log_cs"]
        reliability = "reduced" if details["full_contrast_errors"] else "adequate"
        if state.get("stop_reason") == "ceiling_reached":
            label = f"Reached this display's finest level (nominal log CS {value})"
            flags: list[str] = []
        elif value >= 1.5:
            label = f"Nominal log CS {value}: within the typical screening band"
            flags = []
        elif value >= 1.05:
            label = f"Nominal log CS {value}: reduced on this screen"
            flags = ["reduced_contrast_sensitivity_screen"]
        else:
            label = f"Nominal log CS {value}: markedly reduced on this screen"
            flags = ["markedly_reduced_contrast_sensitivity_screen"]
        return ModuleOutcome(
            eye,
            "nominal_log_contrast_sensitivity",
            value,
            "log_cs_nominal",
            label,
            flags,
            reliability,
            details,
        )
