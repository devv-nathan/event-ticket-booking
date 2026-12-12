from fastapi.testclient import TestClient

from app.main import create_app


def test_cors_allows_configured_origins_and_blocks_unknown_origin(
    monkeypatch, db_url: str
) -> None:
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173,https://app.example.com")

    app = create_app(database_url=db_url)
    with TestClient(app) as client:
        allowed_res = client.options(
            "/api/events",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )
        custom_res = client.options(
            "/api/events",
            headers={
                "Origin": "https://app.example.com",
                "Access-Control-Request-Method": "POST",
            },
        )
        disallowed_res = client.options(
            "/api/events",
            headers={
                "Origin": "https://evil.example.com",
                "Access-Control-Request-Method": "GET",
            },
        )

    assert allowed_res.status_code == 200
    assert allowed_res.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert custom_res.status_code == 200
    assert custom_res.headers.get("access-control-allow-origin") == "https://app.example.com"
    assert disallowed_res.headers.get("access-control-allow-origin") is None
