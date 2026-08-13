"""Health check endpoint."""

from fastapi import APIRouter
from datetime import datetime, timezone
from repomind.config import get_settings
from repomind.schemas.common import HealthResponse

router = APIRouter(tags=["System"])


@router.get("/health", response_model=HealthResponse)
async def health_check():
    """System health check endpoint."""
    settings = get_settings()
    return HealthResponse(
        status="ok",
        version=settings.APP_VERSION,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
