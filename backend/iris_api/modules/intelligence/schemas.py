from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from iris_api.modules.adaption.schemas import AssistanceResult


class _AssistanceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    locale: Literal["en", "hi"] = "en"
    accessibility_preferences: list[
        Literal["plain_language", "large_text", "screen_reader", "short_steps", "voice_guidance"]
    ] = Field(default_factory=list, max_length=5)


class ExaminationGuidanceRequest(_AssistanceRequest):
    examination_id: UUID


class CalibrationAssistanceRequest(_AssistanceRequest):
    examination_id: UUID


class ReportExplanationRequest(_AssistanceRequest):
    report_id: UUID
    question_code: Literal[
        "visual_acuity_meaning", "why_inconclusive", "why_repeat", "relevant_education"
    ]


class EducationalAssistanceRequest(_AssistanceRequest):
    article_slug: str = Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=160)
    task: Literal["simplify", "language_adaptation", "myth_clarification", "recommendations"]


class IntelligenceResponse(AssistanceResult):
    pass
