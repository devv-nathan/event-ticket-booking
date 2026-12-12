from datetime import date, datetime, time, timezone
import re

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.clock import ensure_utc, get_utc_now
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.models.user import User
from app.schemas.event import EventCategory, EventCreate, EventResponse, EventUpdate
from app.services.event_service import (
    DuplicateEventCodeError,
    EventHasBookingsError,
    EventNotFoundError,
    InvalidEventDateError,
    InvalidSearchRangeError,
    create_event,
    delete_event,
    list_upcoming_events,
    search_events,
    update_event,
)

router = APIRouter(prefix="/api/events", tags=["events"])

_DATE_ONLY_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _parse_category(raw: str | None) -> EventCategory | None:
    if raw is None:
        return None
    normalized = raw.strip().lower()
    try:
        return EventCategory(normalized)
    except ValueError as exc:
        allowed = ", ".join(c.value for c in EventCategory)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Invalid category '{raw}'. Allowed values: {allowed}",
        ) from exc


def _parse_date_bound(raw: str | None, *, is_end: bool) -> datetime | None:
    if raw is None:
        return None
    cleaned = raw.strip()
    if not cleaned:
        return None

    try:
        if _DATE_ONLY_RE.match(cleaned):
            parsed_date = date.fromisoformat(cleaned)
            bound_time = time.max if is_end else time.min
            return datetime.combine(parsed_date, bound_time, tzinfo=timezone.utc)
        return ensure_utc(datetime.fromisoformat(cleaned))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Invalid date format '{raw}'; expected ISO-8601 date or datetime",
        ) from exc


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def add_event(
    payload: EventCreate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
    now: datetime = Depends(get_utc_now),
) -> EventResponse:
    """Create a new upcoming event (Admin only)."""
    try:
        event = create_event(db, payload, now=now)
    except InvalidEventDateError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    except DuplicateEventCodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return EventResponse.model_validate(event)


@router.get("", response_model=list[EventResponse])
def get_events(
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    now: datetime = Depends(get_utc_now),
) -> list[EventResponse]:
    """List all upcoming events ordered chronologically."""
    events = list_upcoming_events(db, now=now)
    return [EventResponse.model_validate(event) for event in events]


@router.get("/search", response_model=list[EventResponse])
def search_upcoming_events(
    name: str | None = Query(default=None),
    venue: str | None = Query(default=None),
    category: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    now: datetime = Depends(get_utc_now),
) -> list[EventResponse]:
    """Search upcoming events by name, venue, category, date range, and price range."""
    parsed_category = _parse_category(category)
    parsed_start = _parse_date_bound(start_date, is_end=False)
    parsed_end = _parse_date_bound(end_date, is_end=True)

    try:
        events = search_events(
            db,
            now=now,
            name=name,
            venue=venue,
            category=parsed_category,
            start_date=parsed_start,
            end_date=parsed_end,
            min_price=min_price,
            max_price=max_price,
        )
    except InvalidSearchRangeError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    return [EventResponse.model_validate(event) for event in events]


@router.put("/{event_id}", response_model=EventResponse)
def edit_event(
    event_id: int,
    payload: EventUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
    now: datetime = Depends(get_utc_now),
) -> EventResponse:
    """Partially update an existing event (Admin only)."""
    try:
        event = update_event(db, event_id, payload, now=now)
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except InvalidEventDateError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    except DuplicateEventCodeError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    return EventResponse.model_validate(event)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_event(
    event_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    """Delete an event by ID (Admin only)."""
    try:
        delete_event(db, event_id)
    except EventNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except EventHasBookingsError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
