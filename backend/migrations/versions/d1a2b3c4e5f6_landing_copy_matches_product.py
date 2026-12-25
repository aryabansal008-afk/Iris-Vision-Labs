"""Landing copy that matches the shipped product.

The editorial seed predates registration, the assessment route and the history
view. This patch only rewrites the fields that became untrue:

- navigation: "Demo login" becomes "Sign in"; Insights points at the real page;
- every "/scan" call to action points at "/assess" (the route the app serves);
- the Monitor ecosystem tile describes the shipped history view instead of "Planned";
- the walkthrough's calibration step no longer implies the camera is required;
- footer anchors become root-relative so they work from every page.

Downgrade restores each field it changed from the values recorded here.

Revision ID: d1a2b3c4e5f6
Revises: c9e4f5a6b7d8
"""

import json
from collections.abc import Sequence
from copy import deepcopy

import sqlalchemy as sa
from alembic import op

revision: str = "d1a2b3c4e5f6"
down_revision: str | Sequence[str] | None = "c9e4f5a6b7d8"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

MONITOR_TILE = {
    "title": "IRIS Monitor",
    "status": "With an account",
    "body": "Saved assessments, side-by-side comparison and downloadable reports.",
    "href": "/history",
}
CALIBRATE_BODY = (
    "Measure the screen and your seat; an optional camera check notices if you move."
)


def _replace_href(value: object) -> object:
    if isinstance(value, str) and value == "/scan":
        return "/assess"
    if isinstance(value, str) and value.startswith("#"):
        return "/" + value
    return value


def _patch(landing: dict) -> dict:
    landing = deepcopy(landing)
    nav = landing.get("nav", {})
    nav["login"] = "Sign in"
    nav["scan_href"] = "/assess"
    nav["insights_href"] = "/insights"
    hero = landing.get("hero", {})
    hero["primary_href"] = "/assess"
    final = landing.get("final", {})
    final["action_href"] = "/assess"
    for tile in landing.get("bento", {}).get("tiles", []):
        if tile.get("title") == "IRIS Scan":
            tile["href"] = "/assess"
        if tile.get("title") == "IRIS Monitor":
            tile.update(MONITOR_TILE)
    for step in landing.get("walkthrough", {}).get("steps", []):
        if step.get("number") == "01":
            step["body"] = CALIBRATE_BODY
    for link in landing.get("footer", {}).get("links", []):
        link["href"] = _replace_href(link.get("href"))
    return landing


def _load(conn) -> dict | None:
    row = (
        conn.execute(sa.text("SELECT body FROM content_items WHERE slug='home' AND locale='en'"))
        .mappings()
        .first()
    )
    return dict(row["body"]) if row else None


def _store(conn, body: dict) -> None:
    conn.execute(
        sa.text(
            "UPDATE content_items SET body = CAST(:body AS jsonb) "
            "WHERE slug='home' AND locale='en'"
        ).bindparams(body=json.dumps(body))
    )


def upgrade() -> None:
    conn = op.get_bind()
    body = _load(conn)
    if body is None or not isinstance(body.get("landing"), dict):
        return
    body["previous_landing_fields"] = {
        "nav": deepcopy(body["landing"].get("nav")),
        "hero_primary_href": body["landing"].get("hero", {}).get("primary_href"),
        "final_action_href": body["landing"].get("final", {}).get("action_href"),
        "tiles": deepcopy(body["landing"].get("bento", {}).get("tiles")),
        "steps": deepcopy(body["landing"].get("walkthrough", {}).get("steps")),
        "footer_links": deepcopy(body["landing"].get("footer", {}).get("links")),
    }
    body["landing"] = _patch(body["landing"])
    _store(conn, body)


def downgrade() -> None:
    conn = op.get_bind()
    body = _load(conn)
    if body is None or "previous_landing_fields" not in body:
        return
    previous = body.pop("previous_landing_fields")
    landing = body["landing"]
    landing["nav"] = previous["nav"]
    landing.setdefault("hero", {})["primary_href"] = previous["hero_primary_href"]
    landing.setdefault("final", {})["action_href"] = previous["final_action_href"]
    landing.setdefault("bento", {})["tiles"] = previous["tiles"]
    landing.setdefault("walkthrough", {})["steps"] = previous["steps"]
    landing.setdefault("footer", {})["links"] = previous["footer_links"]
    _store(conn, body)
