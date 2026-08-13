"""File schemas."""

from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime


class FileItemResponse(BaseModel):
    """File item for list view (maps to frontend FileItem partially)."""
    id: UUID
    path: str
    size_bytes: int | None = None
    line_count: int | None = None
    language: str | None = None

    model_config = {"from_attributes": True}
    
    @property
    def size_formatted(self) -> str:
        """Format size for frontend display."""
        if self.size_bytes is None:
            return "0 B"
        size = self.size_bytes
        for unit in ['B', 'KB', 'MB', 'GB']:
            if size < 1024.0:
                return f"{size:.1f} {unit}"
            size /= 1024.0
        return f"{size:.1f} TB"

    @property
    def frontend_dict(self) -> dict:
        """Map to exact frontend FileItem expectations (minus content)."""
        return {
            "path": self.path,
            "size": self.size_formatted,
            "lines": self.line_count or 0,
            "language": self.language or "text",
        }


class FileContentResponse(BaseModel):
    """File content response."""
    path: str
    content: str
    language: str | None = None
    lines: int
    size: int
