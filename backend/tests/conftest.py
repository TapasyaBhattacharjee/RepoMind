import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from fastapi.testclient import TestClient
from typing import AsyncGenerator

from repomind.main import app
from repomind.database import Base, get_db
from repomind.config import get_settings

# Use a test database URL - in reality you might want a separate DB for tests
settings = get_settings()
TEST_DATABASE_URL = settings.DATABASE_URL + "_test"

engine = create_async_engine(TEST_DATABASE_URL, echo=False)
TestingSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


@pytest_asyncio.fixture(scope="session")
async def create_test_db():
    """Create test database tables."""
    async with engine.begin() as conn:
        # Note: in a real setup, you should use alembic for this to get the pgvector extension right.
        # But for simple tests, create_all is often okay if vector extension is already created.
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture
async def db_session(create_test_db) -> AsyncGenerator[AsyncSession, None]:
    """Yield a database session for a test."""
    async with TestingSessionLocal() as session:
        yield session


@pytest.fixture
def client(db_session: AsyncSession) -> TestClient:
    """Return a FastAPI TestClient with the DB dependency overridden."""
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
