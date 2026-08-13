"""Repository API endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Annotated
from uuid import UUID

from repomind.database import get_db
from repomind.schemas.repository import (
    RepositoryCreateRequest, RepositoryCreateResponse,
    RepositoryResponse, RepositorySettingsUpdate,
    AnalysisJobResponse
)
from repomind.services.repository_service import RepositoryService
from repomind.middleware.auth import CurrentUser
from repomind.worker.tasks import start_analysis_pipeline

router = APIRouter(prefix="/repositories", tags=["Repositories"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("", response_model=list[RepositoryResponse])
async def list_repositories(current_user: CurrentUser, session: DbSession):
    """List all repositories for the current user."""
    repo_service = RepositoryService(session)
    repos = await repo_service.get_repositories(current_user.id)
    return [RepositoryResponse.model_validate(r) for r in repos]


@router.post("", response_model=RepositoryCreateResponse, status_code=202)
async def create_repository(
    request: RepositoryCreateRequest, current_user: CurrentUser, session: DbSession
):
    """Connect a new repository and start analysis."""
    repo_service = RepositoryService(session)
    repo, job = await repo_service.create_repository(current_user.id, request)
    
    # Queue Celery task
    start_analysis_pipeline.delay(
        str(repo.id),
        str(job.id),
        request.url,
        request.branch or "main",
        request.github_token
    )
    
    return RepositoryCreateResponse(
        id=repo.id,
        name=repo.name,
        url=repo.url,
        status=repo.status,
        job_id=job.id
    )


@router.get("/{repository_id}", response_model=RepositoryResponse)
async def get_repository(repository_id: UUID, current_user: CurrentUser, session: DbSession):
    """Get details for a specific repository."""
    repo_service = RepositoryService(session)
    repo = await repo_service.get_repository(current_user.id, repository_id)
    return RepositoryResponse.model_validate(repo)


@router.patch("/{repository_id}", response_model=RepositoryResponse)
async def update_repository_settings(
    repository_id: UUID, request: RepositorySettingsUpdate, current_user: CurrentUser, session: DbSession
):
    """Update repository settings."""
    repo_service = RepositoryService(session)
    repo = await repo_service.update_settings(current_user.id, repository_id, request)
    return RepositoryResponse.model_validate(repo)


@router.delete("/{repository_id}", status_code=204)
async def delete_repository(repository_id: UUID, current_user: CurrentUser, session: DbSession):
    """Delete a repository and all its data."""
    repo_service = RepositoryService(session)
    await repo_service.delete_repository(current_user.id, repository_id)
    return None


@router.get("/{repository_id}/jobs/{job_id}", response_model=AnalysisJobResponse)
async def get_job_status(
    repository_id: UUID, job_id: UUID, current_user: CurrentUser, session: DbSession
):
    """Poll the status of an analysis job."""
    repo_service = RepositoryService(session)
    job = await repo_service.get_job(current_user.id, repository_id, job_id)
    return AnalysisJobResponse.model_validate(job)
