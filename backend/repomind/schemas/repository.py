"""Repository Pydantic schemas."""

from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime


class RepositoryCreateRequest(BaseModel):
    """Request to connect a new repository."""
    url: str = Field(
        ...,
        min_length=10,
        examples=["https://github.com/owner/repository"],
        description="GitHub repository URL",
    )
    branch: str | None = Field(default="main", max_length=100)
    github_token: str | None = Field(
        default=None,
        description="Optional GitHub access token for private repositories",
    )


class RepositorySettingsUpdate(BaseModel):
    """Request to update repository settings."""
    name: str | None = Field(default=None, max_length=255)
    branch: str | None = Field(default=None, max_length=100)
    github_token: str | None = Field(default=None)


class RepositoryStatisticsResponse(BaseModel):
    """Computed repository statistics — maps to frontend Workspace type."""
    files_count: int = 0
    classes_count: int = 0
    functions_count: int = 0
    interfaces_count: int = 0
    variables_count: int = 0
    tests_count: int = 0
    modules_count: int = 0
    languages: list[str] = []
    coverage: float | None = None
    avg_complexity: float | None = None
    max_dependency_depth: int = 0
    total_lines: int = 0

    model_config = {"from_attributes": True}


class RepositoryResponse(BaseModel):
    """Repository response — maps to frontend Workspace type."""
    id: UUID
    name: str
    url: str
    default_branch: str
    status: str
    created_at: datetime
    updated_at: datetime
    statistics: RepositoryStatisticsResponse | None = None

    model_config = {"from_attributes": True}

    @property
    def workspace_dict(self) -> dict:
        """Convert to frontend Workspace shape."""
        stats = self.statistics or RepositoryStatisticsResponse()
        return {
            "id": str(self.id),
            "name": self.name,
            "branch": self.default_branch,
            "filesCount": stats.files_count,
            "classesCount": stats.classes_count,
            "functionsCount": stats.functions_count,
            "languages": stats.languages,
            "testsCount": stats.tests_count,
            "modulesCount": stats.modules_count,
            "coverage": stats.coverage or 0,
            "complexity": f"Avg {stats.avg_complexity or 0:.1f}",
            "maxDependencyDepth": stats.max_dependency_depth,
        }


class RepositoryCreateResponse(BaseModel):
    """Response after creating a repository."""
    id: UUID
    name: str
    url: str
    status: str
    job_id: UUID


class AnalysisJobResponse(BaseModel):
    """Analysis job status response for frontend polling."""
    id: UUID
    status: str
    progress: int
    files_processed: int
    total_files: int
    error_message: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None

    model_config = {"from_attributes": True}
