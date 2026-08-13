"""Repository service for CRUD operations."""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete
from sqlalchemy.orm import selectinload
from uuid import UUID

from repomind.models.repository import Repository, RepositoryStatistics
from repomind.models.analysis_job import AnalysisJob
from repomind.schemas.repository import RepositoryCreateRequest, RepositorySettingsUpdate
from repomind.middleware.error_handler import NotFoundError, ValidationError


class RepositoryService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_repositories(self, user_id: UUID) -> list[Repository]:
        """Get all repositories for a user with stats."""
        stmt = (
            select(Repository)
            .where(Repository.user_id == user_id)
            .options(selectinload(Repository.statistics))
            .order_by(Repository.created_at.desc())
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_repository(self, user_id: UUID, repository_id: UUID) -> Repository:
        """Get a single repository with stats."""
        stmt = (
            select(Repository)
            .where(Repository.id == repository_id, Repository.user_id == user_id)
            .options(selectinload(Repository.statistics))
        )
        result = await self.session.execute(stmt)
        repo = result.scalars().first()
        if not repo:
            raise NotFoundError("Repository not found")
        return repo
        
    async def get_repository_without_user(self, repository_id: UUID) -> Repository:
        """Internal method for background workers that don't have user context."""
        stmt = (
            select(Repository)
            .where(Repository.id == repository_id)
        )
        result = await self.session.execute(stmt)
        repo = result.scalars().first()
        if not repo:
            raise NotFoundError("Repository not found")
        return repo

    async def create_repository(self, user_id: UUID, data: RepositoryCreateRequest) -> tuple[Repository, AnalysisJob]:
        """Create a new repository and queue an initial analysis job."""
        # Simple URL validation
        if not data.url.startswith("https://github.com/"):
            raise ValidationError("Only https://github.com/ URLs are supported currently")

        # Check if already exists for this user
        stmt = select(Repository).where(Repository.user_id == user_id, Repository.url == data.url)
        result = await self.session.execute(stmt)
        if result.scalars().first():
            raise ValidationError("Repository already connected")

        # Extract name from URL
        parts = data.url.rstrip('/').split('/')
        name = f"{parts[-2]}/{parts[-1]}" if len(parts) >= 2 else "Unknown"

        # Encrypt token (mocking encryption for MVP, should use symmetric crypto in prod)
        token_bytes = data.github_token.encode('utf-8') if data.github_token else None

        # Create repo
        repo = Repository(
            user_id=user_id,
            name=name,
            url=data.url,
            default_branch=data.branch or "main",
            github_token_encrypted=token_bytes,
        )
        self.session.add(repo)
        
        # Create empty statistics
        stats = RepositoryStatistics(repository=repo)
        self.session.add(stats)
        
        # Create initial FULL job
        job = AnalysisJob(
            repository=repo,
            job_type="FULL",
            status="QUEUED"
        )
        self.session.add(job)
        
        await self.session.commit()
        await self.session.refresh(repo)
        await self.session.refresh(job)
        
        return repo, job

    async def update_settings(self, user_id: UUID, repository_id: UUID, data: RepositorySettingsUpdate) -> Repository:
        """Update repository settings."""
        repo = await self.get_repository(user_id, repository_id)
        
        if data.name is not None:
            repo.name = data.name
        if data.branch is not None:
            repo.default_branch = data.branch
        if data.github_token is not None:
            repo.github_token_encrypted = data.github_token.encode('utf-8')
            
        await self.session.commit()
        await self.session.refresh(repo)
        return repo

    async def delete_repository(self, user_id: UUID, repository_id: UUID):
        """Delete a repository."""
        repo = await self.get_repository(user_id, repository_id)
        await self.session.delete(repo)
        await self.session.commit()
        
    async def get_job(self, user_id: UUID, repository_id: UUID, job_id: UUID) -> AnalysisJob:
        """Get an analysis job status."""
        # First ensure user owns repo
        await self.get_repository(user_id, repository_id)
        
        stmt = select(AnalysisJob).where(AnalysisJob.id == job_id, AnalysisJob.repository_id == repository_id)
        result = await self.session.execute(stmt)
        job = result.scalars().first()
        if not job:
            raise NotFoundError("Job not found")
        return job
