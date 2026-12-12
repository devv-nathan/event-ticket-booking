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
5. Start the development server:
   ```bash
   uvicorn app.main:app --reload
   ```
   The health check endpoint is available at `GET http://127.0.0.1:8000/health`.

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini)**: Used as an AI pair-programming assistant inside the workspace for architectural planning, TDD test-case design, scaffolding, and CI workflow setup.

### How AI Was Used
- **Phase 0 (Project Skeleton & CI)**: Used Antigravity to plan a phased TDD delivery roadmap, scaffold the `backend/`, `docs/`, and `prompts/` layout, curate an intentional `backend/requirements.txt` without polluting it with unrelated global packages, author the initial Red-Green health check test (`tests/test_health.py` -> `app/main.py`), and configure GitHub Actions CI.

### Reflection on AI Impact
- AI accelerated initial setup, dependency curation, and CI configuration while preserving strict Red-Green-Refactor discipline—writing and verifying failing tests before adding production code. All generated files, dependency versions, and test outputs were directly inspected and executed locally.
