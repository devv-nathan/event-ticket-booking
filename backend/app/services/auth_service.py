from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest


class DuplicateEmailError(Exception):
    """Raised when attempting to register with an already-taken email address."""


class InvalidCredentialsError(Exception):
    """Raised when login fails due to unknown email or wrong password."""


def normalize_email(email: str) -> str:
    """Normalize email addresses consistently for storage and lookup."""
    return email.strip().lower()


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Create a new standard user account, rejecting duplicate emails."""
    normalized_email = normalize_email(str(payload.email))
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise DuplicateEmailError("An account with this email already exists")

    user = User(
        name=payload.name,
        email=normalized_email,
        hashed_password=hash_password(payload.password),
        role="user",
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEmailError("An account with this email already exists") from exc

    db.refresh(user)
    return user


def authenticate_user(
    db: Session,
    payload: LoginRequest,
    secret_key: str,
    expires_minutes: int,
) -> tuple[User, str]:
    """Verify credentials and issue a signed JWT access token."""
    normalized_email = normalize_email(str(payload.email))
    user = db.scalar(select(User).where(User.email == normalized_email))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise InvalidCredentialsError("Invalid email or password")

    token = create_access_token(
        user_id=user.id,
        role=user.role,
        secret_key=secret_key,
        expires_minutes=expires_minutes,
    )
    return user, token
