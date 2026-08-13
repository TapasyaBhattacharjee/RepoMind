"""History API endpoints for activity logs and query history."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Annotated
from uuid import UUID

from repomind.database import get_db
from repomind.schemas.history import ActivityLogResponse, QueryHistoryResponse
from repomind.schemas.common import PaginatedResponse
from repomind.models.activity_log import ActivityLog
from repomind.models.query_history import QueryHistory
from repomind.services.repository_service import RepositoryService
from repomind.middleware.auth import CurrentUser

router = APIRouter(prefix="/repositories/{repository_id}/history", tags=["History"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("/activity", response_model=PaginatedResponse[ActivityLogResponse])
async def list_activity_logs(
    repository_id: UUID,
    current_user: CurrentUser,
    session: DbSession,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100)
):
    """List system activity logs for a repository."""
    # Ensure access
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)
    
    stmt = select(ActivityLog).where(ActivityLog.repository_id == repository_id)
    
    # Get total
    result_all = await session.execute(stmt)
    total = len(result_all.scalars().all())
    
    # Paginate
    stmt = stmt.order_by(ActivityLog.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await session.execute(stmt)
    
    items = [ActivityLogResponse.model_validate(i) for i in result.scalars().all()]
    
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        limit=limit
    )


@router.get("/queries", response_model=PaginatedResponse[QueryHistoryResponse])
async def list_query_history(
    repository_id: UUID,
    current_user: CurrentUser,
    session: DbSession,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100)
):
    """List AI query history for a repository."""
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)
    
    stmt = select(QueryHistory).where(QueryHistory.repository_id == repository_id)
    
    # Get total
    result_all = await session.execute(stmt)
    total = len(result_all.scalars().all())
    
    # Paginate
    stmt = stmt.order_by(QueryHistory.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await session.execute(stmt)
    
    items = [QueryHistoryResponse.model_validate(i) for i in result.scalars().all()]
    
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        limit=limit
    )
