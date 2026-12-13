from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
import pytest

from app.core.database import build_engine, normalize_database_url
from app.main import create_app
from tests.conftest import TEST_JWT_SECRET


@pytest.mark.parametrize(
    ("raw_url", "expected_url"),
    [
        (
            "postgres://user:pass@db.neon.tech:5432/events?sslmode=require",
            "postgresql+psycopg://user:pass@db.neon.tech:5432/events?sslmode=require",
        ),
        (
            "postgresql://user:pass@db.neon.tech:5432/events?sslmode=require",
            "postgresql+psycopg://user:pass@db.neon.tech:5432/events?sslmode=require",
        ),
        (
            "postgresql+psycopg://user:pass@db.neon.tech:5432/events",
            "postgresql+psycopg://user:pass@db.neon.tech:5432/events",
        ),
        (
            "sqlite:///./event_booking.db",
            "sqlite:///./event_booking.db",
        ),
    ],
)
def test_normalize_database_url_converts_postgres_schemes(
    raw_url: str, expected_url: str
) -> None:
    assert normalize_database_url(raw_url) == expected_url


def test_build_engine_postgres_omits_sqlite_settings() -> None:
    engine = build_engine("postgres://user:pass@localhost:5432/events?sslmode=require")
    try:
        assert engine.dialect.name == "postgresql"
        assert engine.dialect.driver == "psycopg"
    finally:
        engine.dispose()


def test_startup_creates_tables_and_seeds_admin_on_empty_database(
    monkeypatch: pytest.MonkeyPatch, db_url: str
) -> None:
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("JWT_SECRET_KEY", TEST_JWT_SECRET)
    monkeypatch.setenv("ADMIN_EMAIL", "render-admin@example.com")
    monkeypatch.setenv("ADMIN_PASSWORD", "RenderAdminPass123!")

    app = create_app(database_url=db_url)
    with TestClient(app) as client:
        login = client.post(
            "/api/auth/login",
            json={"email": "render-admin@example.com", "password": "RenderAdminPass123!"},
        )
        assert login.status_code == 200
        assert login.json()["user"]["role"] == "admin"
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        created = client.post(
            "/api/events",
            json={
                "event_code": "DEPLOY-1",
                "name": "Launch Gala",
                "venue": "Grand Hall",
                "category": "conference",
                "date_time": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
                "ticket_price": 100000,
                "seats_available": 50,
            },
            headers=headers,
        )
        assert created.status_code == 201

    # Re-running startup against the already-seeded DB remains idempotent.
    app_restart = create_app(database_url=db_url)
    with TestClient(app_restart) as client:
        events = client.get("/api/events", headers=headers)
        assert events.status_code == 200
        assert [e["event_code"] for e in events.json()] == ["DEPLOY-1"]
