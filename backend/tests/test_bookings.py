from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import threading

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import get_utc_now
from app.models.booking import Booking
from app.models.event import Event
from tests.conftest import DEFAULT_TEST_NOW


def _set_clock(app: FastAPI, now: datetime) -> None:
    app.dependency_overrides[get_utc_now] = lambda: now


def _register_and_login(client: TestClient, name: str, email: str, password: str = "Pass12345") -> dict[str, str]:
    reg = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _seed_event(
    db_session: Session,
    *,
    event_code: str = "BOOK-1",
    name: str = "Live Concert",
    venue: str = "Main Arena",
    category: str = "concert",
    date_time: datetime | None = None,
    ticket_price: int = 100000,
    seats_available: int = 10,
) -> Event:
    event = Event(
        event_code=event_code,
        name=name,
        venue=venue,
        category=category,
        date_time=date_time or (DEFAULT_TEST_NOW + timedelta(days=3)),
        ticket_price=ticket_price,
        seats_available=seats_available,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


# --- Auth & RBAC ---


def test_booking_endpoints_require_authentication(client: TestClient) -> None:
    assert client.post("/api/events/1/book", json={"tickets": 1}).status_code == 401
    assert client.post("/api/events/1/add-seats", json={"seats": 10}).status_code == 401
    assert client.get("/api/bookings/me").status_code == 401
    assert client.post("/api/bookings/1/cancel").status_code == 401


def test_add_seats_forbids_normal_user(
    client: TestClient, user_headers: dict[str, str]
) -> None:
    response = client.post(
        "/api/events/1/add-seats",
        json={"seats": 25},
        headers=user_headers,
    )

    assert response.status_code == 403


# --- Book Tickets ---


def test_book_tickets_decreases_seats_and_returns_booking_with_event_summary(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, ticket_price=125000, seats_available=10)

    response = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 3},
        headers=user_headers,
    )

    assert response.status_code == 201
    data = response.json()
    assert isinstance(data["id"], int)
    assert data["event_id"] == event.id
    assert data["tickets"] == 3
    assert data["total_price"] == 375000
    assert data["status"] == "confirmed"
    assert "booked_at" in data
    assert data["event"]["event_code"] == "BOOK-1"
    assert data["event"]["name"] == "Live Concert"

    db_session.expire_all()
    refreshed = db_session.get(Event, event.id)
    assert refreshed is not None
    assert refreshed.seats_available == 7


@pytest.mark.parametrize(
    "payload",
    [
        {"tickets": 0},
        {"tickets": -2},
        {"tickets": 1.5},
        {"tickets": True},
        {"tickets": "2"},
        {},
    ],
)
def test_book_tickets_invalid_count_returns_422_and_keeps_seats_unchanged(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
    payload: dict,
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, seats_available=8)

    response = client.post(
        f"/api/events/{event.id}/book",
        json=payload,
        headers=user_headers,
    )

    assert response.status_code == 422
    db_session.expire_all()
    assert db_session.get(Event, event.id).seats_available == 8


def test_book_tickets_exceeding_available_seats_returns_409_and_keeps_seats_unchanged(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, seats_available=2)

    response = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 3},
        headers=user_headers,
    )

    assert response.status_code == 409
    db_session.expire_all()
    assert db_session.get(Event, event.id).seats_available == 2


def test_book_tickets_rejects_past_and_exact_now_events_allows_one_second_ahead(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    past_event = _seed_event(
        db_session,
        event_code="PAST-B",
        date_time=DEFAULT_TEST_NOW - timedelta(seconds=1),
        seats_available=5,
    )
    now_event = _seed_event(
        db_session,
        event_code="NOW-B",
        date_time=DEFAULT_TEST_NOW,
        seats_available=5,
    )
    future_event = _seed_event(
        db_session,
        event_code="FUT-B",
        date_time=DEFAULT_TEST_NOW + timedelta(seconds=1),
        seats_available=5,
    )

    past_res = client.post(
        f"/api/events/{past_event.id}/book", json={"tickets": 1}, headers=user_headers
    )
    now_res = client.post(
        f"/api/events/{now_event.id}/book", json={"tickets": 1}, headers=user_headers
    )
    future_res = client.post(
        f"/api/events/{future_event.id}/book", json={"tickets": 1}, headers=user_headers
    )

    assert past_res.status_code == 409
    assert now_res.status_code == 409
    assert future_res.status_code == 201

    db_session.expire_all()
    assert db_session.get(Event, past_event.id).seats_available == 5
    assert db_session.get(Event, now_event.id).seats_available == 5
    assert db_session.get(Event, future_event.id).seats_available == 4


def test_book_tickets_missing_event_returns_404(
    test_app: FastAPI, client: TestClient, user_headers: dict[str, str]
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    response = client.post(
        "/api/events/999999/book",
        json={"tickets": 1},
        headers=user_headers,
    )

    assert response.status_code == 404


def test_booking_stores_price_snapshot_unaffected_by_later_event_price_update(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
    admin_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, ticket_price=100000, seats_available=10)

    booked = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 2},
        headers=user_headers,
    )
    assert booked.status_code == 201
    assert booked.json()["total_price"] == 200000

    updated = client.put(
        f"/api/events/{event.id}",
        json={"ticket_price": 250000},
        headers=admin_headers,
    )
    assert updated.status_code == 200

    my_bookings = client.get("/api/bookings/me", headers=user_headers)
    assert my_bookings.status_code == 200
    assert my_bookings.json()[0]["total_price"] == 200000
    assert my_bookings.json()[0]["event"]["ticket_price"] == 250000


# --- Add Seats ---


def test_add_seats_as_admin_increases_inventory(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    admin_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, seats_available=20)

    response = client.post(
        f"/api/events/{event.id}/add-seats",
        json={"seats": 50},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["seats_available"] == 70


@pytest.mark.parametrize(
    "payload",
    [{"seats": 0}, {"seats": -10}, {"seats": 2.5}, {"seats": False}, {}],
)
def test_add_seats_invalid_count_returns_422(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    admin_headers: dict[str, str],
    payload: dict,
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, seats_available=20)

    response = client.post(
        f"/api/events/{event.id}/add-seats",
        json=payload,
        headers=admin_headers,
    )

    assert response.status_code == 422
    db_session.expire_all()
    assert db_session.get(Event, event.id).seats_available == 20


def test_add_seats_rejects_started_event_with_409_and_missing_with_404(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    admin_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    started = _seed_event(
        db_session,
        event_code="STARTED-ADD",
        date_time=DEFAULT_TEST_NOW,
        seats_available=10,
    )

    started_res = client.post(
        f"/api/events/{started.id}/add-seats",
        json={"seats": 10},
        headers=admin_headers,
    )
    missing_res = client.post(
        "/api/events/999999/add-seats",
        json={"seats": 10},
        headers=admin_headers,
    )

    assert started_res.status_code == 409
    assert missing_res.status_code == 404


# --- My Bookings Visibility & Ordering ---


def test_my_bookings_returns_only_own_bookings_newest_first(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
) -> None:
    alice_headers = _register_and_login(client, "Alice", "alice_b@example.com")
    bob_headers = _register_and_login(client, "Bob", "bob_b@example.com")
    e1 = _seed_event(db_session, event_code="EVT-1", seats_available=20)
    e2 = _seed_event(db_session, event_code="EVT-2", seats_available=20)

    _set_clock(test_app, DEFAULT_TEST_NOW)
    b1 = client.post(f"/api/events/{e1.id}/book", json={"tickets": 1}, headers=alice_headers)
    _set_clock(test_app, DEFAULT_TEST_NOW + timedelta(seconds=10))
    b2 = client.post(f"/api/events/{e2.id}/book", json={"tickets": 2}, headers=alice_headers)
    bob_b = client.post(f"/api/events/{e1.id}/book", json={"tickets": 1}, headers=bob_headers)

    assert b1.status_code == 201 and b2.status_code == 201 and bob_b.status_code == 201

    alice_list = client.get("/api/bookings/me", headers=alice_headers)
    bob_list = client.get("/api/bookings/me", headers=bob_headers)

    assert alice_list.status_code == 200
    assert [item["id"] for item in alice_list.json()] == [b2.json()["id"], b1.json()["id"]]

    assert bob_list.status_code == 200
    assert [item["id"] for item in bob_list.json()] == [bob_b.json()["id"]]


# --- Cancel Booking ---


def test_cancel_booking_returns_seats_and_second_cancel_returns_409(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, seats_available=10)
    booking = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 4},
        headers=user_headers,
    ).json()

    first_cancel = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=user_headers,
    )
    assert first_cancel.status_code == 200
    assert first_cancel.json()["status"] == "cancelled"

    db_session.expire_all()
    assert db_session.get(Event, event.id).seats_available == 10

    second_cancel = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=user_headers,
    )
    assert second_cancel.status_code == 409

    db_session.expire_all()
    assert db_session.get(Event, event.id).seats_available == 10


def test_cancel_booking_forbids_other_user_and_admin_with_403_and_404_when_missing(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    admin_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    owner_headers = _register_and_login(client, "Owner", "owner@example.com")
    stranger_headers = _register_and_login(client, "Stranger", "stranger@example.com")
    event = _seed_event(db_session, seats_available=10)

    booking = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 2},
        headers=owner_headers,
    ).json()

    stranger_res = client.post(
        f"/api/bookings/{booking['id']}/cancel", headers=stranger_headers
    )
    admin_res = client.post(
        f"/api/bookings/{booking['id']}/cancel", headers=admin_headers
    )
    missing_res = client.post(
        "/api/bookings/999999/cancel", headers=owner_headers
    )

    assert stranger_res.status_code == 403
    assert admin_res.status_code == 403
    assert missing_res.status_code == 404

    db_session.expire_all()
    assert db_session.get(Event, event.id).seats_available == 8


def test_cancel_booking_boundary_one_second_before_allowed_exact_start_rejected(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
) -> None:
    start_time = DEFAULT_TEST_NOW + timedelta(hours=2)
    event = _seed_event(db_session, date_time=start_time, seats_available=10)

    _set_clock(test_app, DEFAULT_TEST_NOW)
    b1 = client.post(f"/api/events/{event.id}/book", json={"tickets": 2}, headers=user_headers).json()
    b2 = client.post(f"/api/events/{event.id}/book", json={"tickets": 2}, headers=user_headers).json()

    # 1 second before event start -> allowed
    _set_clock(test_app, start_time - timedelta(seconds=1))
    allowed = client.post(f"/api/bookings/{b1['id']}/cancel", headers=user_headers)
    assert allowed.status_code == 200
    assert allowed.json()["status"] == "cancelled"

    # Exactly at event start -> rejected
    _set_clock(test_app, start_time)
    rejected = client.post(f"/api/bookings/{b2['id']}/cancel", headers=user_headers)
    assert rejected.status_code == 409

    db_session.expire_all()
    assert db_session.get(Booking, b2["id"]).status == "confirmed"
    assert db_session.get(Event, event.id).seats_available == 8


# --- Delete Event With Existing Bookings ---


@pytest.mark.parametrize("cancel_first", [False, True])
def test_delete_event_with_bookings_returns_409(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
    admin_headers: dict[str, str],
    cancel_first: bool,
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, event_code=f"NODEL-{cancel_first}", seats_available=10)
    booking = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 1},
        headers=user_headers,
    ).json()

    if cancel_first:
        cancel_res = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
        assert cancel_res.status_code == 200

    delete_res = client.delete(f"/api/events/{event.id}", headers=admin_headers)
    assert delete_res.status_code == 409

    db_session.expire_all()
    assert db_session.get(Event, event.id) is not None
    assert db_session.get(Booking, booking["id"]) is not None


# --- Concurrency / Last-Seat Race ---


def test_concurrent_last_seat_booking_race_allows_exact_seat_count_only(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    event = _seed_event(db_session, event_code="RACE-2", seats_available=2)
    user_tokens = [
        _register_and_login(client, f"Racer {i}", f"racer{i}@example.com")
        for i in range(10)
    ]

    barrier = threading.Barrier(10)

    def _attempt(headers: dict[str, str]) -> int:
        barrier.wait(timeout=10)
        res = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 1},
            headers=headers,
        )
        return res.status_code

    with ThreadPoolExecutor(max_workers=10) as pool:
        statuses = list(pool.map(_attempt, user_tokens))

    assert sorted(statuses) == [201, 201] + [409] * 8

    db_session.expire_all()
    refreshed_event = db_session.get(Event, event.id)
    assert refreshed_event is not None
    assert refreshed_event.seats_available == 0

    booking_count = db_session.scalar(
        select(func.count())
        .select_from(Booking)
        .where(Booking.event_id == event.id, Booking.status == "confirmed")
    )
    assert booking_count == 2
