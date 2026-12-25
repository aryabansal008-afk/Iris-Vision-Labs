# ruff: noqa: E501
"""Amsler grid self-check for central visual distortion, one eye at a time.

A 10 cm square grid of 20 x 20 cells is shown at physical size (from the display
calibration) with a central fixation dot. Keeping the other eye covered and gaze on
the dot, the person marks any cells where lines look wavy, blurred, bent or missing,
and says whether the central dot itself stays visible.

The backend records only what was reported. A clear grid does not exclude macular
disease, and a reported distortion is a reason for examination, not a diagnosis.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from iris_api.modules.assessment.protocols.base import ModuleOutcome, Verdict, item_code

CELLS = 20
GRID_SIZE_MM = 100.0
NEAR_VIEWING_MM = 300.0
CENTRAL_HALF_WIDTH = 3  # cells each side of the centre counted as "central"


def _quadrant(index: int) -> str:
    row, col = divmod(index, CELLS)
    vertical = "upper" if row < CELLS // 2 else "lower"
    horizontal = "left" if col < CELLS // 2 else "right"
    return f"{vertical}_{horizontal}"


def _is_central(index: int) -> bool:
    row, col = divmod(index, CELLS)
    centre = CELLS // 2
    return (
        abs(row - centre + 0.5) <= CENTRAL_HALF_WIDTH
        and abs(col - centre + 0.5) <= CENTRAL_HALF_WIDTH
    )


class AmslerGridProtocol:
    key = "iris_amsler_grid"
    version = 1
    module = "amsler_grid"
    method_version = "amsler-20x20-selfmark-v1"
    lateralities = ("right", "left")
    title = "Amsler grid"
    evidence = [
        {
            "id": "AAO-AMSLER",
            "url": "https://www.aao.org/eye-health/tips-prevention/facts-about-amsler-grid-daily-vision-test",
            "use": "Standard Amsler grid instructions (one eye, 30 cm, reading correction, fixate the dot)",
        }
    ]

    def definition(self) -> dict[str, Any]:
        return {
            "protocol_key": self.key,
            "version": self.version,
            "module": self.module,
            "protocol_kind": "software_screening_not_clinically_validated",
            "stimulus": f"{CELLS}x{CELLS} grid, {GRID_SIZE_MM:.0f} mm square at physical size, central dot",
            "viewing_distance_mm": NEAR_VIEWING_MM,
            "response_format": "cells reported distorted or missing; whether the central dot stays visible",
            "limitations": [
                "Self-reported only; sensitivity depends on steady fixation and covering the other eye.",
                "A clear grid does not exclude macular disease.",
                "Physical size relies on the user-measured display width.",
            ],
        }

    def initial_state(self, calibration: dict[str, Any]) -> dict[str, Any]:
        return {"item_count": 0, "finished": False, "stop_reason": None}

    def next_item(self, exam_id: UUID, eye: str, state, calibration) -> dict[str, Any]:
        mm_per_px = float(calibration.get("mm_per_css_px") or 0.25)
        return {
            "item_id": item_code(1),
            "step": 1,
            "total_steps": 1,
            "stimulus": {
                "type": "amsler_grid",
                "cells": CELLS,
                "size_mm": GRID_SIZE_MM,
                "css_size_px": round(GRID_SIZE_MM / mm_per_px, 1),
                "viewing_distance_mm": NEAR_VIEWING_MM,
                "line_rgb": [20, 24, 40],
            },
            "prompt": "Look only at the centre dot. Mark any squares where the lines look wavy, blurred, bent or missing.",
            "choices": ["mark_cells", "none"],
            "is_practice": False,
        }

    def verify(self, exam_id, eye, state, calibration, answer) -> Verdict:
        raw = answer.get("marked", [])
        if not isinstance(raw, list) or len(raw) > CELLS * CELLS:
            raise ValueError("Marked cells must be a list of cell indices.")
        marked: list[int] = []
        for value in raw:
            if (
                not isinstance(value, int)
                or isinstance(value, bool)
                or not 0 <= value < CELLS * CELLS
            ):
                raise ValueError("Cell indices must be whole numbers inside the grid.")
            if value not in marked:
                marked.append(value)
        dot_visible = answer.get("central_dot_visible", True)
        if not isinstance(dot_visible, bool):
            raise ValueError("central_dot_visible must be true or false.")
        quadrants = sorted({_quadrant(i) for i in marked})
        central = sum(1 for i in marked if _is_central(i))
        return Verdict(
            None,
            {
                "marked": sorted(marked),
                "marked_count": len(marked),
                "central_count": central,
                "quadrants": quadrants,
                "central_dot_visible": dot_visible,
                "method_version": self.method_version,
            },
            {**state, "item_count": 1, "finished": True, "stop_reason": "grid_reviewed"},
        )

    def is_finished(self, state: dict[str, Any]) -> bool:
        return bool(state.get("finished"))

    def outcome(self, eye, state, responses) -> ModuleOutcome:
        if not responses:
            return ModuleOutcome(
                eye,
                "incomplete",
                None,
                None,
                "Grid not reviewed",
                ["amsler_incomplete"],
                "insufficient",
                {},
            )
        report = responses[-1]
        count = int(report.get("marked_count", 0))
        details = {
            "marked_count": count,
            "central_count": int(report.get("central_count", 0)),
            "quadrants": list(report.get("quadrants", [])),
            "central_dot_visible": bool(report.get("central_dot_visible", True)),
            "method_version": self.method_version,
        }
        flags: list[str] = []
        if not details["central_dot_visible"]:
            flags.append("amsler_central_dot_not_seen")
        if count > 0:
            flags.append("amsler_distortion_reported")
        if not flags:
            return ModuleOutcome(
                eye,
                "no_distortion_reported",
                0.0,
                "cells",
                "No distorted or missing squares reported; centre dot seen",
                [],
                "adequate",
                details,
            )
        where = ", ".join(q.replace("_", " ") for q in details["quadrants"]) or "centre"
        label = (
            f"{count} square{'s' if count != 1 else ''} reported distorted or missing ({where})"
            if count
            else "Centre dot reported not visible"
        )
        if count and not details["central_dot_visible"]:
            label += "; centre dot reported not visible"
        return ModuleOutcome(
            eye, "distortion_reported", float(count), "cells", label, flags, "adequate", details
        )
