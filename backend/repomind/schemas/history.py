"""History and Auditing schemas."""

from pydantic import BaseModel
from uuid import UUID
from datetime import datetime


class ActivityLogResponse(BaseModel):
    id: UUID
    action: str
    status: str
    details: str | None = None
    created_at: datetime
    
    model_config = {"from_attributes": True}


class QueryHistoryResponse(BaseModel):
    id: UUID
    query_type: str
    query_text: str
    response_summary: str | None = None
    time_ms: int | None = None
    status: str
    created_at: datetime
    
    model_config = {"from_attributes": True}
