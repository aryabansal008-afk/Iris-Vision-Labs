"""Create backend-owned content catalog and seed the non-clinical landing copy."""

import json
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_content_items"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "content_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=120), nullable=False, unique=True),
        sa.Column("locale", sa.String(length=16), nullable=False, server_default="en"),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("body", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("content_version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index("ix_content_items_slug", "content_items", ["slug"], unique=True)
    op.execute(
        sa.text(
            """
            INSERT INTO content_items
              (slug, locale, title, summary, body, is_published, content_version)
            VALUES
              (:slug, :locale, :title, :summary, CAST(:body AS jsonb), true, 1)
            """
        ).bindparams(
            slug="home",
            locale="en",
            title="IRIS — Vision Care Without Barriers",
            summary=(
                "Accessible preliminary vision screening, designed for a single device. "
                "IRIS is not a diagnosis or prescription tool."
            ),
            body=json.dumps(
                {
                    "eyebrow": "Vision care without barriers",
                    "headline": "See the world. See it clearly.",
                    "primary_action": "Start a vision check",
                    "scan_status": "Screening protocols are not yet enabled.",
                    "about_label": "Built for access",
                    "about_title": "A careful first step.",
                    "about_summary": (
                        "Any screening flow will depend on supported device capabilities and "
                        "verified calibration. When checks fail, IRIS will stop instead of "
                        "guessing."
                    ),
                    "insights_label": "IRIS Insights",
                    "insights_title": "Learn from reviewed sources.",
                    "insights_summary": (
                        "Educational content will be served by the backend with source and "
                        "review information."
                    ),
                    "limitation": (
                        "IRIS is a preliminary screening concept. It does not diagnose eye "
                        "conditions or provide a spectacle prescription."
                    ),
                    "footer_brand": "IRIS · Vision Care Without Barriers",
                    "footer_limit": "Preliminary screening only · Not a diagnosis or prescription",
                }
            ),
        )
    )


def downgrade() -> None:
    op.drop_index("ix_content_items_slug", table_name="content_items")
    op.drop_table("content_items")
