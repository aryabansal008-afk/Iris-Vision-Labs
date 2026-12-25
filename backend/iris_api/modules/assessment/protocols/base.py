"""Shared protocol contract for the screening modules that run inside an Assessment.

Each module owns its item generation, answer verification and scoring. Items are
derived deterministically from (exam id, eye, item number, protocol version) so a
response can be verified without trusting anything the browser sends back.
"""

from __future__ import annotations

import hashlib
import random
from dataclasses import dataclass, field
from typing import Any, Protocol
from uuid import UUID


def seeded_rng(*parts: object) -> random.Random:
    material = ":".join(str(part) for part in parts)
    seed = int.from_bytes(hashlib.sha256(material.encode()).digest()[:8], "big")
    return random.Random(seed)


def item_code(number: int) -> str:
    return f"item-{number:04d}"


@dataclass(slots=True)
class Verdict:
    """Result of checking one answer against the item it belongs to."""

    is_correct: bool | None
    response_value: dict[str, Any]
    next_state: dict[str, Any]


@dataclass(slots=True)
class ModuleOutcome:
    """Backend-scored outcome for one eye (or both eyes) of one module."""

    eye: str
    kind: str
    value: float | None
    unit: str | None
    label: str
    flags: list[str] = field(default_factory=list)
    reliability: str = "adequate"
    details: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        return {
            "eye": self.eye,
            "kind": self.kind,
            "value": self.value,
            "unit": self.unit,
            "label": self.label,
            "flags": list(self.flags),
            "reliability": self.reliability,
            "clinical_validation_status": "not_validated",
            "details": dict(self.details),
        }


class ScreeningProtocol(Protocol):
    key: str
    version: int
    module: str
    method_version: str
    lateralities: tuple[str, ...]
    title: str
    evidence: list[dict[str, str]]

    def definition(self) -> dict[str, Any]: ...

    def initial_state(self, calibration: dict[str, Any]) -> dict[str, Any]: ...

    def next_item(
        self, exam_id: UUID, eye: str, state: dict[str, Any], calibration: dict[str, Any]
    ) -> dict[str, Any]: ...

    def verify(
        self,
        exam_id: UUID,
        eye: str,
        state: dict[str, Any],
        calibration: dict[str, Any],
        answer: dict[str, Any],
    ) -> Verdict: ...

    def is_finished(self, state: dict[str, Any]) -> bool: ...

    def outcome(
        self, eye: str, state: dict[str, Any], responses: list[dict[str, Any]]
    ) -> ModuleOutcome: ...
