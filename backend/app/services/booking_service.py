from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.core.clock import ensure_utc
from app.models.booking import Booking
from app.models.event import Event
from app.services.event_service import EventNotFoundError


class InsufficientSeatsError(Exception):
    """Raised when requested tickets exceed available seats."""


class EventAlreadyStartedError(Exception):
    """Raised when booking, adding seats, or cancelling after the event start time."""


class BookingNotFoundError(Exception):
    """Raised when the requested booking ID does not exist."""


class BookingForbiddenError(Exception):
    """Raised when a user attempts to cancel a booking owned by another user."""


class BookingAlreadyCancelledError(Exception):
    """Raised when attempting to cancel a booking that is already cancelled."""


def _get_booking_with_event(db: Session, booking_id: int) -> Booking | None:
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event))
        .where(Booking.id == booking_id)
    )
    return db.scalar(stmt)


def book_tickets(
    db: Session,
    *,
    event_id: int,
    user_id: int,
    tickets: int,
    now: datetime,
) -> Booking:
    """Atomically decrement event seats and create a confirmed booking with price snapshot."""
    current_utc = ensure_utc(now)

    # End any read-only snapshot (e.g. from auth dependency) so the conditional UPDATE
    # starts a fresh write transaction without SQLite read->write upgrade deadlocks.
    db.rollback()
    result = db.execute(
        update(Event)
        .where(
            Event.id == event_id,
            Event.date_time > current_utc,
            Event.seats_available >= tickets,
        )
        .values(seats_available=Event.seats_available - tickets)
    )
    if result.rowcount != 1:
        db.rollback()
        event = db.get(Event, event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        if ensure_utc(event.date_time) <= current_utc:
            raise EventAlreadyStartedError(
                "Cannot book tickets for an event that has already started"
            )
        raise InsufficientSeatsError("Not enough seats available")

    event = db.get(Event, event_id)
    assert event is not None
    booking = Booking(
        user_id=user_id,
        event_id=event_id,
        tickets=tickets,
        total_price=event.ticket_price * tickets,
        booked_at=current_utc,
        status="confirmed",
    )
    db.add(booking)
    db.commit()

    db.expire_all()
    loaded = _get_booking_with_event(db, booking.id)
    assert loaded is not None
    return loaded


def add_seats(
    db: Session,
    *,
    event_id: int,
    seats: int,
    now: datetime,
) -> Event:
    """Atomically add seats to an upcoming event (Admin only)."""
    current_utc = ensure_utc(now)

    db.rollback()
    result = db.execute(
        update(Event)
        .where(Event.id == event_id, Event.date_time > current_utc)
        .values(seats_available=Event.seats_available + seats)
    )
    if result.rowcount != 1:
        db.rollback()
        event = db.get(Event, event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        raise EventAlreadyStartedError("Cannot add seats to an event that has already started")

    db.commit()
    event = db.get(Event, event_id)
    assert event is not None
    db.refresh(event)
    return event


def list_user_bookings(db: Session, *, user_id: int) -> list[Booking]:
    """Return all bookings for the authenticated user, ordered newest first."""
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event))
        .where(Booking.user_id == user_id)
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(stmt).all())


def cancel_booking(
    db: Session,
    *,
    booking_id: int,
    user_id: int,
    now: datetime,
) -> Booking:
    """Atomically cancel a confirmed booking owned by user_id before event start and restore seats."""
    booking = _get_booking_with_event(db, booking_id)
    if booking is None:
        raise BookingNotFoundError("Booking not found")

    if booking.user_id != user_id:
        raise BookingForbiddenError("You can only cancel your own bookings")

    if booking.status != "confirmed":
        raise BookingAlreadyCancelledError("Booking is already cancelled")

    if ensure_utc(booking.event.date_time) <= ensure_utc(now):
        raise EventAlreadyStartedError("Cannot cancel booking after the event has started")

    target_event_id = booking.event_id
    tickets_to_restore = booking.tickets

    # Clear read snapshot before starting the atomic cancel write transaction.
    db.rollback()
    result = db.execute(
        update(Booking)
        .where(Booking.id == booking_id, Booking.status == "confirmed")
        .values(status="cancelled")
    )
    if result.rowcount != 1:
        db.rollback()
        raise BookingAlreadyCancelledError("Booking is already cancelled")

    db.execute(
        update(Event)
        .where(Event.id == target_event_id)
        .values(seats_available=Event.seats_available + tickets_to_restore)
    )
    db.commit()

    db.expire_all()
    loaded = _get_booking_with_event(db, booking_id)
    assert loaded is not None
    return loaded
