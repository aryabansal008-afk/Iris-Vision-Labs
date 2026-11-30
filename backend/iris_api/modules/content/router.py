from copy import deepcopy
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from iris_api.core.config import get_settings
from iris_api.core.errors import DomainError
from iris_api.database.models import ContentItem
from iris_api.database.session import get_db
from iris_api.modules.content.schemas import HomeContent

router = APIRouter(prefix="/content", tags=["content"])


@router.get("/{slug}", response_model=HomeContent)
def get_content(slug: str, db: Annotated[Session, Depends(get_db)]) -> HomeContent:
    item = db.scalar(
        select(ContentItem).where(
            ContentItem.slug == slug,
            ContentItem.locale == "en",
            ContentItem.is_published.is_(True),
        )
    )
    if item is None:
        raise DomainError("CONTENT_NOT_FOUND", "Published content was not found.", 404)
    # Content is stored in Neon, while availability labels must describe the
    # backend's current verified configuration rather than a stale seed-time
    # snapshot. Copy JSON before tailoring the public response.
    body = deepcopy(item.body)
    if not isinstance(body.get("landing"), dict):
        raise DomainError(
            "CONTENT_VERSION_UNAVAILABLE",
            "The published landing content has not been upgraded.",
            503,
        )
    landing = body["landing"]
    settings = get_settings()
    adaption_ready = bool(
        settings.adaption_api_key
        and settings.adaption_model_id
        and settings.adaption_assistance_enabled
        and settings.adaption_cost_approved
    )
    intelligence = landing.get("intelligence")
    if isinstance(intelligence, dict):
        if adaption_ready:
            intelligence["body"] = (
                "Adaption provides contextual examination, calibration and report explanations. "
                "Educational articles remain available with their source references; AI-grounded "
                "retrieval is not enabled."
            )
            intelligence["status"] = "Adaption runtime connected"
            intelligence["capabilities"] = [
                "Explain calibration and device-readiness states after backend checks",
                "Adapt examination instructions for clarity and accessibility",
                "Explain backend-generated screening reports in plain language",
            ]
        else:
            intelligence["body"] = (
                "The service contract supports assistance with examination guidance and plain-"
                "language explanations. Adaption is not configured; deterministic guidance remains."
            )
            intelligence["status"] = "Runtime not connected"
    bento = landing.get("bento")
    tiles = bento.get("tiles") if isinstance(bento, dict) else None
    if isinstance(tiles, list) and len(tiles) > 3 and isinstance(tiles[3], dict):
        tiles[3]["status"] = "Runtime connected" if adaption_ready else "Runtime not connected"

    return HomeContent(
        slug=item.slug,
        eyebrow=body["eyebrow"],
        headline=body["headline"],
        summary=item.summary,
        primary_action=body["primary_action"],
        scan_status=body["scan_status"],
        about_label=body["about_label"],
        about_title=body["about_title"],
        about_summary=body["about_summary"],
        insights_label=body["insights_label"],
        insights_title=body["insights_title"],
        insights_summary=body["insights_summary"],
        limitation=body["limitation"],
        footer_brand=body["footer_brand"],
        footer_limit=body["footer_limit"],
        content_version=item.content_version,
        landing=landing,
    )
