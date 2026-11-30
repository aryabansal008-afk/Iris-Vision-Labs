from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class OutcomeSummary(BaseModel):
    eye: Literal["right", "left"]
    kind: str
    value: float | None = None
    unit: str | None = None
    clinical_validation_status: str = "not_validated"


class HistoryItem(BaseModel):
    report_id: UUID
    exam_id: UUID
    report_version: str
    module: str
    session_status: str
    is_synthetic: bool
    generated_at: datetime
    event_label: str
    measurement_quality: str
    outcomes: list[OutcomeSummary]


class HistoryResponse(BaseModel):
    items: list[HistoryItem]
    total: int
    synthetic_only: bool


class TrendPoint(BaseModel):
    report_id: UUID
    generated_at: datetime
    value: float
    unit: Literal["logMAR"]
    is_synthetic: bool


class TrendsResponse(BaseModel):
    metric: Literal["visual_acuity_logmar_pilot"] = "visual_acuity_logmar_pilot"
    clinical_validation_status: Literal["not_validated"] = "not_validated"
    is_synthetic: bool = True
    right_eye: list[TrendPoint]
    left_eye: list[TrendPoint]
    numeric_measurements_available: bool
    unavailable_reason: str | None = None


class PreferencesResponse(BaseModel):
    locale: str
    accessibility_preferences: list[str]


class PreferencesUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    locale: str = Field(default="en", pattern=r"^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$")
    accessibility_preferences: list[str] = Field(default_factory=list, max_length=8)
