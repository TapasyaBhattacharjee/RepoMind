"""Auth API endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Annotated

from repomind.database import get_db
from repomind.schemas.auth import UserRegisterRequest, UserLoginRequest, AuthTokenResponse, UserResponse
from repomind.services.auth_service import AuthService
from repomind.middleware.error_handler import UnauthorizedError
from repomind.middleware.auth import CurrentUser

router = APIRouter(prefix="/auth", tags=["Auth"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.post("/register", response_model=AuthTokenResponse, status_code=201)
async def register(request: UserRegisterRequest, session: DbSession):
    """Register a new user."""
    auth_service = AuthService(session)
    user = await auth_service.register_user(request)
    token = auth_service.create_access_token(user.id)
    return AuthTokenResponse(token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=AuthTokenResponse)
async def login(request: UserLoginRequest, session: DbSession):
    """Login and get a JWT token."""
    auth_service = AuthService(session)
    user = await auth_service.get_user_by_email(request.email)
    
    if not user or not auth_service.verify_password(request.password, user.password_hash):
        raise UnauthorizedError("Incorrect email or password")
        
    token = auth_service.create_access_token(user.id)
    return AuthTokenResponse(token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: CurrentUser):
    """Get the current authenticated user's profile."""
    return UserResponse.model_validate(current_user)


@router.post("/logout")
async def logout(current_user: CurrentUser):
    """Logout endpoint. (Client just deletes the token, but we can log it here)"""
    return {"success": True}
