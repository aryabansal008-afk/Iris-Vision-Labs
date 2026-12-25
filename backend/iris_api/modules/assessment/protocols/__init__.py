"""Registry of backend-owned screening protocols that run inside an Assessment."""

from iris_api.modules.assessment.protocols.amsler import AmslerGridProtocol
from iris_api.modules.assessment.protocols.astigmatism import AstigmatismProtocol
from iris_api.modules.assessment.protocols.base import ModuleOutcome, ScreeningProtocol, Verdict
from iris_api.modules.assessment.protocols.camera import EyeAlignmentProtocol, RedReflexProtocol
from iris_api.modules.assessment.protocols.colour import ColourVisionProtocol
from iris_api.modules.assessment.protocols.contrast import ContrastSensitivityProtocol

PROTOCOLS: dict[str, ScreeningProtocol] = {
    protocol.module: protocol
    for protocol in (
        ColourVisionProtocol(),
        ContrastSensitivityProtocol(),
        AstigmatismProtocol(),
        AmslerGridProtocol(),
        EyeAlignmentProtocol(),
        RedReflexProtocol(),
    )
}

# Acuity keeps its own engine in modules/examination; it is referenced by module code only.
ACUITY_MODULES = ("distance_visual_acuity", "near_visual_acuity")
DEFAULT_MODULES = (
    "distance_visual_acuity",
    "near_visual_acuity",
    "contrast_sensitivity",
    "colour_vision",
    "astigmatism",
    "amsler_grid",
)
# Photo modules need the camera; the person opts in to them on the intro step.
CAMERA_MODULES = ("eye_alignment", "red_reflex")
ALL_MODULES = (*ACUITY_MODULES, *PROTOCOLS.keys())

__all__ = [
    "ACUITY_MODULES",
    "CAMERA_MODULES",
    "ALL_MODULES",
    "DEFAULT_MODULES",
    "PROTOCOLS",
    "ModuleOutcome",
    "ScreeningProtocol",
    "Verdict",
]
