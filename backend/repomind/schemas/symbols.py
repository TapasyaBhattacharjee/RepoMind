"""Symbol schemas."""

from pydantic import BaseModel
from uuid import UUID


class CallerInfo(BaseModel):
    name: str
    path: str


class SymbolItemResponse(BaseModel):
    """Symbol item for list view (maps exactly to frontend CodeSymbol)."""
    id: UUID
    name: str
    kind: str
    file: str  # Note: in DB this is accessed via symbol.file.path
    line: int  # Maps to start_line
    visibility: str
    callersCount: int

    model_config = {"from_attributes": True}


class SymbolDetailResponse(BaseModel):
    """Detailed symbol response for inspector panel."""
    id: UUID
    name: str
    kind: str
    file: str
    start_line: int
    end_line: int
    visibility: str
    signature: str | None = None
    language: str | None = None
    callers: list[CallerInfo] = []
    callees: list[CallerInfo] = []
    source_code: str | None = None
