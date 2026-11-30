"""Add database-backed Insights content and PostgreSQL full-text search.

Revision ID: 98bc33a1d72f
Revises: 7f30a4d6c291
"""

import hashlib
import json
from collections.abc import Sequence
from datetime import UTC, date, datetime, time
from pathlib import Path
from uuid import UUID

import sqlalchemy as sa
from alembic import op

revision: str = "98bc33a1d72f"
down_revision: str | Sequence[str] | None = "7f30a4d6c291"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SEED_SHA256 = "4fe26cc0999f0096df5c2da5f6d0c058129a78374167f5e80d78fd3b0686dd0b"
REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
if not (REPOSITORY_ROOT / "data" / "insights" / "seed_v1.json").exists():
    REPOSITORY_ROOT = REPOSITORY_ROOT.parent
SEED_PATH = REPOSITORY_ROOT / "data" / "insights" / "seed_v1.json"
ARTICLE_PUBLICATION_DATE = date(2026, 11, 29)


def _utc_datetime(value: str | None) -> datetime | None:
    if value is None:
        return None
    return datetime.combine(date.fromisoformat(value), time.min, tzinfo=UTC)


def upgrade() -> None:
    raw_seed = SEED_PATH.read_bytes()
    if hashlib.sha256(raw_seed).hexdigest() != SEED_SHA256:
        raise RuntimeError("Insights seed content does not match this immutable migration")
    seed = json.loads(raw_seed)
    conn = op.get_bind()

    op.add_column(
        "articles",
        sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column("categories", sa.Column("description", sa.Text(), nullable=True))
    op.create_index(
        "ix_articles_featured_published",
        "articles",
        ["is_featured", "published_at"],
    )
    op.execute(
        """CREATE INDEX ix_articles_search_document ON articles USING gin (
            to_tsvector('english', title || ' ' || summary || ' ' || body::text)
        )"""
    )

    category_ids: dict[str, UUID] = {}
    for category in seed["categories"]:
        category_id = UUID(f"22222222-0000-4000-8000-{len(category_ids) + 1:012d}")
        category_ids[category["slug"]] = category_id
        conn.execute(
            sa.text(
                """INSERT INTO categories (id, slug, name, description)
                VALUES (:id, :slug, :name, :description)"""
            ),
            {
                "id": category_id,
                "slug": category["slug"],
                "name": category["name"],
                "description": category["description"],
            },
        )

    sources: dict[str, dict[str, object]] = {}
    for source in seed["sources"]:
        sources[source["id"]] = source
        conn.execute(
            sa.text(
                """INSERT INTO medical_sources
                (id, organization, title, canonical_url, source_updated_at, review_status)
                VALUES (:id, :organization, :title, :url, :updated, 'pending')"""
            ),
            {
                "id": UUID(source["id"]),
                "organization": source["organization"],
                "title": source["title"],
                "url": source["url"],
                "updated": _utc_datetime(source["published_or_updated"]),
            },
        )

    for article in seed["articles"]:
        article_id = UUID(f"33333333-0000-4000-8000-{seed['articles'].index(article) + 1:012d}")
        body = {
            "sections": article["sections"],
            "reading_time_minutes": article["minutes"],
            "content_version": seed["version"],
        }
        conn.execute(
            sa.text(
                """INSERT INTO articles
                (id, category_id, slug, title, summary, body, review_status,
                 is_featured, published_at, content_version)
                VALUES (:id, :category_id, :slug, :title, :summary,
                        CAST(:body AS jsonb), 'pending', :featured, :published, :version)"""
            ),
            {
                "id": article_id,
                "category_id": category_ids[article["category"]],
                "slug": article["slug"],
                "title": article["title"],
                "summary": article["summary"],
                "body": json.dumps(body, ensure_ascii=False),
                "featured": article["featured"],
                "published": datetime.combine(ARTICLE_PUBLICATION_DATE, time.min, tzinfo=UTC),
                "version": seed["version"],
            },
        )
        for source_id in article["sources"]:
            source = sources[source_id]
            conn.execute(
                sa.text(
                    """INSERT INTO article_sources (article_id, medical_source_id, claim_scope)
                    VALUES (:article_id, :source_id, :claim_scope)"""
                ),
                {
                    "article_id": article_id,
                    "source_id": UUID(source_id),
                    "claim_scope": source["claim_scope"],
                },
            )


def downgrade() -> None:
    # Article and source rows are intentionally retained if code is rolled back.
    op.execute("DROP INDEX IF EXISTS ix_articles_search_document")
    op.drop_index("ix_articles_featured_published", table_name="articles")
    op.drop_column("articles", "is_featured")
    op.drop_column("categories", "description")
