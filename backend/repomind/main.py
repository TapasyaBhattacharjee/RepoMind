"""FastAPI application factory and main entry point."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
import structlog

from repomind.config import get_settings
from repomind.api import health, auth, repositories, files, symbols, dependencies, search, chat, history, overview, architecture, impact
from repomind.middleware.error_handler import (
    APIException,
    api_exception_handler,
    validation_exception_handler,
    global_exception_handler,
)

logger = structlog.get_logger()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="Backend API for RepoMind Codebase Intelligence",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
    )

    # Middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  # In production, this should be restricted
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Exception Handlers
    app.add_exception_handler(APIException, api_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(Exception, global_exception_handler)

    # Routers
    app.include_router(health.router, prefix="/api")
    app.include_router(auth.router, prefix="/api")
    app.include_router(repositories.router, prefix="/api")
    app.include_router(files.router, prefix="/api")
    app.include_router(symbols.router, prefix="/api")
    app.include_router(dependencies.router, prefix="/api")
    app.include_router(search.router, prefix="/api")
    app.include_router(chat.router, prefix="/api")
    app.include_router(history.router, prefix="/api")
    app.include_router(overview.router, prefix="/api")
    app.include_router(architecture.router, prefix="/api")
    app.include_router(impact.router, prefix="/api")

    @app.on_event("startup")
    async def startup_event():
        logger.info("application_startup", version=settings.APP_VERSION)

    @app.on_event("shutdown")
    async def shutdown_event():
        logger.info("application_shutdown")

    return app


app = create_app()
