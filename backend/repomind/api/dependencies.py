"""Dependencies API endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Annotated
from uuid import UUID

from repomind.database import get_db
from repomind.schemas.dependencies import DependenciesResponse, DependencySummary, DependencyItem
from repomind.models.external_dependency import ExternalDependency
from repomind.services.repository_service import RepositoryService
from repomind.middleware.auth import CurrentUser

router = APIRouter(prefix="/repositories/{repository_id}/dependencies", tags=["Dependencies"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("", response_model=DependenciesResponse)
async def get_dependencies(
    repository_id: UUID,
    current_user: CurrentUser,
    session: DbSession
):
    """Get all dependencies for a repository."""
    # Ensure access
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)
    
    stmt = select(ExternalDependency).where(ExternalDependency.repository_id == repository_id)
    result = await session.execute(stmt)
    deps = result.scalars().all()
    
    items = []
    direct_count = 0
    transitive_count = 0
    
    for d in deps:
        if d.dependency_type == "direct":
            direct_count += 1
        else:
            transitive_count += 1
            
        items.append(DependencyItem(
            name=d.package_name,
            version=d.specified_version,
            dependency_type=d.dependency_type,
            status="up-to-date",  # Mocked for MVP
            manifest_file=d.manifest_file
        ))
        
    return DependenciesResponse(
        summary=DependencySummary(
            direct_count=direct_count,
            transitive_count=transitive_count,
            vulnerability_count=0  # Mocked
        ),
        packages=items
    )
