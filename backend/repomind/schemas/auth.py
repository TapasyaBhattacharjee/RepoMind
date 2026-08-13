"""Auth Pydantic schemas for registration, login, and user responses."""

from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime


class UserRegisterRequest(BaseModel):
    """Registration request body."""
    email: str = Field(..., min_length=5, max_length=255, examples=["dev@example.com"])
    username: str = Field(..., min_length=3, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$")
    password: str = Field(..., min_length=8, max_length=128)


class UserLoginRequest(BaseModel):
    """Login request body."""
    email: str = Field(..., examples=["dev@example.com"])
    password: str = Field(...)


class UserResponse(BaseModel):
    """Public user information."""
    id: UUID
    email: str
    username: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthTokenResponse(BaseModel):
    """Login/register response with JWT token."""
    token: str
    user: UserResponse
