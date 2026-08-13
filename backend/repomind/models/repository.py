"""Repository and RepositoryStatistics models."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, Integer, Float, ForeignKey, LargeBinary, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from repomind.database import Base


class Repository(Base):
    __tablename__ = "repositories"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str] = mapped_column(String(512), nullable=False)
    default_branch: Mapped[str] = mapped_column(String(100), default="main")
    clone_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    last_commit_sha: Mapped[str | None] = mapped_column(String(40), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="PENDING")
    # Status: PENDING, CLONING, ANALYZING, READY, FAILED
    github_token_encrypted: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        UniqueConstraint("user_id", "url", name="uq_user_repo_url"),
    )

    # Relationships
    user = relationship("User", back_populates="repositories")
    statistics = relationship(
        "RepositoryStatistics", back_populates="repository", uselist=False,
        cascade="all, delete-orphan",
    )
    analysis_jobs = relationship("AnalysisJob", back_populates="repository", cascade="all, delete-orphan")
    files = relationship("File", back_populates="repository", cascade="all, delete-orphan")
    symbols = relationship("Symbol", back_populates="repository", cascade="all, delete-orphan")
    relationships_list = relationship("Relationship", back_populates="repository", cascade="all, delete-orphan")
    code_chunks = relationship("CodeChunk", back_populates="repository", cascade="all, delete-orphan")
    external_dependencies = relationship("ExternalDependency", back_populates="repository", cascade="all, delete-orphan")
    git_commits = relationship("GitCommit", back_populates="repository", cascade="all, delete-orphan")
    query_history = relationship("QueryHistory", back_populates="repository", cascade="all, delete-orphan")
    activity_logs = relationship("ActivityLog", back_populates="repository", cascade="all, delete-orphan")


class RepositoryStatistics(Base):
    __tablename__ = "repository_statistics"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    repository_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("repositories.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    files_count: Mapped[int] = mapped_column(Integer, default=0)
    classes_count: Mapped[int] = mapped_column(Integer, default=0)
    functions_count: Mapped[int] = mapped_column(Integer, default=0)
    interfaces_count: Mapped[int] = mapped_column(Integer, default=0)
    variables_count: Mapped[int] = mapped_column(Integer, default=0)
    tests_count: Mapped[int] = mapped_column(Integer, default=0)
    modules_count: Mapped[int] = mapped_column(Integer, default=0)
    languages: Mapped[dict | list] = mapped_column(JSONB, default=list)
    coverage: Mapped[float | None] = mapped_column(Float, nullable=True)
    avg_complexity: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_dependency_depth: Mapped[int] = mapped_column(Integer, default=0)
    total_lines: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    repository = relationship("Repository", back_populates="statistics")
