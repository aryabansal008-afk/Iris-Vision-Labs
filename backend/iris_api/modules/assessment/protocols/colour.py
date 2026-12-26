"""Original pseudo-isochromatic colour-vision screening plates.

These are IRIS-authored plates, not Ishihara plates (which are copyrighted). A digit is
drawn with dots whose hue sits on the red/orange side while the background dots sit on
the yellow-green/green side. Lightness is jittered identically in both groups so the
digit cannot be read from brightness alone. Two control plates use a lightness
difference instead of a hue difference, so a person who misses the controls most likely
has a display or comprehension problem rather than a colour-vision difference.

The SVG is rendered on the server and the answer key never leaves the backend. The
display's colour profile is unknown, so the result is a screening signal only.
"""

from __future__ import annotations

import colorsys
import math
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from iris_api.modules.assessment.protocols.base import (
    ModuleOutcome,
    Verdict,
    item_code,
    seeded_rng,
)
from iris_api.modules.assessment.protocols.digits import point_in_digit

PLATE_COUNT = 14
CONTROL_PLATES = {1, PLATE_COUNT}
SCREENING_PLATES = PLATE_COUNT - len(CONTROL_PLATES)
DIGITS = "0123456789"
FLAG_THRESHOLD = 4  # misses on screening plates
BORDERLINE_THRESHOLD = 2


def _hsl_hex(h: float, s: float, light: float) -> str:
    r, g, b = colorsys.hls_to_rgb(h / 360, light / 100, s / 100)
    return f"#{round(r * 255):02x}{round(g * 255):02x}{round(b * 255):02x}"


@dataclass(frozen=True, slots=True)
class PlateSpec:
    number: int
    digit: str
    kind: str  # control | screening
    palette: str  # luminance | protan_deutan_a | protan_deutan_b


def _plate_specs(exam_id: UUID) -> list[PlateSpec]:
    rng = seeded_rng(exam_id, "colour", "plates", ColourVisionProtocol.version)
    digits = list(DIGITS)
    rng.shuffle(digits)
    specs: list[PlateSpec] = []
    for number in range(1, PLATE_COUNT + 1):
        digit = digits[(number - 1) % len(digits)]
        if number in CONTROL_PLATES:
            specs.append(PlateSpec(number, digit, "control", "luminance"))
        else:
            palette = "protan_deutan_a" if number % 2 == 0 else "protan_deutan_b"
            specs.append(PlateSpec(number, digit, "screening", palette))
    return specs


def _colours(palette: str, rng) -> tuple[str, str]:
    """Return (figure colour, background colour) for one dot pair sampled from a palette."""
    lightness_steps = (46, 54, 62, 70, 76)
    if palette == "luminance":
        hue = rng.uniform(80, 130)
        return _hsl_hex(hue, rng.uniform(40, 55), rng.choice((24, 30, 36))), _hsl_hex(
            hue + rng.uniform(-10, 10), rng.uniform(40, 55), rng.choice((64, 70, 76))
        )
    light = rng.choice(lightness_steps)
    if palette == "protan_deutan_a":
        figure = _hsl_hex(rng.uniform(8, 36), rng.uniform(52, 66), light)
        background = _hsl_hex(rng.uniform(70, 125), rng.uniform(42, 58), light)
    else:
        figure = _hsl_hex(rng.uniform(344, 380) % 360, rng.uniform(48, 62), light)
        background = _hsl_hex(rng.uniform(95, 150), rng.uniform(42, 58), light)
    return figure, background


def render_plate(exam_id: UUID, spec: PlateSpec) -> str:
    rng = seeded_rng(exam_id, "colour", "dots", spec.number, ColourVisionProtocol.version)
    size = 320.0
    centre = size / 2
    disk_radius = 152.0
    box = (70.0, 60.0, 180.0, 200.0)  # digit box x, y, w, h
    radii = (3.4, 4.4, 5.6, 7.0, 8.8, 10.8)
    weights = (26, 24, 20, 15, 10, 5)
    gap = 1.4
    placed: list[tuple[float, float, float]] = []
    # Spatial hash: two dots can only collide if they are within 2 * max radius + gap of
    # each other, so each candidate is checked against the 3x3 neighbouring cells instead
    # of every dot placed so far. Same RNG draws and same accept/reject decisions as the
    # all-pairs check, so plates are byte-for-byte identical, about 10x faster.
    cell = 2 * max(radii) + gap
    grid: dict[tuple[int, int], list[tuple[float, float, float]]] = {}
    attempts = 0
    while attempts < 26000 and len(placed) < 1400:
        attempts += 1
        radius = rng.choices(radii, weights)[0]
        angle = rng.uniform(0, math.tau)
        distance = disk_radius * math.sqrt(rng.random())
        x = centre + math.cos(angle) * distance
        y = centre + math.sin(angle) * distance
        if math.hypot(x - centre, y - centre) + radius > disk_radius:
            continue
        cx, cy = int(x // cell), int(y // cell)
        if any(
            math.hypot(x - px, y - py) < radius + pr + gap
            for gx in (cx - 1, cx, cx + 1)
            for gy in (cy - 1, cy, cy + 1)
            for px, py, pr in grid.get((gx, gy), ())
        ):
            continue
        placed.append((x, y, radius))
        grid.setdefault((cx, cy), []).append((x, y, radius))
    circles: list[str] = []
    for x, y, radius in placed:
        inside = point_in_digit(spec.digit, (x - box[0]) / box[2], (y - box[1]) / box[3])
        figure, background = _colours(spec.palette, rng)
        fill = figure if inside else background
        circles.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{radius:.1f}" fill="{fill}"/>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size:.0f} {size:.0f}" '
        'role="img" aria-label="Colour vision screening plate">'
        f'<circle cx="{centre}" cy="{centre}" r="{disk_radius + 4}" fill="#f4efe6"/>'
        + "".join(circles)
        + "</svg>"
    )


class ColourVisionProtocol:
    key = "iris_colour_vision_screen"
    version = 1
    module = "colour_vision"
    method_version = "iris-pseudoisochromatic-14-plate-v1"
    lateralities = ("both",)
    title = "Colour vision screening"
    evidence = [
        {
            "id": "BIRCH-1997",
            "url": "https://doi.org/10.1046/j.1475-1313.1997.97000227.x",
            "use": "Pseudo-isochromatic plate screening principles and failure-count conventions",
        },
        {
            "id": "NEI-COLOR-BLINDNESS",
            "url": "https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/color-blindness",
            "use": "Plain-language description of colour-vision deficiency and when to seek care",
        },
    ]

    def definition(self) -> dict[str, Any]:
        return {
            "protocol_key": self.key,
            "version": self.version,
            "module": self.module,
            "protocol_kind": "software_screening_not_clinically_validated",
            "plates": PLATE_COUNT,
            "control_plates": sorted(CONTROL_PLATES),
            "design": (
                "IRIS-authored vanishing-digit plates; red/orange figure dots against "
                "yellow-green/green background dots with matched lightness jitter"
            ),
            "response_format": "five-alternative choice: four digits or 'no digit visible'",
            "scoring": {
                "flag_threshold_misses": FLAG_THRESHOLD,
                "borderline_threshold_misses": BORDERLINE_THRESHOLD,
                "controls_required": "both control plates must be correct for a valid screen",
            },
            "limitations": [
                "Not Ishihara plates and not a diagnostic colour-vision test.",
                "Display colour profile, brightness and ambient light are not measured.",
                "Cannot distinguish protan from deutan or detect tritan deficiency.",
                "A flagged screen means a professional colour-vision assessment is advisable.",
            ],
        }

    def initial_state(self, calibration: dict[str, Any]) -> dict[str, Any]:
        return {"item_count": 0, "finished": False, "stop_reason": None}

    def _spec(self, exam_id: UUID, number: int) -> PlateSpec:
        return _plate_specs(exam_id)[number - 1]

    def _choices(self, exam_id: UUID, spec: PlateSpec) -> list[str]:
        rng = seeded_rng(exam_id, "colour", "choices", spec.number, self.version)
        others = [digit for digit in DIGITS if digit != spec.digit]
        rng.shuffle(others)
        choices = [spec.digit, *others[:3]]
        rng.shuffle(choices)
        return [*choices, "none"]

    def next_item(
        self, exam_id: UUID, eye: str, state: dict[str, Any], calibration: dict[str, Any]
    ) -> dict[str, Any]:
        number = int(state["item_count"]) + 1
        spec = self._spec(exam_id, number)
        return {
            "item_id": item_code(number),
            "step": number,
            "total_steps": PLATE_COUNT,
            "stimulus": {"type": "svg", "markup": render_plate(exam_id, spec)},
            "prompt": "Which number do you see in the circle?",
            "choices": self._choices(exam_id, spec),
            "is_practice": False,
        }

    def verify(self, exam_id, eye, state, calibration, answer) -> Verdict:
        number = int(state["item_count"]) + 1
        spec = self._spec(exam_id, number)
        selected = str(answer.get("selected", "")).strip().lower()
        choices = self._choices(exam_id, spec)
        if selected not in choices:
            raise ValueError("Select one of the offered answers.")
        is_correct = selected == spec.digit
        next_state = {
            **state,
            "item_count": number,
            "finished": number >= PLATE_COUNT,
            "stop_reason": "all_plates_answered" if number >= PLATE_COUNT else None,
        }
        return Verdict(
            is_correct,
            {
                "plate_number": number,
                "plate_kind": spec.kind,
                "palette": spec.palette,
                "selected": selected,
                "target": spec.digit,
                "is_correct": is_correct,
                "method_version": self.method_version,
            },
            next_state,
        )

    def is_finished(self, state: dict[str, Any]) -> bool:
        return bool(state.get("finished"))

    def outcome(self, eye, state, responses) -> ModuleOutcome:
        controls = [row for row in responses if row.get("plate_kind") == "control"]
        screening = [row for row in responses if row.get("plate_kind") == "screening"]
        control_ok = len(controls) == len(CONTROL_PLATES) and all(
            row["is_correct"] for row in controls
        )
        correct = sum(1 for row in screening if row["is_correct"])
        misses = len(screening) - correct
        details = {
            "screening_plates": len(screening),
            "screening_correct": correct,
            "screening_missed": misses,
            "control_plates_correct": control_ok,
            "method_version": self.method_version,
        }
        if len(screening) < SCREENING_PLATES:
            return ModuleOutcome(
                eye,
                "incomplete",
                None,
                None,
                "Screening not completed",
                ["colour_vision_incomplete"],
                "insufficient",
                details,
            )
        if not control_ok:
            return ModuleOutcome(
                eye,
                "invalid_controls",
                None,
                None,
                "Control plates not read correctly; result not interpretable",
                ["colour_vision_controls_failed"],
                "insufficient",
                details,
            )
        value = round(correct / len(screening), 3)
        if misses >= FLAG_THRESHOLD:
            return ModuleOutcome(
                eye,
                "possible_red_green_difficulty",
                value,
                "fraction_correct",
                "Possible red-green colour discrimination difficulty (screening signal)",
                ["possible_red_green_colour_difficulty"],
                "adequate",
                details,
            )
        if misses >= BORDERLINE_THRESHOLD:
            return ModuleOutcome(
                eye,
                "borderline",
                value,
                "fraction_correct",
                "Borderline result; repeat on a calibrated display or seek a formal test",
                ["colour_vision_borderline"],
                "reduced",
                details,
            )
        return ModuleOutcome(
            eye,
            "no_difficulty_detected",
            value,
            "fraction_correct",
            "No red-green difficulty detected on this screen",
            [],
            "adequate",
            details,
        )
