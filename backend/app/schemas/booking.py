from datetime import datetime
from enum import Enum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, Strict, field_validator

from app.core.clock import ensure_utc
from app.schemas.event import EventCategory

StrictPositiveInt = Annotated[int, Strict(), Field(ge=1)]


class BookingStatus(str, Enum):
    """Lifecycle status of a ticket booking."""

    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"


class BookTicketsRequest(BaseModel):
    """Payload for booking one or more whole tickets for an event."""

    tickets: StrictPositiveInt


class AddSeatsRequest(BaseModel):
    """Payload for an admin adding whole seats to an event."""

    seats: StrictPositiveInt


class BookingEventSummary(BaseModel):
    """Nested event details returned inside booking responses for UI display."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: EventCategory
    date_time: datetime
    ticket_price: int

    @field_validator("date_time")
    @classmethod
    def ensure_utc_output(cls, value: datetime) -> datetime:
        return ensure_utc(value)


class BookingResponse(BaseModel):
    """Booking record response including locked total_price and event summary."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: int
    booked_at: datetime
    status: BookingStatus
    event: BookingEventSummary

    @field_validator("booked_at")
    @classmethod
    def ensure_utc_output(cls, value: datetime) -> datetime:
        return ensure_utc(value)
