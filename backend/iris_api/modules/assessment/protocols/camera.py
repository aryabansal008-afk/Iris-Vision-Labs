# ruff: noqa: E501  (clinical copy keeps its natural line length)
"""Webcam photo screens: corneal-reflection alignment (Hirschberg) and pupil reflex.

Both modules take ONE photograph with the laptop screen as the light source. The
browser locates the two irises locally, measures a handful of numbers inside each
eye and sends only those numbers; no image leaves the device and none is stored.

- Eye alignment: the bright reflection of the screen on each cornea should sit at the
  same place relative to the pupil in both eyes. A displaced reflection in one eye is
  the classic Hirschberg sign of a misaligned eye (roughly 15 prism dioptres per mm).
- Pupil reflex: with the room dark and the screen flashed white, the colour inside
  each pupil is compared between eyes. A whitish reflection, or a clear difference
  between the eyes, is a reason for prompt examination. A webcam is not coaxial with
  its light source, so a normal red reflex is often NOT captured; the screen reports
  "could not evaluate" rather than guessing.

The backend only validates and scores the numbers it receives. It cannot verify that
they came from a real photograph, so these modules are labelled as self-administered
and never contribute a "normal" finding on their own.
"""

from __future__ import annotations

import math
from typing import Any
from uuid import UUID

from iris_api.modules.assessment.protocols.base import ModuleOutcome, Verdict, item_code

MIN_IRIS_RADIUS_PX = 10.0
# Normalised reflex offsets are in iris radii (iris radius ~6 mm). 0.1 unit ~ 0.6 mm
# ~ 9 prism dioptres by Hirschberg's rule, a conventional screening threshold.
ALIGNMENT_ASYMMETRY_THRESHOLD = 0.10
HIRSCHBERG_PD_PER_MM = 15.0
IRIS_RADIUS_MM = 6.0
REFLEX_BRIGHTNESS_DIFF = 45.0
REFLEX_REDNESS_DIFF = 0.15
WHITE_REFLEX_MIN_BRIGHTNESS = 140.0
WHITE_REFLEX_MAX_SATURATION = 0.22


def _number(value: Any, name: str, low: float, high: float) -> float:
    if isinstance(value, bool) or not isinstance(value, int | float) or not math.isfinite(value):
        raise ValueError(f"{name} must be a number.")
    if not low <= float(value) <= high:
        raise ValueError(f"{name} is outside the accepted range.")
    return float(value)


def _capture_item(purpose: str, prompt: str, instructions: list[str]) -> dict[str, Any]:
    return {
        "item_id": item_code(1),
        "step": 1,
        "total_steps": 1,
        "stimulus": {
            "type": "camera_capture",
            "purpose": purpose,
            "screen_flash": purpose == "pupil_reflex",
            "instructions": instructions,
        },
        "prompt": prompt,
        "choices": ["capture", "unavailable"],
        "is_practice": False,
    }


def _finished(state: dict[str, Any], reason: str) -> dict[str, Any]:
    return {**state, "item_count": 1, "finished": True, "stop_reason": reason}


class EyeAlignmentProtocol:
    key = "iris_eye_alignment_photo"
    version = 1
    module = "eye_alignment"
    method_version = "hirschberg-corneal-reflex-webcam-v1"
    lateralities = ("both",)
    title = "Eye alignment photo"
    evidence = [
        {
            "id": "HIRSCHBERG",
            "url": "https://www.ncbi.nlm.nih.gov/books/NBK559178/",
            "use": "Corneal light reflex test principle and the ~15 prism dioptre per mm conversion",
        }
    ]

    def definition(self) -> dict[str, Any]:
        return {
            "protocol_key": self.key,
            "version": self.version,
            "module": self.module,
            "protocol_kind": "software_screening_not_clinically_validated",
            "stimulus": "one webcam photograph while fixating the camera; screen is the light source",
            "measurement": "corneal reflection offset from the iris centre, per eye, in iris radii; computed in the browser",
            "decision_rule": f"inter-eye offset difference > {ALIGNMENT_ASYMMETRY_THRESHOLD} iris radii flags asymmetry",
            "limitations": [
                "Only detects an obvious manifest deviation while fixating the camera; small or intermittent deviations are missed.",
                "Measurements come from the person's own camera and are not independently verified.",
                "Not a cover test and not a diagnosis of strabismus.",
            ],
        }

    def initial_state(self, calibration: dict[str, Any]) -> dict[str, Any]:
        return {"item_count": 0, "finished": False, "stop_reason": None}

    def next_item(self, exam_id: UUID, eye: str, state, calibration) -> dict[str, Any]:
        return _capture_item(
            "corneal_reflex",
            "Look straight at the camera lens with both eyes open, then take the photo.",
            [
                "Sit about 50 cm from the screen with your face evenly lit by it.",
                "Remove glasses if you can; keep both eyes wide open.",
                "Look at the camera lens, not the screen, when you press capture.",
            ],
        )

    def verify(self, exam_id, eye, state, calibration, answer) -> Verdict:
        status = str(answer.get("status", "")).lower()
        if status == "unavailable":
            reason = str(answer.get("reason", "camera_unavailable"))[:80]
            return Verdict(
                None,
                {"status": "unavailable", "reason": reason, "method_version": self.method_version},
                _finished(state, reason),
            )
        if status != "measured":
            raise ValueError("status must be 'measured' or 'unavailable'.")
        eyes: dict[str, dict[str, float | bool]] = {}
        for side in ("right", "left"):
            raw = answer.get(side)
            if not isinstance(raw, dict):
                raise ValueError(f"Measurements for the {side} eye are missing.")
            found = raw.get("reflex_found")
            if not isinstance(found, bool):
                raise ValueError("reflex_found must be true or false.")
            eyes[side] = {
                "reflex_found": found,
                "iris_radius_px": _number(raw.get("iris_radius_px"), "iris_radius_px", 1, 2000),
                "reflex_dx": _number(raw.get("reflex_dx", 0.0), "reflex_dx", -2, 2),
                "reflex_dy": _number(raw.get("reflex_dy", 0.0), "reflex_dy", -2, 2),
            }
        quality = (
            answer.get("image_quality") if isinstance(answer.get("image_quality"), dict) else {}
        )
        face_count = int(_number(quality.get("face_count", 1), "face_count", 0, 10))
        return Verdict(
            None,
            {
                "status": "measured",
                **eyes,
                "face_count": face_count,
                "method_version": self.method_version,
            },
            _finished(state, "photo_measured"),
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
                "No photo taken",
                ["alignment_incomplete"],
                "insufficient",
                {},
            )
        r = responses[-1]
        details: dict[str, Any] = {"method_version": self.method_version}
        if r.get("status") != "measured":
            details["reason"] = r.get("reason")
            return ModuleOutcome(
                eye,
                "could_not_evaluate",
                None,
                None,
                "Camera check not available; alignment not evaluated",
                ["alignment_not_evaluated"],
                "insufficient",
                details,
            )
        right, left = r["right"], r["left"]
        details.update({"right": right, "left": left, "face_count": r.get("face_count")})
        if r.get("face_count", 1) != 1 or not (right["reflex_found"] and left["reflex_found"]):
            return ModuleOutcome(
                eye,
                "could_not_evaluate",
                None,
                None,
                "The screen reflection could not be found in both eyes; alignment not evaluated",
                ["alignment_not_evaluated"],
                "insufficient",
                details,
            )
        asymmetry = math.hypot(
            right["reflex_dx"] - left["reflex_dx"], right["reflex_dy"] - left["reflex_dy"]
        )
        approx_pd = asymmetry * IRIS_RADIUS_MM * HIRSCHBERG_PD_PER_MM
        details.update(
            {
                "asymmetry_iris_radii": round(asymmetry, 4),
                "approximate_prism_dioptres": round(approx_pd, 1),
            }
        )
        reliability = (
            "reduced"
            if min(right["iris_radius_px"], left["iris_radius_px"]) < MIN_IRIS_RADIUS_PX
            else "adequate"
        )
        if asymmetry > ALIGNMENT_ASYMMETRY_THRESHOLD:
            return ModuleOutcome(
                eye,
                "asymmetric_corneal_reflections",
                round(asymmetry, 4),
                "iris_radii",
                f"The screen reflection sits differently in the two eyes (about {approx_pd:.0f} prism dioptres by Hirschberg's rule)",
                ["asymmetric_corneal_reflections"],
                reliability,
                details,
            )
        return ModuleOutcome(
            eye,
            "symmetric_corneal_reflections",
            round(asymmetry, 4),
            "iris_radii",
            "The screen reflection sits in the same place in both eyes on this photo",
            [],
            reliability,
            details,
        )


class RedReflexProtocol:
    key = "iris_pupil_reflex_photo"
    version = 1
    module = "red_reflex"
    method_version = "pupil-reflex-webcam-flash-v1"
    lateralities = ("both",)
    title = "Pupil reflex photo"
    evidence = [
        {
            "id": "AAP-RED-REFLEX",
            "url": "https://publications.aap.org/pediatrics/article/122/6/1401/71937/Red-Reflex-Examination-in-Neonates-Infants-and",
            "use": "Red reflex examination rationale; leukocoria and asymmetry as referral criteria",
        }
    ]

    def definition(self) -> dict[str, Any]:
        return {
            "protocol_key": self.key,
            "version": self.version,
            "module": self.module,
            "protocol_kind": "software_screening_not_clinically_validated",
            "stimulus": "one webcam photograph in a dark room with the screen flashed white",
            "measurement": "mean colour inside each pupil, computed in the browser",
            "decision_rule": "a whitish pupil, or a clear brightness/redness difference between the eyes, is flagged",
            "limitations": [
                "A webcam is not coaxial with its light, so a normal red reflex is frequently not captured; most results are 'could not evaluate'.",
                "Room light, make-up, glasses and camera processing all change the colours.",
                "Not a substitute for a red reflex examination with an ophthalmoscope.",
            ],
        }

    def initial_state(self, calibration: dict[str, Any]) -> dict[str, Any]:
        return {"item_count": 0, "finished": False, "stop_reason": None}

    def next_item(self, exam_id: UUID, eye: str, state, calibration) -> dict[str, Any]:
        return _capture_item(
            "pupil_reflex",
            "Darken the room, look at the camera, and take the photo when the screen flashes.",
            [
                "Turn the room lights off and wait a few seconds so your pupils widen.",
                "Sit about 40 cm from the screen, glasses off, looking at the camera lens.",
                "The screen turns white for a moment; keep still until the photo is taken.",
            ],
        )

    def verify(self, exam_id, eye, state, calibration, answer) -> Verdict:
        status = str(answer.get("status", "")).lower()
        if status == "unavailable":
            reason = str(answer.get("reason", "camera_unavailable"))[:80]
            return Verdict(
                None,
                {"status": "unavailable", "reason": reason, "method_version": self.method_version},
                _finished(state, reason),
            )
        if status != "measured":
            raise ValueError("status must be 'measured' or 'unavailable'.")
        eyes: dict[str, dict[str, Any]] = {}
        for side in ("right", "left"):
            raw = answer.get(side)
            if not isinstance(raw, dict):
                raise ValueError(f"Measurements for the {side} eye are missing.")
            found = raw.get("pupil_found")
            if not isinstance(found, bool):
                raise ValueError("pupil_found must be true or false.")
            rgb = raw.get("mean_rgb", [0, 0, 0])
            if not isinstance(rgb, list) or len(rgb) != 3:
                raise ValueError("mean_rgb must be three numbers.")
            eyes[side] = {
                "pupil_found": found,
                "pupil_radius_px": _number(
                    raw.get("pupil_radius_px", 0), "pupil_radius_px", 0, 2000
                ),
                "mean_rgb": [_number(c, "mean_rgb", 0, 255) for c in rgb],
            }
        ambient = _number(answer.get("ambient_brightness", 0), "ambient_brightness", 0, 255)
        return Verdict(
            None,
            {
                "status": "measured",
                **eyes,
                "ambient_brightness": ambient,
                "method_version": self.method_version,
            },
            _finished(state, "photo_measured"),
        )

    def is_finished(self, state: dict[str, Any]) -> bool:
        return bool(state.get("finished"))

    @staticmethod
    def _describe(rgb: list[float]) -> dict[str, float]:
        r, g, b = rgb
        brightness = (r + g + b) / 3
        peak = max(rgb)
        saturation = 0.0 if peak == 0 else (peak - min(rgb)) / peak
        redness = 0.0 if (r + g + b) == 0 else r / (r + g + b)
        return {
            "brightness": round(brightness, 1),
            "saturation": round(saturation, 3),
            "redness": round(redness, 3),
        }

    def outcome(self, eye, state, responses) -> ModuleOutcome:
        if not responses:
            return ModuleOutcome(
                eye,
                "incomplete",
                None,
                None,
                "No photo taken",
                ["red_reflex_incomplete"],
                "insufficient",
                {},
            )
        r = responses[-1]
        details: dict[str, Any] = {"method_version": self.method_version}
        if r.get("status") != "measured":
            details["reason"] = r.get("reason")
            return ModuleOutcome(
                eye,
                "could_not_evaluate",
                None,
                None,
                "Camera check not available; pupil reflex not evaluated",
                ["red_reflex_not_evaluated"],
                "insufficient",
                details,
            )
        right, left = r["right"], r["left"]
        details.update(
            {"right": right, "left": left, "ambient_brightness": r.get("ambient_brightness")}
        )
        if not (right["pupil_found"] and left["pupil_found"]):
            return ModuleOutcome(
                eye,
                "could_not_evaluate",
                None,
                None,
                "Both pupils could not be located; pupil reflex not evaluated",
                ["red_reflex_not_evaluated"],
                "insufficient",
                details,
            )
        if float(r.get("ambient_brightness", 0)) > 90:
            details["reason"] = "room_too_bright"
            return ModuleOutcome(
                eye,
                "could_not_evaluate",
                None,
                None,
                "The room was too bright for a pupil reflex photo; not evaluated",
                ["red_reflex_not_evaluated"],
                "insufficient",
                details,
            )
        dr, dl = self._describe(right["mean_rgb"]), self._describe(left["mean_rgb"])
        details.update({"right_summary": dr, "left_summary": dl})
        flags: list[str] = []
        for summary in (dr, dl):
            if (
                summary["brightness"] >= WHITE_REFLEX_MIN_BRIGHTNESS
                and summary["saturation"] <= WHITE_REFLEX_MAX_SATURATION
            ):
                flags.append("white_pupil_reflection_captured")
                break
        if (
            abs(dr["brightness"] - dl["brightness"]) > REFLEX_BRIGHTNESS_DIFF
            or abs(dr["redness"] - dl["redness"]) > REFLEX_REDNESS_DIFF
        ):
            flags.append("asymmetric_pupil_reflection")
        asymmetry = round(abs(dr["brightness"] - dl["brightness"]), 1)
        if flags:
            return ModuleOutcome(
                eye,
                "reflex_asymmetry_or_white_reflex",
                asymmetry,
                "brightness_difference",
                "The two pupils look different, or one looks whitish, on this photo",
                flags,
                "reduced",
                details,
            )
        return ModuleOutcome(
            eye,
            "no_asymmetry_captured",
            asymmetry,
            "brightness_difference",
            "No difference between the pupils was captured (webcam view; limited sensitivity)",
            [],
            "reduced",
            details,
        )
