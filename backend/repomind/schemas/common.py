"""Common Pydantic schemas used across multiple endpoints."""

from pydantic import BaseModel
from typing import Generic, TypeVar


T = TypeVar("T")


class ErrorDetail(BaseModel):
    """Standard error response."""
    code: str
    message: str


class ErrorResponse(BaseModel):
    """Wrapped error response."""
    error: ErrorDetail


class PaginatedResponse(BaseModel, Generic[T]):
    """Generic paginated list response."""
    items: list[T]
    total: int
    page: int
    limit: int


class HealthResponse(BaseModel):
    """Health check response."""
    status: str
    version: str
    timestamp: str
