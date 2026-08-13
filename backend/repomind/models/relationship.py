"""Relationship model for call graph edges between symbols."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, Integer, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from repomind.database import Base


class Relationship(Base):
    __tablename__ = "relationships"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    repository_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_symbol_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("symbols.id", ondelete="CASCADE"), nullable=False, index=True
    )
    target_symbol_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("symbols.id", ondelete="CASCADE"), nullable=False, index=True
    )
    relation_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # Types: CALLS, IMPORTS, EXTENDS, IMPLEMENTS, REFERENCES, USES, DEPENDS_ON
    source_line: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        UniqueConstraint(
            "repository_id", "source_symbol_id", "target_symbol_id", "relation_type",
            name="uq_relationship",
        ),
    )

    # Relationships
    repository = relationship("Repository", back_populates="relationships_list")
    source_symbol = relationship(
        "Symbol", foreign_keys=[source_symbol_id], back_populates="outgoing_relationships"
    )
    target_symbol = relationship(
        "Symbol", foreign_keys=[target_symbol_id], back_populates="incoming_relationships"
    )
