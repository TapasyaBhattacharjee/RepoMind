"""Application configuration loaded from environment variables."""

from pydantic_settings import BaseSettings
from pydantic import Field
from functools import lru_cache


class Settings(BaseSettings):
    """Central configuration for the RepoMind backend.

    All values are read from environment variables or a .env file.
    Sensitive values (JWT_SECRET, DATABASE_URL, etc.) must be set in the environment.
    """

    # ── Application ──────────────────────────────────────────
    APP_NAME: str = "RepoMind"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = False

    # ── Database ─────────────────────────────────────────────
    DATABASE_URL: str = Field(
        default="postgresql+asyncpg://repomind:devpassword@localhost:5432/repomind",
        description="Async PostgreSQL connection string",
    )

    # ── Redis ────────────────────────────────────────────────
    REDIS_URL: str = Field(
        default="redis://localhost:6379/0",
        description="Redis connection URL for caching and Celery broker",
    )

    # ── Authentication ───────────────────────────────────────
    JWT_SECRET: str = Field(
        default="CHANGE-ME-IN-PRODUCTION-use-a-real-secret",
        description="Secret key for signing JWT tokens",
    )
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRY_HOURS: int = 24

    # ── LLM & Embeddings ────────────────────────────────────────
    OPENROUTER_API_KEY: str = Field(
        default="",
        description="OpenRouter API key for LLM queries",
    )
    EMBEDDING_MODEL: str = "all-mpnet-base-v2"
    EMBEDDING_DIMENSION: int = 768
    LLM_MODEL: str = "nvidia/nemotron-3-ultra-550b-a55b:free"

    # ── Repository Cloning ───────────────────────────────────
    CLONE_BASE_PATH: str = Field(
        default="/tmp/repomind/repos",
        description="Base directory for cloned repositories",
    )
    MAX_REPO_SIZE_MB: int = 500
    MAX_FILE_SIZE_MB: int = 1
    MAX_FILES_PER_REPO: int = 50000

    # ── Celery ───────────────────────────────────────────────
    CELERY_BROKER_URL: str = Field(default="redis://localhost:6379/0")
    CELERY_RESULT_BACKEND: str = Field(default="redis://localhost:6379/1")

    # ── Security ─────────────────────────────────────────────
    ENCRYPTION_KEY: str = Field(
        default="CHANGE-ME-32-byte-key-for-aes256",
        description="AES-256 key for encrypting GitHub tokens at rest",
    )

    # ── Rate Limiting ────────────────────────────────────────
    RATE_LIMIT_QUERIES_PER_MINUTE: int = 20
    RATE_LIMIT_ANALYSIS_PER_HOUR: int = 10

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        "case_sensitive": True,
    }


@lru_cache()
def get_settings() -> Settings:
    """Return cached application settings (singleton)."""
    return Settings()
