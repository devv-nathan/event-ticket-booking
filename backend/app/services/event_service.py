from datetime import datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.clock import ensure_utc
from app.models.booking import Booking
from app.models.event import Event
from app.schemas.event import EventCategory, EventCreate, EventUpdate


class DuplicateEventCodeError(Exception):
    """Raised when an event_code is already used by another event."""


class EventNotFoundError(Exception):
    """Raised when the requested event ID does not exist."""


class EventHasBookingsError(Exception):
    """Raised when attempting to delete an event that has existing bookings."""


class InvalidEventDateError(Exception):
    """Raised when an event date_time is not strictly in the future."""


class InvalidSearchRangeError(Exception):
    """Raised when search price or date bounds are inverted."""


def _escape_like(value: str) -> str:
    """Escape SQL LIKE wildcards so user queries match literal substrings."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _ensure_future_event_time(date_time: datetime, now: datetime) -> None:
    if ensure_utc(date_time) <= ensure_utc(now):
        raise InvalidEventDateError("Event date_time must be in the future")


def create_event(db: Session, payload: EventCreate, now: datetime) -> Event:
    """Create a new upcoming event with a unique uppercase event_code."""
    _ensure_future_event_time(payload.date_time, now)

    existing = db.scalar(select(Event).where(Event.event_code == payload.event_code))
    if existing is not None:
        raise DuplicateEventCodeError(f"Event code '{payload.event_code}' already exists")

    event = Event(
        event_code=payload.event_code,
        name=payload.name,
        venue=payload.venue,
        category=payload.category.value,
        date_time=ensure_utc(payload.date_time),
        ticket_price=payload.ticket_price,
        seats_available=payload.seats_available,
    )
    db.add(event)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEventCodeError(f"Event code '{payload.event_code}' already exists") from exc

    db.refresh(event)
    return event


def list_upcoming_events(db: Session, now: datetime) -> list[Event]:
    """Return all events whose date_time is strictly after now, ordered chronologically."""
    cutoff = ensure_utc(now)
    stmt = (
        select(Event)
        .where(Event.date_time > cutoff)
        .order_by(Event.date_time.asc(), Event.id.asc())
    )
    return list(db.scalars(stmt).all())


def search_events(
    db: Session,
    *,
    now: datetime,
    name: str | None = None,
    venue: str | None = None,
    category: EventCategory | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    min_price: int | None = None,
    max_price: int | None = None,
) -> list[Event]:
    """Search strictly upcoming events matching optional name, venue, category, date, and price."""
    if min_price is not None and max_price is not None and min_price > max_price:
        raise InvalidSearchRangeError("min_price cannot be greater than max_price")

    start_utc = ensure_utc(start_date) if start_date is not None else None
    end_utc = ensure_utc(end_date) if end_date is not None else None
    if start_utc is not None and end_utc is not None and start_utc > end_utc:
        raise InvalidSearchRangeError("start_date cannot be after end_date")

    stmt = select(Event).where(Event.date_time > ensure_utc(now))

    if name is not None and name.strip():
        pattern = f"%{_escape_like(name.strip())}%"
        stmt = stmt.where(Event.name.ilike(pattern, escape="\\"))
    if venue is not None and venue.strip():
        pattern = f"%{_escape_like(venue.strip())}%"
        stmt = stmt.where(Event.venue.ilike(pattern, escape="\\"))
    if category is not None:
        stmt = stmt.where(Event.category == category.value)
    if start_utc is not None:
        stmt = stmt.where(Event.date_time >= start_utc)
    if end_utc is not None:
        stmt = stmt.where(Event.date_time <= end_utc)
    if min_price is not None:
        stmt = stmt.where(Event.ticket_price >= min_price)
    if max_price is not None:
        stmt = stmt.where(Event.ticket_price <= max_price)

    stmt = stmt.order_by(Event.date_time.asc(), Event.id.asc())
    return list(db.scalars(stmt).all())


def update_event(db: Session, event_id: int, payload: EventUpdate, now: datetime) -> Event:
    """Partially update an event while preserving seats_available and unique event_code."""
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFoundError("Event not found")

    if payload.date_time is not None:
        _ensure_future_event_time(payload.date_time, now)

    if payload.event_code is not None and payload.event_code != event.event_code:
        conflict = db.scalar(
            select(Event).where(Event.event_code == payload.event_code, Event.id != event_id)
        )
        if conflict is not None:
            raise DuplicateEventCodeError(f"Event code '{payload.event_code}' already exists")

    updates = payload.model_dump(exclude_unset=True)
    for field_name, value in updates.items():
        if field_name == "category" and isinstance(value, EventCategory):
            setattr(event, field_name, value.value)
        elif field_name == "date_time" and isinstance(value, datetime):
            setattr(event, field_name, ensure_utc(value))
        else:
            setattr(event, field_name, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEventCodeError(f"Event code '{payload.event_code}' already exists") from exc

    db.refresh(event)
    return event


def delete_event(db: Session, event_id: int) -> None:
    """Delete an existing event by ID unless it has associated bookings."""
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFoundError("Event not found")

    has_booking = db.scalar(
        select(Booking.id).where(Booking.event_id == event_id).limit(1)
    )
    if has_booking is not None:
        raise EventHasBookingsError("Cannot delete an event with existing bookings")

    db.delete(event)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise EventHasBookingsError("Cannot delete an event with existing bookings") from exc
