"""Symbols API endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import joinedload
from typing import Annotated
from uuid import UUID

from repomind.database import get_db
from repomind.schemas.symbols import SymbolItemResponse, SymbolDetailResponse
from repomind.schemas.common import PaginatedResponse
from repomind.models.symbol import Symbol
from repomind.services.repository_service import RepositoryService
from repomind.middleware.auth import CurrentUser
from repomind.middleware.error_handler import NotFoundError

router = APIRouter(prefix="/repositories/{repository_id}/symbols", tags=["Symbols"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("", response_model=PaginatedResponse[SymbolItemResponse])
async def list_symbols(
    repository_id: UUID,
    current_user: CurrentUser,
    session: DbSession,
    search: str | None = None,
    kind: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100)
):
    """List symbols in a repository."""
    # Ensure access
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)
    
    stmt = select(Symbol).where(Symbol.repository_id == repository_id).options(joinedload(Symbol.file))
    
    if search:
        stmt = stmt.where(Symbol.name.ilike(f"%{search}%"))
    if kind and kind.lower() != "all":
        stmt = stmt.where(Symbol.kind == kind.lower())
        
    # Get total count
    result_all = await session.execute(stmt)
    total = len(result_all.scalars().all())
    
    # Paginate
    stmt = stmt.order_by(Symbol.name).offset((page - 1) * limit).limit(limit)
    result = await session.execute(stmt)
    
    items = []
    for s in result.scalars().all():
        items.append(SymbolItemResponse(
            id=s.id,
            name=s.name,
            kind=s.kind,
            file=s.file.path,
            line=s.start_line,
            visibility=s.visibility,
            callersCount=0  # Mocked for now, will come from graph later
        ))
        
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        limit=limit
    )


@router.get("/{symbol_id}", response_model=SymbolDetailResponse)
async def get_symbol_detail(
    repository_id: UUID,
    symbol_id: UUID,
    current_user: CurrentUser,
    session: DbSession
):
    """Get detailed information about a symbol."""
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)
    
    stmt = select(Symbol).where(
        Symbol.id == symbol_id, 
        Symbol.repository_id == repository_id
    ).options(joinedload(Symbol.file))
    
    result = await session.execute(stmt)
    symbol = result.scalars().first()
    
    if not symbol:
        raise NotFoundError("Symbol not found")
        
    return SymbolDetailResponse(
        id=symbol.id,
        name=symbol.name,
        kind=symbol.kind,
        file=symbol.file.path,
        start_line=symbol.start_line,
        end_line=symbol.end_line,
        visibility=symbol.visibility,
        signature=symbol.signature,
        language=symbol.language,
        callers=[],
        callees=[]
    )
