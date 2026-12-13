# Showbyte — Event Ticket Booking System

A full-stack Event Ticket Booking System built using Test-Driven Development (TDD), FastAPI, SQLAlchemy, and a React + Tailwind CSS single-page application.

## Live demo

- **Frontend (Vercel):** [https://event-ticket-booking-snowy.vercel.app](https://event-ticket-booking-snowy.vercel.app)
- **API Docs (Swagger UI on Render):** [https://event-ticket-booking-nchi.onrender.com/docs](https://event-ticket-booking-nchi.onrender.com/docs)

> **Cold-start note:** The backend runs on Render's free tier and spins down when idle, so the first request after inactivity can take up to a minute (the frontend displays a subtle wake-up notice automatically during slow responses).

## Demo accounts

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| Admin | `admin@gmail.com` | `incubyte` | Demo only (throwaway seeded account) |

Reviewers can also register their own normal user account directly from the **Sign up** tab on the login screen (`/register`).

## Screenshots

### Authentication (Log in / Sign up)
![Showbyte Login and Sign-Up Page](docs/screenshots/main.png)
Centered authentication card with unified Log in / Sign up navigation over the animated dark ambient backdrop.

### Upcoming Events Dashboard
![Showbyte Upcoming Events Dashboard](docs/screenshots/home.png)
Upcoming Events view featuring the 4-column search filter panel and perforated ticket-stub cards with category covers and live seat-status badges (`Only N left`, `Sold out`).

## Project Structure

```text
.
├── .github/workflows/   # GitHub Actions CI pipelines
├── backend/             # FastAPI REST API, SQLAlchemy persistence, pytest suite
│   ├── app/
│   └── tests/
├── frontend/            # React + Vite + Tailwind CSS v4 SPA (JavaScript/JSX + Vitest)
│   └── src/
├── docs/                # Architecture notes, test reports, screenshots
└── prompts/             # Unedited AI chat history exports for assessment review
```

## Local Setup (Backend)

### Prerequisites
- Python 3.11+
- Node.js 22+ and npm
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
5. Copy `backend/.env.example` to `backend/.env` and configure `DATABASE_URL`, `JWT_SECRET_KEY`, `CORS_ORIGINS` (defaults to `http://localhost:5173,http://127.0.0.1:5173`), and optional `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
6. Start the development server:
   ```bash
   uvicorn app.main:app --reload
   ```
   The health check endpoint is available at `GET http://127.0.0.1:8000/health`.

## Local Setup (Frontend)

1. Navigate to the frontend directory and install packages cleanly:
   ```bash
   cd frontend
   npm ci
   ```
2. Optional: copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL` (defaults to `http://127.0.0.1:8000`).
3. Run the frontend test suite (Vitest + React Testing Library):
   ```bash
   npm test
   ```
4. Start the Vite dev server (Tailwind CSS v4 via `@tailwindcss/vite`):
   ```bash
   npm run dev
   ```
5. Build the production bundle:
   ```bash
   npm run build
   ```

### Security Note on Browser Token Storage
- The SPA stores the JWT access token and user summary in `localStorage` (`AuthContext`), automatically clearing them on any `401` response from an authenticated API request. This keeps the REST API stateless and straightforward for local SPA development, though `localStorage` is readable by JavaScript (XSS risk). For production deployment, upgrading to `HttpOnly; Secure; SameSite` cookies with CSRF protection would mitigate XSS token theft.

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

## Deployment

### Backend on Render + Neon PostgreSQL
- **Root Directory**: `backend/`
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**:
  ```bash
  uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```
- **Required Environment Variables**:
  - `DATABASE_URL`: Neon PostgreSQL connection string (`postgres://` and `postgresql://` URLs are automatically normalized to `postgresql+psycopg://` in `app/core/database.py`; SQLite-only pragmas remain isolated to SQLite URLs).
  - `JWT_SECRET_KEY`: Strong random secret (`>= 32` characters). When `ENV=production`, the app refuses to start if `JWT_SECRET_KEY` is missing, shorter than 32 characters, or matches placeholder/example values.
  - `ADMIN_EMAIL` & `ADMIN_PASSWORD`: Used on startup (`lifespan`) to create tables and idempotently seed the initial admin account against an empty database.
  - `CORS_ORIGINS`: Comma-separated allowed frontend origin(s), e.g., `https://your-app.vercel.app`.
  - `ENV`: Set to `production`.
  - `PYTHON_VERSION`: `3.11.0`.
- **Optional Environment Variables**:
  - `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` (default `5`) and `LOGIN_RATE_LIMIT_WINDOW_SECONDS` (default `60`).
- **Free-Tier Note**: Render's free web service tier spins down after periods of inactivity, so the first request after idle will experience a cold-start delay (typically 30–60 seconds).

### Frontend on Vercel
- **Root Directory**: `frontend/`
- **Framework Preset**: Vite (`npm run build`, output directory `dist`)
- **SPA Routing**: [frontend/vercel.json](frontend/vercel.json) rewrites all paths (`/(.*) -> /index.html`) so refreshing deep routes like `/bookings` or `/admin` does not return `404`.
- **Required Environment Variable**:
  - `VITE_API_BASE_URL`: Base URL of the deployed Render FastAPI service (without trailing slash).

## Test report

Backend test suite and coverage report (`pytest --cov=app --cov-report=term-missing -v`):

```text
=============================== tests coverage ================================
_______________ coverage: platform win32, python 3.11.0-final-0 _______________

Name                              Stmts   Miss  Cover   Missing
---------------------------------------------------------------
app\__init__.py                       0      0   100%
app\core\__init__.py                  0      0   100%
app\core\clock.py                     7      0   100%
app\core\config.py                   39      0   100%
app\core\database.py                 32      0   100%
app\core\dependencies.py             28      0   100%
app\core\rate_limit.py               34      6    82%   21, 29, 43-45, 48
app\core\security.py                 16      0   100%
app\core\seed.py                     23      0   100%
app\main.py                          45      0   100%
app\models\__init__.py                4      0   100%
app\models\booking.py                15      0   100%
app\models\event.py                  15      0   100%
app\models\user.py                   12      0   100%
app\routers\__init__.py               0      0   100%
app\routers\auth.py                  28      0   100%
app\routers\bookings.py              45      0   100%
app\routers\events.py                78      4    95%   49, 56-58
app\schemas\__init__.py               0      0   100%
app\schemas\auth.py                  39      1    97%   18
app\schemas\booking.py               41      0   100%
app\schemas\event.py                103      5    95%   35, 42, 102, 118, 123
app\services\__init__.py              0      0   100%
app\services\auth_service.py         31      3    90%   39-41
app\services\booking_service.py      77      2    97%   167-168
app\services\event_service.py        99     11    89%   63-65, 145, 147, 153-155, 176-178
---------------------------------------------------------------
TOTAL                               811     32    96%
======================= 90 passed, 1 warning in 49.04s ========================
```

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini)**: Used as an AI pair-programming assistant inside the workspace for architectural planning, TDD test-case design, scaffolding, and CI workflow setup.

### How AI Was Used
- **Phase 0 (Project Skeleton & CI)**: Used Antigravity to plan a phased TDD delivery roadmap, scaffold the `backend/`, `docs/`, and `prompts/` layout, curate an intentional `backend/requirements.txt` without polluting it with unrelated global packages, author the initial Red-Green health check test (`tests/test_health.py` -> `app/main.py`), and configure GitHub Actions CI.
- **Phase 1 (Authentication & RBAC)**: Used Antigravity to review auth edge cases (such as `HTTPBearer(auto_error=False)` for `401` vs `403`, `bcrypt` 72-byte UTF-8 limits, and `PyJWT` string `sub` rules), author 26 auth/RBAC/seeding tests (`tests/test_auth.py`), and implement `core/`, `models/user.py`, `schemas/auth.py`, `services/auth_service.py`, and `routers/auth.py`.
- **Phase 2 (Event Management & Search)**: Used Antigravity to write boundary-tested Red test cases (`tests/test_events.py`) covering injectable UTC clocks, integer-paise validation, normalized unique `event_code` conflicts (`409`), partial `PUT` updates rejecting `seats_available`, and upcoming-only search filters, then implement the Phase 2 event modules.
- **Phase 3 (Bookings, Seat Inventory & Cancellations)**: Used Antigravity to write Red tests (`tests/test_bookings.py`) including a 10-thread last-seat race test, diagnose SQLite read-to-write lock-upgrade deadlocks (`BEGIN IMMEDIATE` vs WAL + clearing read snapshots before conditional `UPDATE`), implement atomic booking/cancellation/add-seats transactions, and verify 20/20 consecutive concurrency stress runs.
- **Phase 4 (React + Tailwind v4 SPA)**: Used Antigravity to configure FastAPI CORS (`test_cors.py`), verify the official Tailwind CSS v4 `@tailwindcss/vite` setup, and implement the frontend in 6 Red-Green vertical slices (price/date helpers, auth/route guards, upcoming events & search, ticket booking limits, My Bookings cancellation visibility, and Admin Console without `seats_available` on edit), plus extend GitHub Actions CI with `npm ci`, `npm test`, and `npm run build`.
- **Phase 5 (Security Hardening & Deploy Prep)**: Used Antigravity to add Red-Green tests and implementations for IP login rate limiting (`429`), security response headers, production `JWT_SECRET_KEY` startup validation, Postgres URL normalization (`psycopg`), empty-DB startup seeding verification, `vercel.json` SPA rewrites, dependency audits (`pip-audit` & `npm audit`), and `pytest-cov` reporting.
- **UI Polish Pass (Showbyte)**: Used Antigravity with the Hallmark design guidelines to rename the application to Showbyte, replace stock utility colors with a cohesive OKLCH palette and `:focus-visible` ring system in `index.css`, add `animate-pulse` skeleton cards, inline SVG action spinners, modal Escape/focus handling, and the >4s cold-start server wake-up notice.

### Reflection on AI Impact
- AI accelerated initial setup, dependency curation, and CI configuration while preserving strict Red-Green-Refactor discipline—writing and verifying failing tests before adding production code. All generated files, dependency versions, and test outputs were directly inspected and executed locally.
