import asyncio
import json

import httpx

from iris_api.core.config import Settings
from iris_api.modules.adaption.schemas import SafeTaskInput
from iris_api.modules.adaption.service import AdaptionAdapter


def settings() -> Settings:
    return Settings(
        database_url="postgresql://iris:iris@127.0.0.1/iris",
        adaption_api_key="test-only",
        adaption_model_id="test-model",
        adaption_assistance_enabled=True,
        adaption_cost_approved=True,
    )


def task(locale: str = "en") -> SafeTaskInput:
    return SafeTaskInput(
        task="exam_assistance",
        state_code="calibration_failed",
        state_summary="Backend calibration failed because of a recorded setup reason.",
        locale=locale,
        accessibility_preferences=["short_steps"],
    )


def response_text(message: str, locale: str = "en", abstained: bool = False) -> str:
    return json.dumps(
        {"message": message, "source_ids": [], "abstained": abstained, "locale": locale}
    )


def test_adapter_validates_structured_response_and_minimal_payload():
    captured = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["body"] = json.loads(request.content)
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "content": response_text(
                                "Please check the setup and try calibration again."
                            )
                        }
                    }
                ]
            },
        )

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await AdaptionAdapter(settings(), client).assist_exam(task())

    result = asyncio.run(run())
    assert result.status == "available"
    assert captured["body"]["store"] is False
    assert captured["body"]["reasoning_effort"] == "none"
    user_payload = json.loads(captured["body"]["messages"][1]["content"])
    assert set(user_payload) == {
        "task",
        "state_code",
        "state_summary",
        "locale",
        "accessibility_preferences",
        "source_ids",
    }
    assert "camera" not in json.dumps(user_payload).lower()


def test_adapter_fails_closed_on_unsupported_diagnostic_claim():
    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": response_text("You have glaucoma.")}}]},
        )

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await AdaptionAdapter(settings(), client).assist_exam(task())

    result = asyncio.run(run())
    assert result.status == "fallback"


def test_adapter_fails_closed_on_unverified_hindi_script_or_locale():
    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": response_text("Please try again.", "hi")}}]},
        )

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await AdaptionAdapter(settings(), client).assist_exam(task("hi"))

    result = asyncio.run(run())
    assert result.status == "fallback"


def test_adapter_retries_only_connection_establishment_once():
    calls = 0

    def handler(_: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        if calls == 1:
            raise httpx.ConnectError("connection unavailable")
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": response_text("Please check your setup.")}}]},
        )

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await AdaptionAdapter(settings(), client).assist_exam(task())

    result = asyncio.run(run())
    assert result.status == "available"
    assert calls == 2


def test_adapter_falls_back_on_provider_failure_without_retrying():
    calls = 0

    def handler(_: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(503)

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await AdaptionAdapter(settings(), client).assist_exam(task())

    result = asyncio.run(run())
    assert result.status == "fallback"
    assert calls == 1
