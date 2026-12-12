from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.seed import seed_admin
from app.models.user import User
from tests.conftest import TEST_JWT_SECRET


def _register_user(
    client: TestClient,
    name: str = "Alice Example",
    email: str = "alice@example.com",
    password: str = "StrongPass123",
    extra: dict | None = None,
):
    payload = {"name": name, "email": email, "password": password}
    if extra:
        payload.update(extra)
    return client.post("/api/auth/register", json=payload)


# --- Registration Tests ---


def test_register_valid_user_returns_201_without_password_hash(client: TestClient) -> None:
    response = _register_user(client)

    assert response.status_code == 201
    data = response.json()
    assert isinstance(data["id"], int)
    assert data["name"] == "Alice Example"
    assert data["email"] == "alice@example.com"
    assert data["role"] == "user"
    assert "hashed_password" not in data
    assert "password" not in data


def test_register_duplicate_email_returns_409(client: TestClient) -> None:
    first = _register_user(client, email="alice@example.com")
    assert first.status_code == 201

    duplicate = _register_user(client, name="Bob", email="alice@example.com")
    assert duplicate.status_code == 409
    assert "detail" in duplicate.json()
    assert duplicate.json()["detail"]


def test_register_duplicate_email_different_case_returns_409(client: TestClient) -> None:
    first = _register_user(client, email="alice@example.com")
    assert first.status_code == 201

    duplicate_case = _register_user(client, name="Alice Two", email="Alice@Example.COM")
    assert duplicate_case.status_code == 409
    assert "detail" in duplicate_case.json()


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "Alice", "email": "not-an-email", "password": "StrongPass123"},
        {"name": "Alice", "email": "alice@example.com", "password": "short12"},
        {"name": "Alice", "email": "alice@example.com", "password": "a" * 73},
        {"name": "Alice", "email": "alice@example.com"},
        {"email": "alice@example.com", "password": "StrongPass123"},
    ],
)
def test_register_invalid_payload_returns_422(client: TestClient, payload: dict) -> None:
    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 422


def test_register_ignores_admin_role_in_body_and_creates_user(client: TestClient) -> None:
    response = _register_user(client, extra={"role": "admin"})

    assert response.status_code == 201
    assert response.json()["role"] == "user"


def test_register_stores_bcrypt_hash_not_plaintext(
    client: TestClient, db_session: Session
) -> None:
    raw_password = "MySecretPassword99"
    response = _register_user(client, password=raw_password)
    assert response.status_code == 201

    user = db_session.scalar(select(User).where(User.email == "alice@example.com"))
    assert user is not None
    assert user.hashed_password != raw_password
    assert user.hashed_password.startswith("$2")
    assert bcrypt.checkpw(raw_password.encode("utf-8"), user.hashed_password.encode("utf-8"))


# --- Login Tests ---


def test_login_valid_credentials_returns_token_and_user(client: TestClient) -> None:
    reg = _register_user(client, name="Alice", email="alice@example.com", password="StrongPass123")
    assert reg.status_code == 201

    response = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "StrongPass123"},
    )

    assert response.status_code == 200
    data = response.json()
    assert isinstance(data["access_token"], str)
    assert len(data["access_token"]) > 0
    assert data["token_type"] == "bearer"
    assert data["user"]["id"] == reg.json()["id"]
    assert data["user"]["name"] == "Alice"
    assert data["user"]["email"] == "alice@example.com"
    assert data["user"]["role"] == "user"
    assert "hashed_password" not in data["user"]


def test_login_wrong_password_and_unknown_email_return_identical_401(client: TestClient) -> None:
    _register_user(client, email="alice@example.com", password="StrongPass123")

    wrong_pw = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword!"},
    )
    unknown_email = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "StrongPass123"},
    )

    assert wrong_pw.status_code == 401
    assert unknown_email.status_code == 401
    assert wrong_pw.json()["detail"] == unknown_email.json()["detail"]


def test_login_jwt_decodes_to_correct_sub_role_and_exp(client: TestClient) -> None:
    reg = _register_user(client, email="alice@example.com", password="StrongPass123")
    user_id = reg.json()["id"]

    before = datetime.now(timezone.utc)
    login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "StrongPass123"},
    )
    token = login.json()["access_token"]

    payload = jwt.decode(token, TEST_JWT_SECRET, algorithms=["HS256"])
    assert payload["sub"] == str(user_id)
    assert payload["role"] == "user"
    exp_dt = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
    assert before + timedelta(minutes=59) <= exp_dt <= before + timedelta(minutes=61)


# --- Guard & RBAC Tests ---


def test_protected_route_without_token_returns_401(client: TestClient) -> None:
    response = client.get("/__test/protected")

    assert response.status_code == 401


def test_protected_route_with_garbage_token_returns_401(client: TestClient) -> None:
    response = client.get(
        "/__test/protected",
        headers={"Authorization": "Bearer not.a.valid.jwt"},
    )

    assert response.status_code == 401


def test_protected_route_with_expired_token_returns_401(client: TestClient) -> None:
    reg = _register_user(client)
    user_id = reg.json()["id"]
    expired_token = jwt.encode(
        {
            "sub": str(user_id),
            "role": "user",
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )

    response = client.get(
        "/__test/protected",
        headers={"Authorization": f"Bearer {expired_token}"},
    )

    assert response.status_code == 401


def test_admin_route_with_normal_user_returns_403(client: TestClient) -> None:
    _register_user(client, email="user@example.com", password="StrongPass123")
    login = client.post(
        "/api/auth/login",
        json={"email": "user@example.com", "password": "StrongPass123"},
    )
    token = login.json()["access_token"]

    response = client.get(
        "/__test/admin",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


def test_admin_route_with_admin_user_returns_200(
    client: TestClient, db_session: Session
) -> None:
    admin = seed_admin(
        db_session,
        admin_email="admin@example.com",
        admin_password="AdminStrongPass123",
    )
    assert admin is not None

    login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "AdminStrongPass123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]

    response = client.get(
        "/__test/admin",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["role"] == "admin"


# --- Edge Cases & Admin Seeding Tests (15-20) ---


def test_login_is_case_insensitive_for_email(client: TestClient) -> None:
    reg = _register_user(client, email="Alice@Example.com", password="StrongPass123")
    assert reg.status_code == 201
    assert reg.json()["email"] == "alice@example.com"

    login = client.post(
        "/api/auth/login",
        json={"email": "ALICE@EXAMPLE.COM", "password": "StrongPass123"},
    )

    assert login.status_code == 200
    assert login.json()["user"]["email"] == "alice@example.com"


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "Alice", "email": "alice@example.com", "password": "é" * 40},
        {"name": "   ", "email": "alice@example.com", "password": "StrongPass123"},
        {"name": "Alice", "email": "alice@example.com", "password": "        "},
    ],
)
def test_register_rejects_multibyte_over_72_bytes_and_blank_fields(
    client: TestClient, payload: dict
) -> None:
    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 422


def test_protected_route_with_token_for_nonexistent_user_returns_401(
    client: TestClient,
) -> None:
    orphan_token = jwt.encode(
        {
            "sub": "999999",
            "role": "user",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=30),
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )

    response = client.get(
        "/__test/protected",
        headers={"Authorization": f"Bearer {orphan_token}"},
    )

    assert response.status_code == 401


def test_seed_admin_creates_admin_with_lowercase_email_and_bcrypt_hash(
    client: TestClient, db_session: Session
) -> None:
    seeded = seed_admin(
        db_session,
        admin_email="BossAdmin@Example.COM",
        admin_password="BossPassword123",
    )

    assert seeded is not None
    assert seeded.email == "bossadmin@example.com"
    assert seeded.role == "admin"
    assert seeded.hashed_password.startswith("$2")
    assert bcrypt.checkpw(b"BossPassword123", seeded.hashed_password.encode("utf-8"))

    login = client.post(
        "/api/auth/login",
        json={"email": "bossadmin@example.com", "password": "BossPassword123"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["role"] == "admin"


def test_seed_admin_is_idempotent(db_session: Session) -> None:
    first = seed_admin(
        db_session,
        admin_email="admin@example.com",
        admin_password="AdminStrongPass123",
    )
    second = seed_admin(
        db_session,
        admin_email="ADMIN@example.com",
        admin_password="AdminStrongPass123",
    )

    assert first is not None and second is not None
    assert first.id == second.id
    count = db_session.scalar(
        select(func.count()).select_from(User).where(User.email == "admin@example.com")
    )
    assert count == 1


def test_seed_admin_noops_when_credentials_missing(db_session: Session) -> None:
    assert seed_admin(db_session, admin_email=None, admin_password="SomePassword123") is None
    assert seed_admin(db_session, admin_email="admin@example.com", admin_password="") is None

    count = db_session.scalar(select(func.count()).select_from(User))
    assert count == 0
