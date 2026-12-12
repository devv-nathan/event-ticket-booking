from datetime import datetime, timedelta, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.clock import get_utc_now
from app.models.event import Event
from tests.conftest import DEFAULT_TEST_NOW


def _set_clock(app: FastAPI, now: datetime) -> None:
    app.dependency_overrides[get_utc_now] = lambda: now


def _event_payload(
    *,
    event_code: str = "CONF-2026",
    name: str = "Tech Summit 2026",
    venue: str = "Bengaluru International Centre",
    category: str = "conference",
    date_time: datetime | None = None,
    ticket_price: int = 150000,
    seats_available: int = 100,
) -> dict:
    resolved_dt = date_time or (DEFAULT_TEST_NOW + timedelta(days=5))
    return {
        "event_code": event_code,
        "name": name,
        "venue": venue,
        "category": category,
        "date_time": resolved_dt.isoformat(),
        "ticket_price": ticket_price,
        "seats_available": seats_available,
    }


def _seed_event(
    db_session: Session,
    *,
    event_code: str,
    name: str,
    venue: str,
    category: str,
    date_time: datetime,
    ticket_price: int,
    seats_available: int = 50,
) -> Event:
    event = Event(
        event_code=event_code,
        name=name,
        venue=venue,
        category=category,
        date_time=date_time,
        ticket_price=ticket_price,
        seats_available=seats_available,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


# --- Auth & RBAC ---


def test_events_endpoints_require_authentication(client: TestClient) -> None:
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events/search").status_code == 401
    assert client.post("/api/events", json=_event_payload()).status_code == 401
    assert client.put("/api/events/1", json={"name": "Updated"}).status_code == 401
    assert client.delete("/api/events/1").status_code == 401


def test_events_write_endpoints_forbid_normal_user(
    client: TestClient, user_headers: dict[str, str]
) -> None:
    assert (
        client.post("/api/events", json=_event_payload(), headers=user_headers).status_code == 403
    )
    assert (
        client.put("/api/events/1", json={"name": "Updated"}, headers=user_headers).status_code
        == 403
    )
    assert client.delete("/api/events/1", headers=user_headers).status_code == 403


# --- Create Event ---


def test_create_event_as_admin_normalizes_code_and_category_returns_201(
    test_app: FastAPI, client: TestClient, admin_headers: dict[str, str]
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    payload = _event_payload(
        event_code="  rock-001  ",
        name="Rock Night",
        venue="Mumbai Arena",
        category="Concert",
        date_time=DEFAULT_TEST_NOW + timedelta(days=2),
        ticket_price=249900,
        seats_available=250,
    )

    response = client.post("/api/events", json=payload, headers=admin_headers)

    assert response.status_code == 201
    data = response.json()
    assert isinstance(data["id"], int)
    assert data["event_code"] == "ROCK-001"
    assert data["name"] == "Rock Night"
    assert data["venue"] == "Mumbai Arena"
    assert data["category"] == "concert"
    assert data["ticket_price"] == 249900
    assert data["seats_available"] == 250
    assert "created_at" in data


def test_create_event_duplicate_code_returns_409(
    test_app: FastAPI, client: TestClient, admin_headers: dict[str, str]
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    first = client.post(
        "/api/events",
        json=_event_payload(event_code="EVT-100"),
        headers=admin_headers,
    )
    assert first.status_code == 201

    duplicate = client.post(
        "/api/events",
        json=_event_payload(event_code=" evt-100 ", name="Another Event"),
        headers=admin_headers,
    )

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"]


@pytest.mark.parametrize(
    "overrides",
    [
        {"category": "webinar"},
        {"ticket_price": -1},
        {"ticket_price": 199.99},
        {"seats_available": -5},
        {"event_code": "   "},
        {"name": "   "},
        {"venue": "   "},
    ],
)
def test_create_event_invalid_fields_return_422(
    test_app: FastAPI, client: TestClient, admin_headers: dict[str, str], overrides: dict
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    payload = _event_payload()
    payload.update(overrides)

    response = client.post("/api/events", json=payload, headers=admin_headers)

    assert response.status_code == 422


def test_create_event_rejects_past_and_exact_now_allows_one_second_future(
    test_app: FastAPI, client: TestClient, admin_headers: dict[str, str]
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)

    past_res = client.post(
        "/api/events",
        json=_event_payload(
            event_code="PAST-1",
            date_time=DEFAULT_TEST_NOW - timedelta(seconds=1),
        ),
        headers=admin_headers,
    )
    exact_now_res = client.post(
        "/api/events",
        json=_event_payload(
            event_code="NOW-1",
            date_time=DEFAULT_TEST_NOW,
        ),
        headers=admin_headers,
    )
    future_res = client.post(
        "/api/events",
        json=_event_payload(
            event_code="FUT-1",
            date_time=DEFAULT_TEST_NOW + timedelta(seconds=1),
        ),
        headers=admin_headers,
    )

    assert past_res.status_code == 422
    assert exact_now_res.status_code == 422
    assert future_res.status_code == 201


# --- List Upcoming Events ---


def test_list_events_returns_only_strictly_upcoming_events_in_chronological_order(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    _seed_event(
        db_session,
        event_code="PAST-EVT",
        name="Past Show",
        venue="Hall A",
        category="theatre",
        date_time=DEFAULT_TEST_NOW - timedelta(seconds=1),
        ticket_price=50000,
    )
    _seed_event(
        db_session,
        event_code="NOW-EVT",
        name="Starting Exactly Now",
        venue="Hall B",
        category="concert",
        date_time=DEFAULT_TEST_NOW,
        ticket_price=75000,
    )
    _seed_event(
        db_session,
        event_code="LATER-EVT",
        name="Later Event",
        venue="Hall D",
        category="sports",
        date_time=DEFAULT_TEST_NOW + timedelta(days=3),
        ticket_price=90000,
    )
    _seed_event(
        db_session,
        event_code="SOON-EVT",
        name="One Second Ahead",
        venue="Hall C",
        category="other",
        date_time=DEFAULT_TEST_NOW + timedelta(seconds=1),
        ticket_price=60000,
    )

    response = client.get("/api/events", headers=user_headers)

    assert response.status_code == 200
    codes = [item["event_code"] for item in response.json()]
    assert codes == ["SOON-EVT", "LATER-EVT"]

    # Advancing clock past SOON-EVT excludes it too
    _set_clock(test_app, DEFAULT_TEST_NOW + timedelta(seconds=1))
    after_tick = client.get("/api/events", headers=user_headers)
    assert after_tick.status_code == 200
    assert [item["event_code"] for item in after_tick.json()] == ["LATER-EVT"]


# --- Search Events ---


def test_search_events_filters_upcoming_only_by_name_venue_category_date_and_price(
    test_app: FastAPI,
    client: TestClient,
    db_session: Session,
    user_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    _seed_event(
        db_session,
        event_code="PAST-JAZZ",
        name="Past Jazz Concert",
        venue="Blue Note",
        category="concert",
        date_time=DEFAULT_TEST_NOW - timedelta(hours=1),
        ticket_price=50000,
    )
    _seed_event(
        db_session,
        event_code="NOW-JAZZ",
        name="Now Jazz Concert",
        venue="Blue Note",
        category="concert",
        date_time=DEFAULT_TEST_NOW,
        ticket_price=50000,
    )
    _seed_event(
        db_session,
        event_code="JAZZ-1",
        name="Midnight Jazz Night",
        venue="Blue Note Club",
        category="concert",
        date_time=datetime(2026, 12, 20, 20, 0, tzinfo=timezone.utc),
        ticket_price=100000,
    )
    _seed_event(
        db_session,
        event_code="TECH-1",
        name="PyCon India",
        venue="Bengaluru Expo",
        category="conference",
        date_time=datetime(2026, 12, 22, 9, 0, tzinfo=timezone.utc),
        ticket_price=250000,
    )
    _seed_event(
        db_session,
        event_code="SPORT-1",
        name="City Derby",
        venue="National Stadium",
        category="sports",
        date_time=datetime(2026, 12, 25, 18, 30, tzinfo=timezone.utc),
        ticket_price=150000,
    )

    # Substring case-insensitive name & venue + upcoming-only guarantee
    by_name = client.get("/api/events/search", params={"name": "jazz"}, headers=user_headers)
    assert by_name.status_code == 200
    assert [e["event_code"] for e in by_name.json()] == ["JAZZ-1"]

    by_venue = client.get("/api/events/search", params={"venue": "EXPO"}, headers=user_headers)
    assert by_venue.status_code == 200
    assert [e["event_code"] for e in by_venue.json()] == ["TECH-1"]

    # Exact category match (case-insensitive query input)
    by_cat = client.get("/api/events/search", params={"category": "Sports"}, headers=user_headers)
    assert by_cat.status_code == 200
    assert [e["event_code"] for e in by_cat.json()] == ["SPORT-1"]

    # Inclusive price range
    by_price = client.get(
        "/api/events/search",
        params={"min_price": 100000, "max_price": 150000},
        headers=user_headers,
    )
    assert by_price.status_code == 200
    assert [e["event_code"] for e in by_price.json()] == ["JAZZ-1", "SPORT-1"]

    # Inclusive date range (date-only end_date covers the full UTC day)
    by_date = client.get(
        "/api/events/search",
        params={"start_date": "2026-12-22", "end_date": "2026-12-25"},
        headers=user_headers,
    )
    assert by_date.status_code == 200
    assert [e["event_code"] for e in by_date.json()] == ["TECH-1", "SPORT-1"]


def test_search_events_rejects_inverted_ranges_and_invalid_params_with_422(
    test_app: FastAPI, client: TestClient, user_headers: dict[str, str]
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)

    bad_price_range = client.get(
        "/api/events/search",
        params={"min_price": 200000, "max_price": 100000},
        headers=user_headers,
    )
    bad_date_range = client.get(
        "/api/events/search",
        params={"start_date": "2026-12-25", "end_date": "2026-12-20"},
        headers=user_headers,
    )
    bad_category = client.get(
        "/api/events/search",
        params={"category": "invalid"},
        headers=user_headers,
    )
    neg_price = client.get(
        "/api/events/search",
        params={"min_price": -1},
        headers=user_headers,
    )

    assert bad_price_range.status_code == 422
    assert bad_date_range.status_code == 422
    assert bad_category.status_code == 422
    assert neg_price.status_code == 422


# --- Update Event ---


def test_update_event_partial_update_and_keeps_own_code(
    test_app: FastAPI, client: TestClient, admin_headers: dict[str, str]
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    created = client.post(
        "/api/events",
        json=_event_payload(event_code="THEA-1", name="Hamlet", ticket_price=80000),
        headers=admin_headers,
    ).json()

    updated = client.put(
        f"/api/events/{created['id']}",
        json={"event_code": "thea-1", "name": "Hamlet (Matinee)", "ticket_price": 95000},
        headers=admin_headers,
    )

    assert updated.status_code == 200
    data = updated.json()
    assert data["event_code"] == "THEA-1"
    assert data["name"] == "Hamlet (Matinee)"
    assert data["ticket_price"] == 95000
    assert data["venue"] == created["venue"]
    assert data["seats_available"] == created["seats_available"]


def test_update_event_duplicate_code_returns_409(
    test_app: FastAPI, client: TestClient, admin_headers: dict[str, str]
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    e1 = client.post(
        "/api/events", json=_event_payload(event_code="EVT-A"), headers=admin_headers
    ).json()
    client.post("/api/events", json=_event_payload(event_code="EVT-B"), headers=admin_headers)

    conflict = client.put(
        f"/api/events/{e1['id']}",
        json={"event_code": "evt-b"},
        headers=admin_headers,
    )

    assert conflict.status_code == 409


def test_update_event_rejects_seats_available_and_past_or_now_dates_with_422(
    test_app: FastAPI, client: TestClient, admin_headers: dict[str, str]
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    created = client.post(
        "/api/events", json=_event_payload(event_code="EVT-EDIT"), headers=admin_headers
    ).json()

    seats_res = client.put(
        f"/api/events/{created['id']}",
        json={"seats_available": 200},
        headers=admin_headers,
    )
    past_res = client.put(
        f"/api/events/{created['id']}",
        json={"date_time": (DEFAULT_TEST_NOW - timedelta(seconds=1)).isoformat()},
        headers=admin_headers,
    )
    now_res = client.put(
        f"/api/events/{created['id']}",
        json={"date_time": DEFAULT_TEST_NOW.isoformat()},
        headers=admin_headers,
    )
    missing_res = client.put(
        "/api/events/999999",
        json={"name": "Nope"},
        headers=admin_headers,
    )

    assert seats_res.status_code == 422
    assert past_res.status_code == 422
    assert now_res.status_code == 422
    assert missing_res.status_code == 404


# --- Delete Event ---


def test_delete_event_returns_204_and_404_when_missing(
    test_app: FastAPI,
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    _set_clock(test_app, DEFAULT_TEST_NOW)
    created = client.post(
        "/api/events", json=_event_payload(event_code="DEL-1"), headers=admin_headers
    ).json()

    deleted = client.delete(f"/api/events/{created['id']}", headers=admin_headers)
    assert deleted.status_code == 204
    assert deleted.content == b""

    listed = client.get("/api/events", headers=user_headers)
    assert listed.status_code == 200
    assert listed.json() == []

    missing = client.delete(f"/api/events/{created['id']}", headers=admin_headers)
    assert missing.status_code == 404
