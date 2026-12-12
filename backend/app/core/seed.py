from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models.user import User

_UNSET = object()


def seed_admin(
    db: Session,
    admin_email: str | None | object = _UNSET,
    admin_password: str | None | object = _UNSET,
) -> User | None:
    """Idempotently ensure an admin user exists when ADMIN_EMAIL and ADMIN_PASSWORD are provided."""
    settings = get_settings()
    raw_email = settings.admin_email if admin_email is _UNSET else admin_email
    raw_password = settings.admin_password if admin_password is _UNSET else admin_password

    if not isinstance(raw_email, str) or not isinstance(raw_password, str):
        return None
    normalized_email = raw_email.strip().lower()
    if not normalized_email or not raw_password.strip():
        return None

    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        return existing

    admin = User(
        name="Admin",
        email=normalized_email,
        hashed_password=hash_password(raw_password),
        role="admin",
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin
