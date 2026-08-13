"""Dependency schemas."""

from pydantic import BaseModel
from typing import List


class DependencySummary(BaseModel):
    direct_count: int
    transitive_count: int
    vulnerability_count: int


class DependencyItem(BaseModel):
    name: str
    version: str | None
    dependency_type: str | None
    status: str
    manifest_file: str | None


class DependenciesResponse(BaseModel):
    summary: DependencySummary
    packages: List[DependencyItem]
