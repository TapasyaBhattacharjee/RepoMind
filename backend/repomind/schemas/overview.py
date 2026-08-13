"""Overview schemas for the repository overview endpoint."""

from pydantic import BaseModel
from repomind.schemas.repository import RepositoryStatisticsResponse


class OverviewModuleInfo(BaseModel):
    """A top-level module/directory with file count."""
    name: str
    files_count: int


class OverviewResponse(BaseModel):
    """Combined overview response for the Overview tab."""
    statistics: RepositoryStatisticsResponse
    modules: list[OverviewModuleInfo]
    status: str
