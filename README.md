# Event Ticket Booking System

A full-stack Event Ticket Booking System built using Test-Driven Development (TDD), FastAPI, SQLAlchemy, and a React + Tailwind CSS single-page application.

## Project Structure

```text
.
├── .github/workflows/   # GitHub Actions CI pipelines
├── backend/             # FastAPI REST API, SQLAlchemy persistence, pytest suite
│   ├── app/
│   └── tests/
├── docs/                # Architecture notes, test reports, screenshots
└── prompts/             # Unedited AI chat history exports for assessment review
```

## Local Setup (Backend)

### Prerequisites
- Python 3.11+
- Git

### Installation & Running Tests

1. Navigate to the backend directory and create a virtual environment:
   ```bash
   cd backend
   python -m venv venv
   ```
2. Activate the virtual environment:
   - **Windows (PowerShell):**
     ```powershell
     .\venv\Scripts\Activate.ps1
     ```
   - **macOS / Linux:**
     ```bash
     source venv/bin/activate
     ```
3. Install intentional backend dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the test suite:
   ```bash
   pytest -v
   ```
5. Copy `backend/.env.example` to `backend/.env` and configure `DATABASE_URL`, `JWT_SECRET_KEY`, and optional `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
6. Start the development server:
   ```bash
   uvicorn app.main:app --reload
   ```
   The health check endpoint is available at `GET http://127.0.0.1:8000/health`.

## API & Domain Conventions

- **Pricing (`ticket_price`)**: Stored and transmitted as **integer paise** (e.g., `150000` represents `1500.00`, where `100 paise = 1.00` major currency unit). Using exact integers avoids floating-point rounding drift and works uniformly across SQLite (which lacks a native `Decimal` type) and PostgreSQL. The frontend divides by `100` for display.
- **Categories (`category`)**: Fixed lowercase set: `concert`, `conference`, `sports`, `theatre`, `other`.
- **Timestamps (`date_time`)**: Stored and compared in UTC (ISO-8601). Events starting at or before the current UTC timestamp are treated as past (not upcoming).
- **Event Updates (`PUT /api/events/{id}`)**: Supports partial updates; `seats_available` is rejected (`422`) on `PUT` so seat inventory only changes through ticket bookings and the admin `add-seats` workflow.
- **Bookings & Cancellations**:
  - `POST /api/events/{id}/book`: Validates whole-integer `tickets >= 1`, blocks events at or past start time (`409`), atomically decrements `seats_available` via a conditional SQL `UPDATE`, and snapshots `total_price = ticket_price * tickets` (integer paise) at booking time.
  - `POST /api/events/{id}/add-seats`: Admin-only whole-integer `seats >= 1` top-up (`409` if event has started).
  - `GET /api/bookings/me`: Returns the authenticated user's bookings newest first with nested `event` summary.
  - `POST /api/bookings/{id}/cancel`: Owner-only (`403` for any other user including admins), strictly before event start (`409` at/after start), idempotent via conditional `UPDATE ... WHERE status='confirmed'` (`409` on double cancel), atomically restoring `seats_available`.
  - `DELETE /api/events/{id}`: Rejected with `409` if the event has any associated bookings so booking history is never orphaned.

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini)**: Used as an AI pair-programming assistant inside the workspace for architectural planning, TDD test-case design, scaffolding, and CI workflow setup.

### How AI Was Used
- **Phase 0 (Project Skeleton & CI)**: Used Antigravity to plan a phased TDD delivery roadmap, scaffold the `backend/`, `docs/`, and `prompts/` layout, curate an intentional `backend/requirements.txt` without polluting it with unrelated global packages, author the initial Red-Green health check test (`tests/test_health.py` -> `app/main.py`), and configure GitHub Actions CI.
- **Phase 1 (Authentication & RBAC)**: Used Antigravity to review auth edge cases (such as `HTTPBearer(auto_error=False)` for `401` vs `403`, `bcrypt` 72-byte UTF-8 limits, and `PyJWT` string `sub` rules), author 26 auth/RBAC/seeding tests (`tests/test_auth.py`), and implement `core/`, `models/user.py`, `schemas/auth.py`, `services/auth_service.py`, and `routers/auth.py`.
- **Phase 2 (Event Management & Search)**: Used Antigravity to write boundary-tested Red test cases (`tests/test_events.py`) covering injectable UTC clocks, integer-paise validation, normalized unique `event_code` conflicts (`409`), partial `PUT` updates rejecting `seats_available`, and upcoming-only search filters, then implement the Phase 2 event modules.
- **Phase 3 (Bookings, Seat Inventory & Cancellations)**: Used Antigravity to write Red tests (`tests/test_bookings.py`) including a 10-thread last-seat race test, diagnose SQLite read-to-write lock-upgrade deadlocks (`BEGIN IMMEDIATE` vs WAL + clearing read snapshots before conditional `UPDATE`), implement atomic booking/cancellation/add-seats transactions, and verify 20/20 consecutive concurrency stress runs.

### Reflection on AI Impact
- AI accelerated initial setup, dependency curation, and CI configuration while preserving strict Red-Green-Refactor discipline—writing and verifying failing tests before adding production code. All generated files, dependency versions, and test outputs were directly inspected and executed locally.
