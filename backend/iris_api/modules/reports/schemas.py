from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ReportRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    report_id: UUID
    exam_id: UUID
    report_version: str
    session_status: str
    is_synthetic: bool
    generated_at: datetime
    report: dict[str, Any]
