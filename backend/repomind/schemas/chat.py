"""Chat and AI schemas."""

from pydantic import BaseModel
from typing import List
from uuid import UUID


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    query: str
    history: List[ChatMessage] = []


class Citation(BaseModel):
    file_path: str
    start_line: int | None = None
    end_line: int | None = None


class ChatResponse(BaseModel):
    answer: str
    citations: List[Citation]
    query_id: UUID | None = None
    time_ms: int
