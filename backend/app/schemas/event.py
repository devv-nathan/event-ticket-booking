from datetime import datetime
from enum import Enum
from typing import Annotated, Any

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    Strict,
    field_validator,
    model_validator,
)

from app.core.clock import ensure_utc


class EventCategory(str, Enum):
    """Fixed lowercase event categories supported by the platform."""

    CONCERT = "concert"
    CONFERENCE = "conference"
    SPORTS = "sports"
    THEATRE = "theatre"
    OTHER = "other"


StrictNonNegativeInt = Annotated[int, Strict(), Field(ge=0)]


def _clean_text(value: str, field_name: str, max_length: int) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} cannot be empty")
    if len(cleaned) > max_length:
        raise ValueError(f"{field_name} must be at most {max_length} characters")
    return cleaned


def _normalize_category(value: Any) -> Any:
    if isinstance(value, str):
        return value.strip().lower()
    return value


class EventCreate(BaseModel):
    """Payload for creating a new event (ticket_price is in integer paise)."""

    event_code: str
    name: str
    venue: str
    category: EventCategory
    date_time: datetime
    ticket_price: StrictNonNegativeInt
    seats_available: StrictNonNegativeInt

    @field_validator("event_code")
    @classmethod
    def validate_event_code(cls, value: str) -> str:
        return _clean_text(value, "event_code", 64).upper()

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _clean_text(value, "name", 200)

    @field_validator("venue")
    @classmethod
    def validate_venue(cls, value: str) -> str:
        return _clean_text(value, "venue", 200)

    @field_validator("category", mode="before")
    @classmethod
    def normalize_category(cls, value: Any) -> Any:
        return _normalize_category(value)

    @field_validator("date_time")
    @classmethod
    def normalize_date_time(cls, value: datetime) -> datetime:
        return ensure_utc(value)


class EventUpdate(BaseModel):
    """Payload for partially updating an event; seats_available is explicitly forbidden."""

    event_code: str | None = None
    name: str | None = None
    venue: str | None = None
    category: EventCategory | None = None
    date_time: datetime | None = None
    ticket_price: StrictNonNegativeInt | None = None

    @model_validator(mode="before")
    @classmethod
    def forbid_seats_and_null_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "seats_available" in data:
                raise ValueError(
                    "seats_available cannot be edited via PUT; use the add-seats endpoint"
                )
            for field_name, value in data.items():
                if field_name in cls.model_fields and value is None:
                    raise ValueError(f"{field_name} cannot be null")
        return data

    @field_validator("event_code")
    @classmethod
    def validate_event_code(cls, value: str | None) -> str | None:
        return None if value is None else _clean_text(value, "event_code", 64).upper()

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        return None if value is None else _clean_text(value, "name", 200)

    @field_validator("venue")
    @classmethod
    def validate_venue(cls, value: str | None) -> str | None:
        return None if value is None else _clean_text(value, "venue", 200)

    @field_validator("category", mode="before")
    @classmethod
    def normalize_category(cls, value: Any) -> Any:
        return _normalize_category(value)

    @field_validator("date_time")
    @classmethod
    def normalize_date_time(cls, value: datetime | None) -> datetime | None:
        return None if value is None else ensure_utc(value)


class EventResponse(BaseModel):
    """Public event representation returned by API endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: EventCategory
    date_time: datetime
    ticket_price: int
    seats_available: int
    created_at: datetime

    @field_validator("date_time", "created_at")
    @classmethod
    def ensure_utc_output(cls, value: datetime) -> datetime:
        return ensure_utc(value)
