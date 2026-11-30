from types import SimpleNamespace

from iris_api.modules.content import router as content_router


def _content_item() -> SimpleNamespace:
    return SimpleNamespace(
        slug="home",
        locale="en",
        is_published=True,
        body={
            "eyebrow": "IRIS",
            "headline": "Vision care without barriers",
            "primary_action": "Start screening",
            "scan_status": "Pilot",
            "about_label": "About",
            "about_title": "One device",
            "about_summary": "Preliminary screening",
            "insights_label": "Insights",
            "insights_title": "Learn",
            "insights_summary": "Source-linked articles",
            "limitation": "Not a diagnosis",
            "footer_brand": "IRIS",
            "footer_limit": "Not a prescription",
            "landing": {
                "intelligence": {
                    "body": "Stale database value",
                    "status": "Runtime not connected in this build",
                    "capabilities": ["stale"],
                },
                "bento": {"tiles": [{}, {}, {}, {"status": "Runtime not connected"}]},
            },
        },
        summary="IRIS",
        content_version=1,
    )


def _settings(*, enabled: bool) -> SimpleNamespace:
    return SimpleNamespace(
        adaption_api_key="configured" if enabled else None,
        adaption_model_id="configured" if enabled else None,
        adaption_assistance_enabled=enabled,
        adaption_cost_approved=enabled,
    )


def test_home_content_reports_verified_adaption_runtime_without_claiming_retrieval(
    monkeypatch,
) -> None:
    item = _content_item()
    monkeypatch.setattr(content_router, "get_settings", lambda: _settings(enabled=True))
    result = content_router.get_content("home", SimpleNamespace(scalar=lambda _query: item))

    intelligence = result.landing["intelligence"]
    assert intelligence["status"] == "Adaption runtime connected"
    assert "not enabled" in intelligence["body"]
    assert "grounded" in intelligence["body"]
    assert result.landing["bento"]["tiles"][3]["status"] == "Runtime connected"
    assert item.body["landing"]["intelligence"]["status"] == "Runtime not connected in this build"


def test_home_content_reports_deterministic_fallback_when_adaption_is_disabled(monkeypatch) -> None:
    monkeypatch.setattr(content_router, "get_settings", lambda: _settings(enabled=False))
    result = content_router.get_content(
        "home", SimpleNamespace(scalar=lambda _query: _content_item())
    )

    assert result.landing["intelligence"]["status"] == "Runtime not connected"
    assert result.landing["bento"]["tiles"][3]["status"] == "Runtime not connected"
