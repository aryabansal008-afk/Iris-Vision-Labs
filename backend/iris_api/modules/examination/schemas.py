from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

ModuleCode = Literal["near_visual_acuity", "distance_visual_acuity"]
Direction = Literal["up", "right", "down", "left"]
# A direction, or an explicit "I can't see the letter" (scored as incorrect).
ResponseChoice = Literal["up", "right", "down", "left", "cannot_see"]


class ExamCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    module: ModuleCode
    device_class: Literal["laptop"]


class ConsentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    accepted: bool
    consent_version: Literal["iris-exam-consent-v1"]


class ExamSessionResponse(BaseModel):
    id: UUID
    status: str
    module: str
    protocol_key: str
    protocol_version: int
    consent_copy: str
    clinical_validation_status: Literal["not_validated"] = "not_validated"
    current_eye: str | None = None
    is_synthetic: bool
    created_at: datetime
    completed_at: datetime | None = None


class ExamGuideResponse(BaseModel):
    protocol_key: str
    protocol_version: int
    clinical_validation_status: Literal["not_validated"] = "not_validated"
    guide: dict[str, Any]


class EnvironmentChecks(BaseModel):
    model_config = ConfigDict(extra="forbid")

    room_lighting_even: bool
    screen_free_of_glare: bool
    screen_brightness_at_max: bool
    browser_fullscreen: bool


class CalibrationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_width_mm: float = Field(gt=100, le=1200)
    screen_css_width: int = Field(ge=320, le=12000)
    screen_css_height: int = Field(ge=240, le=8000)
    viewport_css_width: int = Field(ge=320, le=12000)
    viewport_css_height: int = Field(ge=240, le=8000)
    device_pixel_ratio: float = Field(gt=0.4, le=8)
    visual_viewport_scale: float = Field(gt=0.5, le=3)
    viewing_distance_mm: float = Field(gt=100, le=10000)
    # Optical path for the distance acuity module (eyes to screen, or eyes to
    # mirror plus mirror to screen). None means the module is not in this run.
    distance_viewing_distance_mm: float | None = Field(default=None, gt=100, le=10000)
    # The person watches the screen in a mirror; the distance stimulus is rendered
    # mirrored so its reflection has the orientation that is graded.
    mirror: bool = False
    device_orientation: Literal["landscape-primary", "landscape-secondary"]
    environment: EnvironmentChecks
    camera_access_granted: bool
    camera_relative_position_stable: bool
    camera_sample_count: int = Field(ge=0, le=10000)
    camera_face_present_fraction: float = Field(ge=0, le=1)
    camera_exposure_in_band: bool


class CalibrationResponse(BaseModel):
    status: Literal["passed", "failed", "unsupported"]
    reasons: list[str]
    measurement_basis: Literal["user_reported_physical_measurement"]
    mm_per_css_px: float | None = None
    minimum_renderable_logmar: float | None = None
    device_configuration_fingerprint: str | None = None
    exam: ExamSessionResponse


class StartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    device_configuration_fingerprint: str = Field(pattern=r"^[a-f0-9]{64}$")


class PauseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason_code: Literal[
        "camera_position_changed",
        "distance_may_have_changed",
        "environment_changed",
        "display_configuration_changed",
    ]


class AssistanceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    task: Literal[
        "exam_assistance",
        "calibration_explanation",
        "report_explanation",
        "language_accessibility",
    ]
    question_code: (
        Literal[
            "visual_acuity_meaning",
            "why_inconclusive",
            "why_repeat",
            "relevant_education",
        ]
        | None
    ) = None
    locale: str = Field(default="en", pattern=r"^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$")
    accessibility_preferences: list[str] = Field(default_factory=list, max_length=8)


class AssistanceResponse(BaseModel):
    status: Literal["available", "fallback"]
    message: str
    source_ids: list[str]
    model_id: str | None = None
    prompt_version: str


class TrialResponseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    trial_id: str = Field(pattern=r"^trial-[0-9]{4}$")
    selected_direction: ResponseChoice
    device_configuration_fingerprint: str = Field(pattern=r"^[a-f0-9]{64}$")


class QualityCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    device_configuration_fingerprint: str = Field(pattern=r"^[a-f0-9]{64}$")
    camera_access_granted: bool
    camera_relative_position_stable: bool
    camera_face_present_fraction: float = Field(ge=0, le=1)
    camera_exposure_in_band: bool


class QualityResponse(BaseModel):
    status: Literal["pass", "fail", "warning", "incomplete"]
    checks: list[dict[str, str | bool | int | float]]
    session_status: str
    clinical_accuracy: Literal["not_validated"] = "not_validated"


class ExamActionResponse(BaseModel):
    message: str
    exam: ExamSessionResponse
    # Set by POST /responses while the same eye is still testing: the next trial, so the
    # client can show it without a second request. Null everywhere else.
    next_trial: TrialResponse | None = None


class TrialResponse(BaseModel):
    trial_id: str
    eye: Literal["right", "left"]
    module: ModuleCode
    optotype: Literal["tumbling_e"]
    orientation: Direction
    choices: list[Direction]
    logmar: float
    physical_height_mm: float
    css_height_px: float
    stroke_width_css_px: float
    step: int
    method_version: str


class ReportResponse(BaseModel):
    report_id: UUID
    exam_id: UUID
    report_version: str
    session_status: str
    is_synthetic: bool
    report: dict[str, object]


# ExamActionResponse refers to TrialResponse, defined after it.
ExamActionResponse.model_rebuild()
