from dataclasses import dataclass
import os

from dotenv import load_dotenv

load_dotenv()

DEFAULT_DATABASE_URL = "sqlite:///./event_booking.db"
DEFAULT_JWT_SECRET = "dev-insecure-secret-change-me-32-bytes"
EXAMPLE_JWT_SECRET = "change-this-to-a-strong-random-32-byte-secret"
DEFAULT_CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
JWT_ALGORITHM = "HS256"
JWT_ACCESS_TOKEN_EXPIRE_MINUTES = 60
DEFAULT_LOGIN_RATE_LIMIT_MAX_ATTEMPTS = 5
DEFAULT_LOGIN_RATE_LIMIT_WINDOW_SECONDS = 60


@dataclass(frozen=True)
class Settings:
    """Application settings loaded dynamically from environment variables."""

    env: str
    database_url: str
    jwt_secret_key: str
    jwt_algorithm: str
    jwt_access_token_expire_minutes: int
    admin_email: str | None
    admin_password: str | None
    cors_origins: tuple[str, ...]
    login_rate_limit_max_attempts: int
    login_rate_limit_window_seconds: int


def _parse_cors_origins(raw: str) -> tuple[str, ...]:
    return tuple(origin.strip() for origin in raw.split(",") if origin.strip())


def get_settings() -> Settings:
    """Read current environment configuration."""
    return Settings(
        env=os.getenv("ENV", "development").strip().lower(),
        database_url=os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL),
        jwt_secret_key=os.getenv("JWT_SECRET_KEY", DEFAULT_JWT_SECRET),
        jwt_algorithm=JWT_ALGORITHM,
        jwt_access_token_expire_minutes=int(
            os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", str(JWT_ACCESS_TOKEN_EXPIRE_MINUTES))
        ),
        admin_email=os.getenv("ADMIN_EMAIL"),
        admin_password=os.getenv("ADMIN_PASSWORD"),
        cors_origins=_parse_cors_origins(os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)),
        login_rate_limit_max_attempts=int(
            os.getenv(
                "LOGIN_RATE_LIMIT_MAX_ATTEMPTS",
                str(DEFAULT_LOGIN_RATE_LIMIT_MAX_ATTEMPTS),
            )
        ),
        login_rate_limit_window_seconds=int(
            os.getenv(
                "LOGIN_RATE_LIMIT_WINDOW_SECONDS",
                str(DEFAULT_LOGIN_RATE_LIMIT_WINDOW_SECONDS),
            )
        ),
    )


def validate_production_settings(settings: Settings) -> None:
    """Refuse startup in production if JWT_SECRET_KEY is missing, weak, or a placeholder."""
    if settings.env != "production":
        return

    raw_secret = os.getenv("JWT_SECRET_KEY")
    if raw_secret is None or not raw_secret.strip():
        raise RuntimeError("JWT_SECRET_KEY must be set in ENV=production")

    trimmed = raw_secret.strip()
    if len(trimmed) < 32:
        raise RuntimeError("JWT_SECRET_KEY must be at least 32 characters in ENV=production")

    if trimmed in {DEFAULT_JWT_SECRET, EXAMPLE_JWT_SECRET}:
        raise RuntimeError("JWT_SECRET_KEY cannot use a placeholder/example value in ENV=production")
