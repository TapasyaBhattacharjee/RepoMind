"""Auth middleware and FastAPI dependencies."""

import jwt
from typing import Annotated
from uuid import UUID
from fastapi import Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from repomind.config import get_settings
from repomind.database import get_db
from repomind.models.user import User
from repomind.services.auth_service import AuthService
from repomind.middleware.error_handler import UnauthorizedError

security = HTTPBearer()


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(security)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    """Validate JWT token and return the current user."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            credentials.credentials, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM]
        )
        user_id_str: str = payload.get("sub")
        if user_id_str is None:
            raise UnauthorizedError("Invalid token payload")
        user_id = UUID(user_id_str)
    except jwt.ExpiredSignatureError:
        raise UnauthorizedError("Token has expired")
    except (jwt.PyJWTError, ValueError):
        raise UnauthorizedError("Could not validate credentials")

    auth_service = AuthService(session)
    user = await auth_service.get_user_by_id(user_id)
    
    if user is None:
        raise UnauthorizedError("User not found")
        
    return user


# Type alias for injection
CurrentUser = Annotated[User, Depends(get_current_user)]
