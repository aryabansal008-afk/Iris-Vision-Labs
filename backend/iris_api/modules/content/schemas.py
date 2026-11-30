from pydantic import BaseModel, ConfigDict


class HomeContent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slug: str
    eyebrow: str
    headline: str
    summary: str
    primary_action: str
    scan_status: str
    about_label: str
    about_title: str
    about_summary: str
    insights_label: str
    insights_title: str
    insights_summary: str
    limitation: str
    footer_brand: str
    footer_limit: str
    content_version: int
    landing: dict[str, object]
