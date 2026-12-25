"""Astigmatism screening with a clock-dial (fan) chart, one eye at a time.

The person looks at twelve equally dark radial line groups and reports either that all
lines look equally dark or which line group looks darkest. Each eye is asked twice with
the response buttons shuffled; the two answers must agree (same line, or a neighbouring
line) for the report to count as consistent.

This can only say that someone *reported* an asymmetry. It does not measure cylinder
power or axis and cannot replace refraction.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from iris_api.modules.assessment.protocols.base import (
    ModuleOutcome,
    Verdict,
    item_code,
    seeded_rng,
)

PRESENTATIONS = 2
SPOKES = 12


def _line_class(hour: int) -> int:
    """Lines pass through the centre, so 1 and 7 o'clock are the same line."""
    return (hour - 1) % 6


class AstigmatismProtocol:
    key = "iris_astigmatism_screen"
    version = 1
    module = "astigmatism"
    method_version = "clock-dial-fan-repeat-v1"
    lateralities = ("right", "left")
    title = "Astigmatism screening"
    evidence = [
        {
            "id": "AAO-ASTIGMATISM",
            "url": "https://www.aao.org/eye-health/diseases/what-is-astigmatism",
            "use": "Plain-language description of astigmatism and the need for refraction",
        },
        {
            "id": "FAN-DIAL-CLASSIC",
            "url": "https://www.ncbi.nlm.nih.gov/books/NBK582142/",
            "use": "Fan/clock-dial subjective refraction principle (qualitative use only)",
        },
    ]

    def definition(self) -> dict[str, Any]:
        return {
            "protocol_key": self.key,
            "version": self.version,
            "module": self.module,
            "protocol_kind": "software_screening_not_clinically_validated",
            "stimulus": f"{SPOKES}-spoke clock dial; each spoke is three parallel dark lines",
            "presentations_per_eye": PRESENTATIONS,
            "response_format": "all lines equal, or the darkest line (1 to 12 o'clock)",
            "consistency_rule": "both presentations agree within one neighbouring line",
            "limitations": [
                "Reports subjective asymmetry only; no cylinder power or axis is measured.",
                "Uncorrected blur, accommodation and screen angle can change the answer.",
                "Not a refraction and not a prescription.",
            ],
        }

    def initial_state(self, calibration: dict[str, Any]) -> dict[str, Any]:
        return {"item_count": 0, "finished": False, "stop_reason": None}

    def next_item(self, exam_id: UUID, eye: str, state, calibration) -> dict[str, Any]:
        number = int(state["item_count"]) + 1
        rng = seeded_rng(exam_id, "astigmatism", eye, number, self.version)
        hours = list(range(1, SPOKES + 1))
        rng.shuffle(hours)
        return {
            "item_id": item_code(number),
            "step": number,
            "total_steps": PRESENTATIONS,
            "stimulus": {
                "type": "clock_dial",
                "spokes": SPOKES,
                "rotation_deg": 0,
                "line_rgb": [20, 24, 40],
                "css_diameter_px": 420,
            },
            "prompt": "Do all the lines look equally dark? If not, which looks darkest?",
            "choices": ["uniform", *[str(hour) for hour in hours]],
            "is_practice": False,
        }

    def verify(self, exam_id, eye, state, calibration, answer) -> Verdict:
        number = int(state["item_count"]) + 1
        selected = str(answer.get("selected", "")).lower()
        if selected != "uniform":
            if not selected.isdigit() or not 1 <= int(selected) <= SPOKES:
                raise ValueError("Choose 'uniform' or a clock position from 1 to 12.")
        next_state = {
            **state,
            "item_count": number,
            "finished": number >= PRESENTATIONS,
            "stop_reason": "presentations_complete" if number >= PRESENTATIONS else None,
        }
        return Verdict(
            None,
            {
                "presentation": number,
                "selected": selected,
                "line_class": None if selected == "uniform" else _line_class(int(selected)),
                "method_version": self.method_version,
            },
            next_state,
        )

    def is_finished(self, state: dict[str, Any]) -> bool:
        return bool(state.get("finished"))

    def outcome(self, eye, state, responses) -> ModuleOutcome:
        details = {
            "presentations": len(responses),
            "answers": [r["selected"] for r in responses],
            "method_version": self.method_version,
        }
        if len(responses) < PRESENTATIONS:
            return ModuleOutcome(
                eye,
                "incomplete",
                None,
                None,
                "Screening not completed",
                ["astigmatism_incomplete"],
                "insufficient",
                details,
            )
        classes = [r.get("line_class") for r in responses]
        if all(c is None for c in classes):
            return ModuleOutcome(
                eye,
                "no_asymmetry_reported",
                None,
                None,
                "All lines reported equally dark on both presentations",
                [],
                "adequate",
                details,
            )
        if any(c is None for c in classes):
            return ModuleOutcome(
                eye,
                "inconsistent",
                None,
                None,
                "Answers differed between presentations; result inconclusive",
                ["astigmatism_inconsistent"],
                "reduced",
                details,
            )
        a, b = int(classes[0]), int(classes[1])
        if min((a - b) % 6, (b - a) % 6) <= 1:
            hour = int(responses[0]["selected"])
            return ModuleOutcome(
                eye,
                "asymmetry_reported",
                float(hour),
                "clock_hour",
                f"Darker lines reported near {hour} o'clock on both presentations",
                ["reported_line_asymmetry"],
                "adequate",
                details,
            )
        return ModuleOutcome(
            eye,
            "inconsistent",
            None,
            None,
            "Different lines reported darkest; result inconclusive",
            ["astigmatism_inconsistent"],
            "reduced",
            details,
        )
