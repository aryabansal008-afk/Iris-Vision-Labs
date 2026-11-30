from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class AssistanceOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=800)
    source_ids: list[str] = Field(max_length=5)
    abstained: bool
    locale: Literal["en", "hi"]


class AssistanceResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["available", "fallback"]
    message: str
    source_ids: list[str] = Field(default_factory=list)
    model_id: str | None = None
    prompt_version: str = "adaptive-intelligence-v2"


class SafeTaskInput(BaseModel):
    """Only backend-authored identifiers/state may cross the Adaption boundary."""

    model_config = ConfigDict(extra="forbid")

    task: Literal[
        "exam_assistance",
        "calibration_explanation",
        "education_recommendation",
        "report_explanation",
        "language_accessibility",
        "article_simplification",
        "myth_clarification",
    ]
    state_code: str = Field(pattern=r"^[a-z0-9_.-]{1,80}$")
    state_summary: str = Field(max_length=1200)
    locale: Literal["en", "hi"] = "en"
    accessibility_preferences: list[
        Literal["plain_language", "large_text", "screen_reader", "short_steps", "voice_guidance"]
    ] = Field(default_factory=list, max_length=5)
    source_ids: list[str] = Field(default_factory=list, max_length=8)


def output_json_schema() -> dict[str, object]:
    return AssistanceOutput.model_json_schema()
