import json
from pathlib import Path

from iris_api.main import app

ROOT = Path(__file__).resolve().parents[2]


def test_insights_routes_are_in_openapi() -> None:
    paths = app.openapi()["paths"]
    expected = {
        "/api/v1/insights/categories",
        "/api/v1/insights/articles",
        "/api/v1/insights/articles/{slug}",
        "/api/v1/insights/featured",
        "/api/v1/insights/search",
        "/api/v1/insights/recommended",
        "/api/v1/insights/articles/{slug}/assistance",
    }
    assert expected <= paths.keys()


def test_seed_has_eight_categories_and_linked_unreviewed_content() -> None:
    seed = json.loads((ROOT / "data/insights/seed_v1.json").read_text())
    assert len(seed["categories"]) == 8
    assert len(seed["articles"]) == 16
    category_slugs = {category["slug"] for category in seed["categories"]}
    source_ids = {source["id"] for source in seed["sources"]}
    assert {article["category"] for article in seed["articles"]} == category_slugs
    assert all(article["sources"] for article in seed["articles"])
    assert all(set(article["sources"]) <= source_ids for article in seed["articles"])
    assert all(
        source["published_or_updated"] is None or isinstance(source["published_or_updated"], str)
        for source in seed["sources"]
    )
