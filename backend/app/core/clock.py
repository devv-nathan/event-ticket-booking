from datetime import datetime, timezone


def get_utc_now() -> datetime:
    """Return the current UTC timestamp (injectable FastAPI dependency for tests)."""
    return datetime.now(timezone.utc)


def ensure_utc(value: datetime) -> datetime:
    """Normalize naive or offset datetimes to timezone-aware UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)
