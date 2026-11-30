"""Seed the editorial landing page with traceable backend content.

Revision ID: 7f30a4d6c291
Revises: e49eb67704d3
"""

import json
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "7f30a4d6c291"
down_revision: str | Sequence[str] | None = "e49eb67704d3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

LANDING = {
    "nav": {
        "tagline": "VISION CARE WITHOUT BARRIERS",
        "scan": "Scan",
        "scan_href": "/scan",
        "insights": "Insights",
        "insights_href": "/#insights",
        "science": "Science",
        "science_href": "/#science",
        "login": "Demo login",
        "login_href": "/login",
        "start": "Start a vision check",
    },
    "hero": {
        "eyebrow": "Vision care without barriers",
        "headline": "A clearer first step begins with you.",
        "summary": "IRIS is an accessible, single device experience for preliminary vision screening with careful calibration, clear limitations and no special optical attachments.",  # noqa: E501
        "primary": "Start a vision check",
        "primary_href": "/scan",
        "secondary": "Explore how it works",
        "secondary_href": "#how-it-works",
        "limitation": "A preliminary screening experience. Not a diagnosis or spectacle prescription.",  # noqa: E501
        "status": "Laptop screening pilot · results depend on supported device conditions",
        "caption": "A new perspective, assembled from light",
    },
    "sections": [
        {
            "id": "vision-context",
            "number": "01",
            "eyebrow": "A global need",
            "title": "A first step can make care easier to reach.",
            "body": "Vision difficulties affect people across the world. Access to an eye-care professional remains essential; a digital screening can only offer a preliminary signal.",  # noqa: E501
            "aside": "One global figure. One important reminder: access to professional eye care remains essential.",  # noqa: E501
            "statistic": {
                "value": "2.2B+",
                "label": "people have near or distance vision impairment worldwide",
                "source_label": "World Health Organization · 2026",
                "source_url": "https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment",  # noqa: E501
                "published": "2026-02-10",
            },
        },
        {
            "id": "introducing-iris",
            "number": "02",
            "eyebrow": "Introducing IRIS",
            "title": "One device. One browser. A more accessible starting point.",
            "body": "IRIS brings a guided preliminary vision screening to a supported laptop, without a second device or specialized optical attachments. It is designed to pause when its conditions are not met.",  # noqa: E501
            "bullets": [
                "Use one supported laptop and browser",
                "Calibrate the screen and viewing position",
                "Receive a screening report only when the backend finds enough evidence",
            ],
        },
        {
            "id": "science",
            "number": "03",
            "eyebrow": "Scientific foundation",
            "title": "Measured carefully. Communicated honestly.",
            "body": "The laptop pilot uses calibrated on-screen optotypes and deterministic response scoring. Camera-based positioning checks run locally in the browser. Software tests establish repeatability of code—not clinical accuracy.",  # noqa: E501
            "bullets": [
                "No spectacle prescription or diagnosis",
                "No result when calibration or response quality is inadequate",
                "This pilot has not been clinically validated",
            ],
        },
    ],
    "walkthrough": {
        "eyebrow": "One step at a time",
        "label": "A guided screening sequence",
        "title": "A screening experience built around the conditions that matter.",
        "steps": [
            {
                "number": "01",
                "title": "Calibrate",
                "body": "Set physical screen size and follow camera-assisted positioning guidance on the same device.",  # noqa: E501
            },
            {
                "number": "02",
                "title": "Test each eye",
                "body": "Follow backend-directed optotype prompts for one eye at a time, with the supported response controls.",  # noqa: E501
            },
            {
                "number": "03",
                "title": "Verify quality",
                "body": "The examination pauses if device conditions change or the evidence is not adequate.",  # noqa: E501
            },
            {
                "number": "04",
                "title": "Review your report",
                "body": "See backend-calculated supported results, quality notes, limits and guidance on seeking professional care.",  # noqa: E501
            },
        ],
    },
    "insights_heading": {
        "eyebrow": "IRIS / INSIGHTS",
        "title": "Read from sources you can trace.",
        "description": "Educational source previews · Open the original resource to read more",
        "read_label": "Open source",
    },
    "intelligence": {
        "eyebrow": "IRIS Adaptive Intelligence",
        "title": "Helpful context, within clear boundaries.",
        "body": "The service contract supports assistance with examination guidance and plain-language explanations. The Adaption runtime is not configured in this build, so deterministic guidance remains in place.",  # noqa: E501
        "capabilities": [
            "Explain calibration and device-readiness states",
            "Adapt supported instructions for clarity and accessibility",
            "Offer grounded educational context when verified sources are available",
        ],
        "status": "Runtime not connected in this build",
    },
    "access": {
        "eyebrow": "Access by design",
        "title": "A calm experience that meets you where the browser can.",
        "body": "Guests can begin without creating an account. IRIS is currently configured for supported laptops; a smartphone screening, multilingual content and offline examination are not available in this pilot.",  # noqa: E501
        "items": [
            {"title": "Guest-first access", "status": "Available"},
            {"title": "Single-device laptop flow", "status": "Pilot"},
            {"title": "Spoken prompts", "status": "Browser support varies"},
            {"title": "Multilingual screening", "status": "Not available"},
            {"title": "Offline examination", "status": "Not available"},
        ],
    },
    "articles": [
        {
            "title": "Blindness and vision impairment",
            "summary": "Explore the WHO overview of vision impairment and its global impact.",
            "category": "Global vision",
            "href": "https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment",  # noqa: E501
            "source_name": "World Health Organization",
            "source_url": "https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment",  # noqa: E501
            "published": "2026-02-10",
            "image": "/images/iris-lens-editorial.jpg",
            "image_alt": "Clear optical glass catching soft blue and lavender light",
        },
        {
            "title": "Get a dilated eye exam",
            "summary": "Learn from the National Eye Institute about comprehensive dilated eye exams.",  # noqa: E501
            "category": "Eye care basics",
            "href": "https://www.nei.nih.gov/eye-health-information/healthy-vision/finding-eye-doctor/get-dilated-eye-exam",  # noqa: E501
            "source_name": "National Eye Institute",
            "source_url": "https://www.nei.nih.gov/eye-health-information/healthy-vision/finding-eye-doctor/get-dilated-eye-exam",  # noqa: E501
            "published": "2025-11-26",
            "image": "/images/iris-exam-editorial.jpg",
            "image_alt": "Trial lens frame and lenses arranged in soft daylight",
        },
        {
            "title": "Comprehensive adult medical eye evaluation",
            "summary": "Read the American Academy of Ophthalmology practice-pattern resource.",
            "category": "Clinical reference",
            "href": "https://www.aao.org/education/clinical-statement/comprehensive-adult-medical-eye-evaluation-ppp",  # noqa: E501
            "source_name": "American Academy of Ophthalmology",
            "source_url": "https://www.aao.org/education/clinical-statement/comprehensive-adult-medical-eye-evaluation-ppp",  # noqa: E501
            "published": "2025",
            "image": "/images/iris-science-editorial.jpg",
            "image_alt": "Clear lens resting beside an abstract unmarked optical diagram",
        },
    ],
    "trust": {
        "eyebrow": "Trust, by design",
        "title": "Your privacy and the limits of a screen matter.",
        "items": [
            {
                "title": "Camera stays local",
                "body": "Camera frames and facial meshes are processed in the browser and are not uploaded by this experience.",  # noqa: E501
            },
            {
                "title": "No invented measurements",
                "body": "IRIS shows only supported backend results; it does not create a number when screening conditions are inadequate.",  # noqa: E501
            },
            {
                "title": "Professional eye care matters",
                "body": "A screening cannot replace a comprehensive examination by an eye-care professional.",  # noqa: E501
            },
        ],
    },
    "bento": {
        "eyebrow": "The IRIS ecosystem",
        "title": "A thoughtful path from screening to understanding.",
        "tiles": [
            {
                "title": "IRIS Scan",
                "body": "Supported single-device preliminary screening.",
                "status": "Laptop pilot",
                "href": "/scan",
            },
            {
                "title": "IRIS Monitor",
                "body": "Longitudinal report comparison and monitoring.",
                "status": "Planned",
                "href": "/#ecosystem",
            },
            {
                "title": "IRIS Insights",
                "body": "Educational reading linked to authoritative sources.",
                "status": "Source previews",
                "href": "/#insights",
            },
            {
                "title": "Adaptive Intelligence",
                "body": "Contextual assistance under a non-diagnostic boundary.",
                "status": "Runtime not connected",
                "href": "/#intelligence",
            },
            {
                "title": "Accessibility",
                "body": "Guest access and browser-dependent spoken guidance.",
                "status": "Current pilot",
                "href": "/#accessibility",
            },
            {
                "title": "IRIS Connect",
                "body": "Professional referral infrastructure.",
                "status": "Future direction",
                "href": "/#ecosystem",
            },
        ],
    },
    "final": {
        "eyebrow": "Begin with a clear view",
        "title": "Take a careful first step.",
        "body": "Start IRIS Scan as a guest on a supported laptop. The experience will tell you when its conditions are not suitable.",  # noqa: E501
        "action": "Start a vision check",
        "action_href": "/scan",
    },
    "footer": {
        "brand": "Vision care without barriers.",
        "limitation": "IRIS provides preliminary screening only. It is not a diagnosis, prescription or substitute for professional eye care.",  # noqa: E501
        "credit": "© IRIS · Vision Care Without Barriers",  # noqa: E501
        "links": [
            {"label": "Scan", "href": "/scan"},
            {"label": "Insights", "href": "#insights"},
            {"label": "Scientific sources", "href": "#references"},
            {"label": "Privacy", "href": "#trust"},
            {"label": "Accessibility", "href": "#accessibility"},
            {"label": "Project information", "href": "#about"},
        ],
    },
}


def upgrade() -> None:
    conn = op.get_bind()
    row = (
        conn.execute(sa.text("SELECT body FROM content_items WHERE slug='home' AND locale='en'"))
        .mappings()
        .first()
    )
    if row is None:
        raise RuntimeError("Expected seeded home content before editorial content migration")
    body = dict(row["body"])
    body["landing"] = LANDING
    body["headline"] = LANDING["hero"]["headline"]
    body["eyebrow"] = LANDING["hero"]["eyebrow"]
    body["primary_action"] = LANDING["hero"]["primary"]
    body["scan_status"] = LANDING["hero"]["status"]
    conn.execute(
        sa.text(
            "UPDATE content_items SET body=:body, summary=:summary, title=:title, content_version=2, updated_at=now() WHERE slug='home' AND locale='en'"  # noqa: E501
        ),
        {
            "body": json.dumps(body),
            "summary": LANDING["hero"]["summary"],
            "title": "IRIS — Vision Care Without Barriers",
        },
    )


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        sa.text(
            """UPDATE content_items
            SET body = body - 'landing' || jsonb_build_object(
                'headline', 'See the world. See it clearly.',
                'eyebrow', 'Vision care without barriers',
                'primary_action', 'Start a vision check',
                'scan_status', 'Screening protocols are not yet enabled.'
            ),
            summary = 'Accessible preliminary vision screening, designed for a single device. IRIS is not a diagnosis or prescription tool.',  # noqa: E501
            content_version = 1,
            updated_at = now()
            WHERE slug='home' AND locale='en'"""  # noqa: E501
        )
    )
