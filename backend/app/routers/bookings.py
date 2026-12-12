from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.clock import get_utc_now
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.models.user import User
from app.schemas.booking import AddSeatsRequest, BookingResponse, BookTicketsRequest
from app.schemas.event import EventResponse
from app.services.booking_service import (
    BookingAlreadyCancelledError,
    BookingForbiddenError,
    BookingNotFoundError,
    EventAlreadyStartedError,
    InsufficientSeatsError,
    add_seats,
    book_tickets,
    cancel_booking,
    list_user_bookings,
)
from app.services.event_service import EventNotFoundError

router = APIRouter(prefix="/api", tags=["bookings"])


@router.post(
    "/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event_tickets(
    event_id: int,
    payload: BookTicketsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    now: datetime = Depends(get_utc_now),
) -> BookingResponse:
    """Book tickets for an upcoming event."""
    try:
        booking = book_tickets(
            db,
            event_id=event_id,
            user_id=current_user.id,
            tickets=payload.tickets,
            now=now,
        )
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except (EventAlreadyStartedError, InsufficientSeatsError) as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    return BookingResponse.model_validate(booking)


@router.post("/events/{event_id}/add-seats", response_model=EventResponse)
def add_event_seats(
    event_id: int,
    payload: AddSeatsRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
    now: datetime = Depends(get_utc_now),
) -> EventResponse:
    """Add seats to an upcoming event (Admin only)."""
    try:
        event = add_seats(
            db,
            event_id=event_id,
            seats=payload.seats,
            now=now,
        )
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except EventAlreadyStartedError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    return EventResponse.model_validate(event)


@router.get("/bookings/me", response_model=list[BookingResponse])
def get_my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BookingResponse]:
    """List the logged-in user's bookings ordered newest first."""
    bookings = list_user_bookings(db, user_id=current_user.id)
    return [BookingResponse.model_validate(booking) for booking in bookings]


@router.post("/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_my_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    now: datetime = Depends(get_utc_now),
) -> BookingResponse:
    """Cancel a booking owned by the logged-in user before the event starts."""
    try:
        booking = cancel_booking(
            db,
            booking_id=booking_id,
            user_id=current_user.id,
            now=now,
        )
    except BookingNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except BookingForbiddenError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except (BookingAlreadyCancelledError, EventAlreadyStartedError) as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    return BookingResponse.model_validate(booking)
