from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select
from sqlalchemy.orm import Session

from iris_api.core.config import get_settings
from iris_api.database.engine import get_engine
from iris_api.database.models import (
    Base,
    Consent,
    ExamProtocol,
    ExamSession,
    GuestSession,
    User,
)
from iris_api.main import app
from iris_api.modules.auth.dependencies import get_owned_exam_session
from iris_api.modules.auth.security import Principal

ORIGIN = "http://localhost:3000"


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def guest(client: TestClient) -> UUID:
    response = client.post("/api/v1/auth/guest", headers={"Origin": ORIGIN})
    assert response.status_code == 200
    return UUID(response.json()["principal"]["guest_session_id"])


def csrf_headers(client: TestClient) -> dict[str, str]:
    return {"Origin": ORIGIN, "X-CSRF-Token": client.cookies["iris_csrf"]}


def test_guest_access_and_isolation(client: TestClient):
    first_guest = guest(client)
    first_session_cookie = client.cookies["iris_session"]
    assert client.get("/api/v1/auth/me").json()["principal_type"] == "guest"

    second_client = TestClient(app)
    try:
        second_guest = guest(second_client)
        assert first_guest != second_guest
        assert first_session_cookie != second_client.cookies["iris_session"]
        assert second_client.get("/api/v1/auth/me").json()["guest_session_id"] == str(second_guest)
    finally:
        second_client.close()


def test_login_success_failure_persistence_and_logout(client: TestClient):
    guest(client)
    secure_cookie = client.cookies.get("iris_session")
    assert secure_cookie
    assert get_settings().demo_passcode is not None
    passcode = get_settings().demo_passcode.get_secret_value()

    failed = client.post(
        "/api/v1/auth/login",
        headers=csrf_headers(client),
        json={"username": "user1", "passcode": "incorrect-value"},
    )
    assert failed.status_code == 401
    assert "incorrect-value" not in failed.text
    assert client.cookies["iris_session"] == secure_cookie

    logged_in = client.post(
        "/api/v1/auth/login",
        headers=csrf_headers(client),
        json={"username": "user1", "passcode": passcode},
    )
    assert logged_in.status_code == 200
    assert logged_in.json()["principal"]["is_demo"] is True
    auth_cookie = client.cookies["iris_session"]
    assert auth_cookie != secure_cookie
    assert client.get("/api/v1/auth/me").json()["principal_type"] == "user"

    persisted_client = TestClient(app, cookies=client.cookies)
    try:
        assert persisted_client.get("/api/v1/auth/me").json()["username"] == "user1"
    finally:
        persisted_client.close()

    logout_response = client.post("/api/v1/auth/logout", headers=csrf_headers(client))
    assert logout_response.status_code == 200
    assert logout_response.json()["principal"]["principal_type"] == "guest"
    assert client.cookies["iris_session"] != auth_cookie

    old_auth_client = TestClient(app, cookies={"iris_session": auth_cookie})
    try:
        assert old_auth_client.get("/api/v1/auth/me").json()["principal_type"] == "anonymous"
    finally:
        old_auth_client.close()


def test_csrf_and_unauthorized_requests(client: TestClient):
    assert (
        client.post(
            "/api/v1/auth/login",
            headers={"Origin": ORIGIN},
            json={"username": "user1", "passcode": "wrong-passcode"},
        ).status_code
        == 401
    )
    assert client.post("/api/v1/auth/logout").status_code == 401
    guest(client)
    assert client.post("/api/v1/auth/logout", headers={"Origin": ORIGIN}).status_code == 403


def test_guest_expiration(client: TestClient):
    expired_id = guest(client)
    with Session(get_engine()) as db:
        db.execute(
            GuestSession.__table__.update()
            .where(GuestSession.id == expired_id)
            .values(
                created_at=datetime.now(UTC) - timedelta(hours=1),
                expires_at=datetime.now(UTC) - timedelta(seconds=1),
            )
        )
        db.commit()

    assert client.get("/api/v1/auth/me").json()["principal_type"] == "anonymous"
    new_id = guest(client)
    assert new_id != expired_id
    with Session(get_engine()) as db:
        assert db.get(GuestSession, expired_id) is None


def test_owned_exam_resource_cannot_cross_guest_sessions():
    run_id = uuid4().hex
    with Session(get_engine()) as db:
        owner_a = GuestSession(
            token_hash=f"test-{run_id}-a",
            csrf_token_hash=f"csrf-{run_id}-a",
            expires_at=datetime.now(UTC) + timedelta(hours=1),
        )
        owner_b = GuestSession(
            token_hash=f"test-{run_id}-b",
            csrf_token_hash=f"csrf-{run_id}-b",
            expires_at=datetime.now(UTC) + timedelta(hours=1),
        )
        protocol = ExamProtocol(protocol_key=f"ownership-test-{run_id}", version=1, status="draft")
        db.add_all([owner_a, owner_b, protocol])
        db.flush()
        consent = Consent(
            guest_session_id=owner_a.id,
            consent_code="ownership-test",
            consent_version="test-only",
        )
        db.add(consent)
        db.flush()
        exam = ExamSession(
            guest_session_id=owner_a.id,
            protocol_id=protocol.id,
            consent_id=consent.id,
            status="CREATED",
            module="distance_visual_acuity",
            is_synthetic=False,
        )
        db.add(exam)
        db.flush()
        principal_a = Principal("guest", owner_a.expires_at, guest_session_id=owner_a.id)
        principal_b = Principal("guest", owner_b.expires_at, guest_session_id=owner_b.id)
        assert get_owned_exam_session(db, exam.id, principal_a).id == exam.id
        with pytest.raises(Exception) as error:
            get_owned_exam_session(db, exam.id, principal_b)
        assert getattr(error.value, "code", None) == "RESOURCE_NOT_FOUND"
        db.rollback()


def test_schema_migration_and_single_demo_account():
    expected = set(Base.metadata.tables) - {"content_items"}
    inspector = inspect(get_engine())
    assert expected <= set(inspector.get_table_names())
    with Session(get_engine()) as db:
        demos = db.scalars(select(User).where(User.is_demo.is_(True))).all()
        assert len(demos) == 1
        assert demos[0].username == "user1"
        assert demos[0].password_hash.startswith("$argon2id$")
        assert get_settings().demo_passcode is not None
        assert demos[0].password_hash != get_settings().demo_passcode.get_secret_value()
