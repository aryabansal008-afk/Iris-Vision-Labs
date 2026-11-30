from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CategoryOut(BaseModel):
    id: UUID
    slug: str
    name: str
    description: str | None = None
    article_count: int


class SourceOut(BaseModel):
    id: UUID
    organization: str
    title: str
    url: str
    published_at: datetime | None
    updated_at: datetime | None
    claim_scope: str | None = None


class ArticleCardOut(BaseModel):
    id: UUID
    slug: str
    title: str
    summary: str
    category: CategoryOut | None
    reading_time_minutes: int
    published_at: datetime
    reviewed_at: datetime | None
    review_status: str
    medical_review_status: Literal["not_medically_reviewed"] = "not_medically_reviewed"
    is_featured: bool
    source_count: int


class ArticleDetailOut(ArticleCardOut):
    body: dict[str, Any]
    sources: list[SourceOut]
    related: list[ArticleCardOut] = Field(default_factory=list)


class ArticlePage(BaseModel):
    items: list[ArticleCardOut]
    page: int
    page_size: int
    total: int
    pages: int


class AssistanceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    task: Literal["article_simplification", "language_accessibility", "myth_clarification"]
    locale: str = Field(default="en", pattern=r"^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$")
    accessibility_preferences: list[str] = Field(default_factory=list, max_length=8)


class AssistanceOut(BaseModel):
    status: Literal["available", "fallback"]
    message: str
    source_references: list[SourceOut] = Field(default_factory=list)
    prompt_version: str = "insights-assistance-v1"
