"""Files API endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Annotated
from uuid import UUID

from repomind.database import get_db
from repomind.schemas.files import FileItemResponse, FileContentResponse
from repomind.schemas.common import PaginatedResponse
from repomind.services.file_scanner import FileScannerService
from repomind.services.repository_service import RepositoryService
from repomind.middleware.auth import CurrentUser

router = APIRouter(prefix="/repositories/{repository_id}/files", tags=["Files"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("", response_model=PaginatedResponse[FileItemResponse])
async def list_files(
    repository_id: UUID,
    current_user: CurrentUser,
    session: DbSession,
    search: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100)
):
    """List files in a repository."""
    # Ensure user has access
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)
    
    file_service = FileScannerService(session)
    files, total = await file_service.list_files(repository_id, search, page, limit)
    
    items = [FileItemResponse.model_validate(f) for f in files]
    
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        limit=limit
    )


@router.get("/content", response_model=FileContentResponse)
async def get_file_content(
    repository_id: UUID,
    current_user: CurrentUser,
    session: DbSession,
    path: str = Query(...)
):
    """Get the content of a specific file."""
    # Ensure user has access and get clone path
    repo_service = RepositoryService(session)
    repo = await repo_service.get_repository(current_user.id, repository_id)
    
    file_service = FileScannerService(session)
    content_data = await file_service.get_file_content(repository_id, path, repo.clone_path)
    
    return FileContentResponse(**content_data)
