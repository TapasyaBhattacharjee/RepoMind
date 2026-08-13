"""Architecture API endpoint — computes architecture nodes from repo structure."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, distinct
from typing import Annotated
from uuid import UUID

from repomind.database import get_db
from repomind.services.repository_service import RepositoryService
from repomind.models.file import File
from repomind.models.symbol import Symbol
from repomind.models.external_dependency import ExternalDependency
from repomind.middleware.auth import CurrentUser

from pydantic import BaseModel

router = APIRouter(prefix="/repositories/{repository_id}/architecture", tags=["Architecture"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


class ArchitectureNode(BaseModel):
    """A module/component node in the architecture graph."""
    name: str
    layer: str
    tech: str
    file: str
    files_count: int
    symbols_count: int
    endpoints: int


class ArchitectureEdge(BaseModel):
    """An edge between two architecture nodes."""
    source: str
    target: str
    relation: str


class ArchitectureResponse(BaseModel):
    """Full architecture graph response."""
    nodes: list[ArchitectureNode]
    edges: list[ArchitectureEdge]
    layers: list[str]


def _classify_layer(dir_name: str, languages: list[str], has_tests: bool) -> str:
    """Heuristic to classify a directory into an architecture layer."""
    name_lower = dir_name.lower()

    # Frontend signals
    if any(kw in name_lower for kw in ['frontend', 'client', 'web', 'ui', 'app', 'pages', 'components', 'views']):
        return 'Frontend'
    # API / Gateway
    if any(kw in name_lower for kw in ['api', 'gateway', 'routes', 'controllers', 'endpoints', 'rest', 'graphql']):
        return 'API'
    # Services / Business logic
    if any(kw in name_lower for kw in ['services', 'service', 'core', 'domain', 'business', 'logic', 'handlers']):
        return 'Services'
    # Data layer
    if any(kw in name_lower for kw in ['models', 'model', 'db', 'database', 'migrations', 'schema', 'entities', 'repositories']):
        return 'Data'
    # Tests
    if any(kw in name_lower for kw in ['test', 'tests', 'spec', 'specs', '__tests__', 'e2e', 'integration']):
        return 'Tests'
    # Config / Infrastructure
    if any(kw in name_lower for kw in ['config', 'infra', 'deploy', 'docker', 'ci', 'scripts', 'tools', 'utils', 'helpers', 'common', 'shared', 'lib']):
        return 'Infrastructure'
    # Static assets
    if any(kw in name_lower for kw in ['static', 'assets', 'public', 'media', 'images', 'styles', 'css']):
        return 'Assets'

    return 'Modules'


def _detect_tech(languages: list[str]) -> str:
    """Build a tech label from the primary languages in a module."""
    if not languages:
        return 'Unknown'
    # Take the top 2 languages
    top = languages[:2]
    return ' / '.join(top)


@router.get("", response_model=ArchitectureResponse)
async def get_architecture(
    repository_id: UUID,
    current_user: CurrentUser,
    session: DbSession,
):
    """Compute the architecture graph for a repository from its file and symbol structure."""
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)

    # 1. Get all files grouped by top-level directory
    file_result = await session.execute(
        select(File.path, File.language).where(File.repository_id == repository_id)
    )
    all_files = file_result.all()

    # Group files by top-level directory
    dir_data: dict[str, dict] = {}
    root_files: list = []

    for path, language in all_files:
        parts = path.split('/')
        if len(parts) > 1:
            dir_name = parts[0]
            if dir_name not in dir_data:
                dir_data[dir_name] = {'files': 0, 'languages': {}, 'has_tests': False, 'sample_file': path}
            dir_data[dir_name]['files'] += 1
            if language and language != 'text':
                dir_data[dir_name]['languages'][language] = dir_data[dir_name]['languages'].get(language, 0) + 1
            if 'test' in path.lower() or 'spec' in path.lower():
                dir_data[dir_name]['has_tests'] = True
        else:
            root_files.append((path, language))

    # 2. Get symbol counts per top-level directory
    symbol_result = await session.execute(
        select(File.path, func.count(Symbol.id))
        .join(Symbol, Symbol.file_id == File.id)
        .where(File.repository_id == repository_id)
        .group_by(File.path)
    )
    symbol_counts_by_path = {}
    for path, count in symbol_result.all():
        parts = path.split('/')
        dir_name = parts[0] if len(parts) > 1 else '__root__'
        symbol_counts_by_path[dir_name] = symbol_counts_by_path.get(dir_name, 0) + count

    # 3. Build architecture nodes
    nodes: list[ArchitectureNode] = []
    layers_set: set[str] = set()

    for dir_name, data in sorted(dir_data.items(), key=lambda x: x[1]['files'], reverse=True):
        # Sort languages by count
        sorted_langs = sorted(data['languages'].items(), key=lambda x: x[1], reverse=True)
        lang_names = [l[0] for l in sorted_langs]
        layer = _classify_layer(dir_name, lang_names, data['has_tests'])
        layers_set.add(layer)
        tech = _detect_tech(lang_names)
        symbols_count = symbol_counts_by_path.get(dir_name, 0)

        # Heuristic endpoint count: API/route files
        endpoints = symbols_count if layer == 'API' else 0

        nodes.append(ArchitectureNode(
            name=dir_name,
            layer=layer,
            tech=tech,
            file=data['sample_file'],
            files_count=data['files'],
            symbols_count=symbols_count,
            endpoints=endpoints,
        ))

    # Add root files as a node if they exist
    if root_files and not nodes:
        root_langs: dict[str, int] = {}
        for _, lang in root_files:
            if lang and lang != 'text':
                root_langs[lang] = root_langs.get(lang, 0) + 1
        sorted_root = sorted(root_langs.items(), key=lambda x: x[1], reverse=True)
        lang_names = [l[0] for l in sorted_root]
        nodes.append(ArchitectureNode(
            name='Root',
            layer='Modules',
            tech=_detect_tech(lang_names),
            file=root_files[0][0] if root_files else '',
            files_count=len(root_files),
            symbols_count=symbol_counts_by_path.get('__root__', 0),
            endpoints=0,
        ))
        layers_set.add('Modules')

    # 4. Build edges — connect modules that share language/imports
    edges: list[ArchitectureEdge] = []
    node_names = [n.name for n in nodes]

    # Simple heuristic: connect API → Services → Data, Frontend → API, Tests → Services
    layer_connections = {
        'Frontend': ['API', 'Services'],
        'API': ['Services', 'Data'],
        'Services': ['Data'],
        'Tests': ['Services', 'API', 'Modules'],
        'Infrastructure': ['Services', 'Data'],
    }

    for node in nodes:
        targets = layer_connections.get(node.layer, [])
        for target_node in nodes:
            if target_node.name != node.name and target_node.layer in targets:
                edges.append(ArchitectureEdge(
                    source=node.name,
                    target=target_node.name,
                    relation='depends_on',
                ))

    # Sort layers in logical order
    layer_order = ['Frontend', 'API', 'Services', 'Modules', 'Data', 'Tests', 'Infrastructure', 'Assets']
    sorted_layers = [l for l in layer_order if l in layers_set]
    # Add any layers not in the predefined order
    sorted_layers.extend(l for l in layers_set if l not in sorted_layers)

    return ArchitectureResponse(
        nodes=nodes,
        edges=edges,
        layers=sorted_layers,
    )
