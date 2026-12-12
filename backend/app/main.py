from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.models  # noqa: F401 - ensure ORM models are registered on Base.metadata
from app.core.config import get_settings
from app.core.database import Base, build_engine, create_session_factory
from app.core.seed import seed_admin
from app.routers.auth import router as auth_router
from app.routers.bookings import router as bookings_router
from app.routers.events import router as events_router


def create_app(database_url: str | None = None) -> FastAPI:
    """Application factory configuring database lifecycle, CORS, and API routers."""
    settings = get_settings()
    resolved_db_url = database_url or settings.database_url
    engine = build_engine(resolved_db_url)
    session_factory = create_session_factory(engine)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        Base.metadata.create_all(bind=engine)
        with session_factory() as db:
            seed_admin(db)
        try:
            yield
        finally:
            engine.dispose()

    application = FastAPI(
        title="Event Ticket Booking API",
        version="0.1.0",
        lifespan=lifespan,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    application.state.engine = engine
    application.state.session_factory = session_factory

    @application.get("/health")
    def health_check() -> dict[str, str]:
        """Return service health status."""
        return {"status": "ok"}

    application.include_router(auth_router)
    application.include_router(events_router)
    application.include_router(bookings_router)
    return application


app = create_app()
