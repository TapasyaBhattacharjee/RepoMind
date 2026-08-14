"""Global exception handling middleware."""

from fastapi import Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
import structlog
from repomind.schemas.common import ErrorResponse, ErrorDetail

logger = structlog.get_logger()


class APIException(Exception):
    """Base class for all expected API errors."""
    def __init__(self, message: str, code: str = "internal_error", status_code: int = 500):
        self.message = message
        self.code = code
        self.status_code = status_code


class NotFoundError(APIException):
    def __init__(self, message: str = "Resource not found"):
        super().__init__(message, "not_found", 404)


class UnauthorizedError(APIException):
    def __init__(self, message: str = "Unauthorized"):
        super().__init__(message, "unauthorized", 401)


class ValidationError(APIException):
    def __init__(self, message: str = "Validation error"):
        super().__init__(message, "validation_error", 400)


async def api_exception_handler(request: Request, exc: APIException) -> JSONResponse:
    """Handle custom API exceptions."""
    if exc.status_code >= 500:
        logger.error("api_error", path=request.url.path, code=exc.code, message=exc.message)
    else:
        logger.warning("api_warning", path=request.url.path, code=exc.code, message=exc.message)
        
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorResponse(
            error=ErrorDetail(code=exc.code, message=exc.message)
        ).model_dump()
    )


async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    """Handle FastAPI Pydantic validation errors."""
    message = "; ".join([f"{'.'.join(str(l) for l in err['loc'])}: {err['msg']}" for err in exc.errors()])
    logger.warning("validation_error", path=request.url.path, errors=exc.errors())
    return JSONResponse(
        status_code=422,
        content=ErrorResponse(
            error=ErrorDetail(code="validation_error", message=message)
        ).model_dump()
    )


async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Handle all other unhandled exceptions."""
    logger.exception("unhandled_exception", path=request.url.path, error=str(exc))
    import traceback
    tb = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
    return JSONResponse(
        status_code=500,
        content=ErrorResponse(
            error=ErrorDetail(code="internal_error", message=f"Unhandled: {str(exc)}\n{tb}")
        ).model_dump()
    )
