from fastapi import FastAPI

app = FastAPI(title="Event Ticket Booking API", version="0.1.0")


@app.get("/health")
def health_check() -> dict[str, str]:
    """Return service health status."""
    return {"status": "ok"}
