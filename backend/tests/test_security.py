from datetime import datetime, timedelta, timezone
import json

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from tests.conftest import TEST_JWT_SECRET


def _assert_no_password_hash_in_payload(response_json, raw_text: str, forbidden_substrings: list[str] | None = None) -> None:
    serialized = json.dumps(response_json)
    assert "hashed_password" not in serialized
    assert "hashed_password" not in raw_text
    for item in forbidden_substrings or []:
        assert item not in serialized
        assert item not in raw_text


def test_login_rate_limit_returns_429_after_configured_attempts(
    monkeypatch: pytest.MonkeyPatch, db_url: str
) -> None:
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("JWT_SECRET_KEY", TEST_JWT_SECRET)
    monkeypatch.setenv("LOGIN_RATE_LIMIT_MAX_ATTEMPTS", "5")
    monkeypatch.setenv("LOGIN_RATE_LIMIT_WINDOW_SECONDS", "60")

    app = create_app(database_url=db_url)
    with TestClient(app) as client:
        for _ in range(5):
            attempt = client.post(
                "/api/auth/login",
                json={"email": "nobody@example.com", "password": "WrongPassword123"},
            )
            assert attempt.status_code == 401

        blocked = client.post(
            "/api/auth/login",
            json={"email": "nobody@example.com", "password": "WrongPassword123"},
        )

    assert blocked.status_code == 429
    assert "retry-after" in blocked.headers
    assert "too many" in blocked.json()["detail"].lower()


def test_security_headers_are_set_on_responses(client: TestClient) -> None:
    health_res = client.get("/health")
    api_res = client.get("/api/events")

    for res in (health_res, api_res):
        assert res.headers.get("x-content-type-options") == "nosniff"
        assert res.headers.get("x-frame-options") == "DENY"
        assert res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"


def test_no_api_response_ever_exposes_hashed_password(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    raw_password = "SuperSecretPassword123"
    reg = client.post(
        "/api/auth/register",
        json={"name": "Secure User", "email": "secure@example.com", "password": raw_password},
    )
    assert reg.status_code == 201
    _assert_no_password_hash_in_payload(reg.json(), reg.text, [raw_password, "$2b$", "$2a$"])

    login = client.post(
        "/api/auth/login",
        json={"email": "secure@example.com", "password": raw_password},
    )
    assert login.status_code == 200
    _assert_no_password_hash_in_payload(login.json(), login.text, [raw_password, "$2b$", "$2a$"])
    user_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    created_event = client.post(
        "/api/events",
        json={
            "event_code": "SEC-1",
            "name": "Security Conf",
            "venue": "Main Hall",
            "category": "conference",
            "date_time": future_dt,
            "ticket_price": 10000,
            "seats_available": 20,
        },
        headers=admin_headers,
    )
    assert created_event.status_code == 201
    _assert_no_password_hash_in_payload(created_event.json(), created_event.text)

    booked = client.post(
        f"/api/events/{created_event.json()['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert booked.status_code == 201
    _assert_no_password_hash_in_payload(booked.json(), booked.text, ["$2b$", "$2a$"])

    my_bookings = client.get("/api/bookings/me", headers=user_headers)
    assert my_bookings.status_code == 200
    _assert_no_password_hash_in_payload(my_bookings.json(), my_bookings.text, ["$2b$", "$2a$"])


@pytest.mark.parametrize(
    "bad_secret",
    [
        None,
        "",
        "   ",
        "too-short-secret",
        "change-this-to-a-strong-random-32-byte-secret",
        "dev-insecure-secret-change-me-32-bytes",
    ],
)
def test_production_startup_refuses_missing_short_or_example_jwt_secret(
    monkeypatch: pytest.MonkeyPatch, db_url: str, bad_secret: str | None
) -> None:
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("DATABASE_URL", db_url)
    if bad_secret is None:
        monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
    else:
        monkeypatch.setenv("JWT_SECRET_KEY", bad_secret)

    with pytest.raises(RuntimeError, match="JWT_SECRET_KEY"):
        create_app(database_url=db_url)


def test_production_startup_accepts_strong_jwt_secret(
    monkeypatch: pytest.MonkeyPatch, db_url: str
) -> None:
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("JWT_SECRET_KEY", "a-real-production-secret-key-with-over-32-chars")

    app = create_app(database_url=db_url)
    assert app is not None
