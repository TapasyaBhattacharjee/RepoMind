"""Search schemas."""

from pydantic import BaseModel
from typing import List
from uuid import UUID


class SearchResultItem(BaseModel):
    file_path: str
    start_line: int
    end_line: int
    content: str
    language: str | None = None
    similarity_score: float | None = None


class SearchResponse(BaseModel):
    results: List[SearchResultItem]
    query_id: UUID | None = None
    time_ms: int
