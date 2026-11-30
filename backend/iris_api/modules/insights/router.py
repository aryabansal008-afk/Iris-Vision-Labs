from math import ceil
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Text, cast, func, select
from sqlalchemy.orm import Session

from iris_api.core.config import get_settings
from iris_api.database.models import Article, ArticleSource, Category, MedicalSource
from iris_api.database.session import get_db
from iris_api.modules.insights.schemas import (
    ArticleCardOut,
    ArticleDetailOut,
    ArticlePage,
    AssistanceOut,
    AssistanceRequest,
    CategoryOut,
    SourceOut,
)

router = APIRouter(prefix="/insights", tags=["insights"])
PUBLIC_ARTICLE = Article.published_at.is_not(None) & Article.review_status.in_(
    ("pending", "approved")
)


def _source_rows(db: Session, article_id: UUID):
    return db.execute(
        select(MedicalSource, ArticleSource.claim_scope)
        .join(ArticleSource, ArticleSource.medical_source_id == MedicalSource.id)
        .where(
            ArticleSource.article_id == article_id,
            MedicalSource.review_status.in_(("pending", "approved")),
        )
        .order_by(MedicalSource.organization, MedicalSource.title)
    ).all()


def _source(source: MedicalSource, claim_scope: str | None = None) -> SourceOut:
    return SourceOut(
        id=source.id,
        organization=source.organization,
        title=source.title,
        url=source.canonical_url,
        published_at=source.published_at,
        updated_at=source.source_updated_at,
        claim_scope=claim_scope,
    )


def _card(db: Session, article: Article) -> ArticleCardOut:
    return _cards(db, [article])[0]


def _cards(db: Session, articles: list[Article]) -> list[ArticleCardOut]:
    if not articles:
        return []
    article_ids = [article.id for article in articles]
    category_ids = {article.category_id for article in articles if article.category_id}
    categories_by_id = {
        category.id: category
        for category in db.scalars(select(Category).where(Category.id.in_(category_ids))).all()
    }
    category_counts = dict(
        db.execute(
            select(Article.category_id, func.count(Article.id))
            .where(PUBLIC_ARTICLE, Article.category_id.in_(category_ids))
            .group_by(Article.category_id)
        ).all()
    )
    source_counts = dict(
        db.execute(
            select(ArticleSource.article_id, func.count(ArticleSource.medical_source_id))
            .join(MedicalSource, MedicalSource.id == ArticleSource.medical_source_id)
            .where(
                ArticleSource.article_id.in_(article_ids),
                MedicalSource.review_status.in_(("pending", "approved")),
            )
            .group_by(ArticleSource.article_id)
        ).all()
    )
    result = []
    for article in articles:
        category = categories_by_id.get(article.category_id)
        result.append(
            ArticleCardOut(
                id=article.id,
                slug=article.slug,
                title=article.title,
                summary=article.summary,
                category=(
                    CategoryOut(
                        id=category.id,
                        slug=category.slug,
                        name=category.name,
                        description=category.description,
                        article_count=category_counts.get(category.id, 0),
                    )
                    if category
                    else None
                ),
                reading_time_minutes=max(1, int(article.body.get("reading_time_minutes", 1))),
                published_at=article.published_at,
                reviewed_at=article.reviewed_at,
                review_status=article.review_status,
                is_featured=article.is_featured,
                source_count=source_counts.get(article.id, 0),
            )
        )
    return result


def _listing(db: Session, statement, page: int, page_size: int) -> ArticlePage:
    total = db.scalar(select(func.count()).select_from(statement.order_by(None).subquery())) or 0
    rows = db.scalars(statement.offset((page - 1) * page_size).limit(page_size)).all()
    return ArticlePage(
        items=_cards(db, rows),
        page=page,
        page_size=page_size,
        total=total,
        pages=ceil(total / page_size) if total else 0,
    )


def _base_articles(db: Session, category: str | None):
    statement = select(Article).where(PUBLIC_ARTICLE)
    if category:
        statement = statement.join(Category).where(Category.slug == category)
    return statement


@router.get("/categories", response_model=list[CategoryOut])
def categories(db: Session = Depends(get_db)):  # noqa: B008
    count = func.count(Article.id).filter(PUBLIC_ARTICLE).label("article_count")
    rows = db.execute(
        select(Category, count)
        .outerjoin(Article, Article.category_id == Category.id)
        .group_by(Category.id)
        .order_by(Category.name)
    ).all()
    return [
        CategoryOut(
            id=category.id,
            slug=category.slug,
            name=category.name,
            description=category.description,
            article_count=n,
        )
        for category, n in rows
    ]


@router.get("/articles", response_model=ArticlePage)
def articles(
    category: str | None = Query(default=None, min_length=1, max_length=120),
    sort: Literal["newest", "title"] = "newest",
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),  # noqa: B008
):
    statement = _base_articles(db, category)
    statement = statement.order_by(
        Article.title.asc() if sort == "title" else Article.published_at.desc(),
        Article.id,
    )
    return _listing(db, statement, page, page_size)


@router.get("/search", response_model=ArticlePage)
def search(
    q: str = Query(min_length=2, max_length=120),
    category: str | None = Query(default=None, min_length=1, max_length=120),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),  # noqa: B008
):
    document = func.to_tsvector(
        "english", Article.title + " " + Article.summary + " " + cast(Article.body, Text)
    )
    query = func.websearch_to_tsquery("english", q)
    statement = _base_articles(db, category).where(document.op("@@")(query))
    statement = statement.order_by(
        func.ts_rank(document, query).desc(), Article.published_at.desc()
    )
    return _listing(db, statement, page, page_size)


@router.get("/featured", response_model=ArticleCardOut)
def featured(db: Session = Depends(get_db)):  # noqa: B008
    article = db.scalar(
        select(Article)
        .where(PUBLIC_ARTICLE, Article.is_featured.is_(True))
        .order_by(Article.published_at.desc())
        .limit(1)
    )
    if article is None:
        article = db.scalar(
            select(Article).where(PUBLIC_ARTICLE).order_by(Article.published_at.desc()).limit(1)
        )
    if article is None:
        raise HTTPException(status_code=404, detail="No published Insights article is available.")
    return _card(db, article)


@router.get("/recommended", response_model=list[ArticleCardOut])
def recommended(
    article_slug: str | None = Query(default=None, max_length=160),
    category: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=4, ge=1, le=12),
    db: Session = Depends(get_db),  # noqa: B008
):
    statement = _base_articles(db, category)
    if article_slug:
        article = db.scalar(select(Article).where(Article.slug == article_slug, PUBLIC_ARTICLE))
        if article is not None:
            statement = statement.where(Article.id != article.id)
            if article.category_id:
                statement = statement.order_by(
                    (Article.category_id == article.category_id).desc(), Article.published_at.desc()
                )
        else:
            statement = statement.order_by(Article.published_at.desc())
    else:
        statement = statement.order_by(Article.published_at.desc())
    return [_card(db, row) for row in db.scalars(statement.limit(limit)).all()]


@router.get("/articles/{slug}", response_model=ArticleDetailOut)
def article_detail(slug: str, db: Session = Depends(get_db)):  # noqa: B008
    article = db.scalar(select(Article).where(Article.slug == slug, PUBLIC_ARTICLE))
    if article is None:
        raise HTTPException(status_code=404, detail="Article not found.")
    card = _card(db, article)
    refs = [_source(source, scope) for source, scope in _source_rows(db, article.id)]
    related = recommended(article_slug=slug, category=None, limit=4, db=db)
    return ArticleDetailOut(**card.model_dump(), body=article.body, sources=refs, related=related)


@router.post("/articles/{slug}/assistance", response_model=AssistanceOut)
async def article_assistance(
    slug: str,
    payload: AssistanceRequest,
    db: Session = Depends(get_db),  # noqa: B008
):
    article = db.scalar(select(Article).where(Article.slug == slug, PUBLIC_ARTICLE))
    if article is None:
        raise HTTPException(status_code=404, detail="Article not found.")
    source_rows = _source_rows(db, article.id)
    approved = (
        article.review_status == "approved"
        and bool(source_rows)
        and all(source.review_status == "approved" for source, _ in source_rows)
    )
    if not approved:
        return AssistanceOut(
            status="fallback",
            message=(
                "AI explanations are unavailable until this article and its references are "
                "reviewed. You can read the article and its linked sources below."
            ),
            source_references=[_source(source, scope) for source, scope in source_rows],
        )
    message = (
        "Grounded article assistance is unavailable because Adaption file-search retrieval and "
        "citation validation are not wired. Read this guide and its linked references directly."
    )
    if not get_settings().adaption_insights_retrieval_verified:
        message = (
            "Grounded article assistance is unavailable because a verified retrieval index is "
            "not configured. Read this guide and its linked references directly."
        )
    return AssistanceOut(
        status="fallback",
        message=message,
        source_references=[_source(source, scope) for source, scope in source_rows],
    )
