"""External dependency model for packages from manifests."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from repomind.database import Base


class ExternalDependency(Base):
    __tablename__ = "external_dependencies"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    repository_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    package_name: Mapped[str] = mapped_column(String(255), nullable=False)
    specified_version: Mapped[str | None] = mapped_column(String(100), nullable=True)
    dependency_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    # dependency_type: direct, dev, peer, optional
    manifest_file: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        UniqueConstraint(
            "repository_id", "package_name", "manifest_file",
            name="uq_repo_dep_manifest",
        ),
    )

    # Relationships
    repository = relationship("Repository", back_populates="external_dependencies")
