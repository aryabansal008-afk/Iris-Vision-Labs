from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from iris_api.modules.examination.schemas import CalibrationRequest, ConsentRequest

ModuleCode = Literal[
    "near_visual_acuity",
    "distance_visual_acuity",
    "colour_vision",
    "contrast_sensitivity",
    "astigmatism",
    "amsler_grid",
    "eye_alignment",
    "red_reflex",
]


class AssessmentCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    modules: list[ModuleCode] | None = Field(default=None, min_length=1, max_length=8)
    device_class: Literal["laptop", "desktop"] = "laptop"


class AssessmentConsentRequest(ConsentRequest):
    pass


class AssessmentCalibrationRequest(CalibrationRequest):
    pass


class ModuleState(BaseModel):
    module: ModuleCode
    title: str
    exam_id: UUID | None = None
    status: str
    current_eye: str | None = None
    lateralities: list[str]
    engine: Literal["examination", "assessment"]
    step: int = 0
    total_steps: int | None = None
    viewing_distance_mm: float | None = None
    mirror: bool = False


class AssessmentResponse(BaseModel):
    id: UUID
    status: str
    device_class: str | None
    calibration_status: str | None
    configuration_fingerprint: str | None
    consent_copy: str
    modules: list[ModuleState]
    current_module: ModuleCode | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    clinical_validation_status: Literal["not_validated"] = "not_validated"


class AssessmentAction(BaseModel):
    message: str
    assessment: AssessmentResponse


class CalibrationOutcome(BaseModel):
    status: Literal["passed", "failed", "unsupported"]
    reasons: list[str]
    warnings: list[str]
    mm_per_css_px: float | None = None
    minimum_renderable_logmar: float | None = None
    device_configuration_fingerprint: str | None = None
    assessment: AssessmentResponse


class ItemResponse(BaseModel):
    module: ModuleCode
    eye: str
    item_id: str
    step: int
    total_steps: int | None
    stimulus: dict[str, Any]
    prompt: str
    choices: list[str]
    method_version: str


class AnswerRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_id: str = Field(min_length=1, max_length=40)
    answer: dict[str, Any]
    device_configuration_fingerprint: str = Field(min_length=16, max_length=64)


class AnswerResponse(BaseModel):
    message: str
    is_correct: bool | None
    module_status: str
    current_eye: str | None
    # Full assessment, rebuilt only when the module finished or moved to the other eye
    # (it queries every module); null on ordinary answers to keep them fast.
    assessment: AssessmentResponse | None = None
    # The item that follows in the same eye, so the client can show it without a second
    # request. Null when the module finished or moved to the other eye.
    next_item: ItemResponse | None = None


class AssessmentResultResponse(BaseModel):
    assessment_id: UUID
    status: str
    result_version: str | None
    result: dict[str, Any]


class AssessmentListItem(BaseModel):
    id: UUID
    status: str
    created_at: datetime
    completed_at: datetime | None
    modules: list[ModuleCode]
    summary: dict[str, Any]


class AssessmentListResponse(BaseModel):
    items: list[AssessmentListItem]
    total: int
    in_progress: AssessmentListItem | None = None
