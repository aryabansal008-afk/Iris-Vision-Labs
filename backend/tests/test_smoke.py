from fastapi.testclient import TestClient

from iris_api.main import app


def test_liveness_does_not_require_database_connection() -> None:
    with TestClient(app) as client:
        response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json()["service"] == "iris-api"


def test_adaption_strict_json_schema_requires_every_output_field() -> None:
    from iris_api.modules.adaption.schemas import output_json_schema

    schema = output_json_schema()
    assert set(schema["required"]) == set(schema["properties"])
    assert schema["additionalProperties"] is False
