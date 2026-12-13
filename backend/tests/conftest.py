from collections.abc import Generator
from datetime import datetime, timezone
from pathlib import Path

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.database import Base, build_engine, create_session_factory
from app.core.dependencies import get_current_user, require_admin
from app.core.seed import seed_admin
from app.main import create_app
from app.models.user import User

TEST_JWT_SECRET = "test-jwt-secret-key-at-least-32-bytes-long"
DEFAULT_TEST_NOW = datetime(2026, 12, 15, 12, 0, 0, tzinfo=timezone.utc)


@pytest.fixture()
def db_url(tmp_path: Path) -> str:
    """Provide an isolated file-based SQLite URL inside pytest's tmp_path."""
    db_file = tmp_path / "test_event_booking.db"
    return f"sqlite:///{db_file.as_posix()}"


@pytest.fixture()
def test_env(monkeypatch: pytest.MonkeyPatch, db_url: str) -> str:
    """Configure deterministic environment variables for each test."""
    monkeypatch.setenv("ENV", "test")
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("JWT_SECRET_KEY", TEST_JWT_SECRET)
    monkeypatch.setenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "60")
    monkeypatch.setenv("LOGIN_RATE_LIMIT_MAX_ATTEMPTS", "1000")
    monkeypatch.setenv("LOGIN_RATE_LIMIT_WINDOW_SECONDS", "60")
    monkeypatch.delenv("ADMIN_EMAIL", raising=False)
    monkeypatch.delenv("ADMIN_PASSWORD", raising=False)
    return db_url


@pytest.fixture()
def db_engine(test_env: str):
    """Create a real SQLite engine on disk, initialize tables, and dispose on teardown."""
    engine = build_engine(test_env)
    Base.metadata.create_all(bind=engine)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture()
def db_session(db_engine) -> Generator[Session, None, None]:
    """Yield a SQLAlchemy session connected to the isolated test SQLite database."""
    session_factory = create_session_factory(db_engine)
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def test_app(test_env: str, db_engine) -> FastAPI:
    """Create a FastAPI app bound to the test database with test-only guard routes."""
    app = create_app(database_url=test_env)

    @app.get("/__test/protected")
    def protected_probe(current_user: User = Depends(get_current_user)) -> dict[str, str]:
        return {"email": current_user.email, "role": current_user.role}

    @app.get("/__test/admin")
    def admin_probe(admin_user: User = Depends(require_admin)) -> dict[str, str]:
        return {"email": admin_user.email, "role": admin_user.role}

    return app


@pytest.fixture()
def client(test_app: FastAPI) -> Generator[TestClient, None, None]:
    """Provide a TestClient bound to the isolated test FastAPI application."""
    with TestClient(test_app) as test_client:
        yield test_client


@pytest.fixture()
def user_headers(client: TestClient) -> dict[str, str]:
    """Register and log in a standard user, returning Bearer auth headers."""
    client.post(
        "/api/auth/register",
        json={
            "name": "Regular User",
            "email": "user@example.com",
            "password": "UserPass123",
        },
    )
    login = client.post(
        "/api/auth/login",
        json={"email": "user@example.com", "password": "UserPass123"},
    )
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(client: TestClient, db_session: Session) -> dict[str, str]:
    """Seed and log in an admin user, returning Bearer auth headers."""
    seed_admin(
        db_session,
        admin_email="admin@example.com",
        admin_password="AdminPass123",
    )
    login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "AdminPass123"},
    )
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
