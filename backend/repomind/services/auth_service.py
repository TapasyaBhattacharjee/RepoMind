"""Authentication service for hashing passwords and generating JWTs."""

import jwt
import bcrypt
from datetime import datetime, timedelta, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID

from repomind.config import get_settings
from repomind.models.user import User
from repomind.schemas.auth import UserRegisterRequest
from repomind.middleware.error_handler import ValidationError


class AuthService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.settings = get_settings()

    def get_password_hash(self, password: str) -> str:
        salt = bcrypt.gensalt()
        hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
        return hashed.decode('utf-8')

    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        return bcrypt.checkpw(
            plain_password.encode('utf-8'), 
            hashed_password.encode('utf-8')
        )

    def create_access_token(self, subject: str | UUID) -> str:
        expire = datetime.now(timezone.utc) + timedelta(hours=self.settings.JWT_EXPIRY_HOURS)
        to_encode = {"exp": expire, "sub": str(subject)}
        encoded_jwt = jwt.encode(
            to_encode, self.settings.JWT_SECRET, algorithm=self.settings.JWT_ALGORITHM
        )
        return encoded_jwt

    async def get_user_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email)
        result = await self.session.execute(stmt)
        return result.scalars().first()

    async def get_user_by_username(self, username: str) -> User | None:
        stmt = select(User).where(User.username == username)
        result = await self.session.execute(stmt)
        return result.scalars().first()

    async def get_user_by_id(self, user_id: UUID) -> User | None:
        stmt = select(User).where(User.id == user_id)
        result = await self.session.execute(stmt)
        return result.scalars().first()

    async def register_user(self, data: UserRegisterRequest) -> User:
        if await self.get_user_by_email(data.email):
            raise ValidationError("Email already registered")
        if await self.get_user_by_username(data.username):
            raise ValidationError("Username already taken")

        user = User(
            email=data.email,
            username=data.username,
            password_hash=self.get_password_hash(data.password),
        )
        self.session.add(user)
        await self.session.commit()
        await self.session.refresh(user)
        return user
