"""Search API endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import Annotated
from uuid import UUID
import time

from repomind.database import get_db
from repomind.schemas.search import SearchResponse, SearchResultItem
from repomind.models.query_history import QueryHistory, QueryReference
from repomind.services.repository_service import RepositoryService
from repomind.services.embedding_service import EmbeddingService
from repomind.middleware.auth import CurrentUser

router = APIRouter(prefix="/repositories/{repository_id}/search", tags=["Search"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("", response_model=SearchResponse)
async def semantic_search(
    repository_id: UUID,
    current_user: CurrentUser,
    session: DbSession,
    q: str = Query(..., min_length=3),
    limit: int = Query(10, ge=1, le=50)
):
    """Perform semantic search using pgvector."""
    start_time = time.time()
    
    # 1. Ensure access
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)
    
    # 2. Get embedding for query
    embedding_service = EmbeddingService(session)
    query_vector = await embedding_service.generate_query_embedding(q)
    
    # 3. Perform vector search using raw SQL for pgvector cosine distance `<=>`
    vector_str = "[" + ",".join(str(v) for v in query_vector) + "]"
    
    # Select code chunk ID, file path, and distance
    # The ::vector cast requires pgvector extension
    stmt = text(f"""
        SELECT c.id, c.content, c.start_line, c.end_line, f.path as file_path, f.language, 
               (c.embedding <=> '{vector_str}'::vector) as distance
        FROM code_chunks c
        JOIN files f ON c.file_id = f.id
        WHERE c.repository_id = :repo_id
        ORDER BY distance ASC
        LIMIT :limit
    """)
    
    result = await session.execute(stmt, {"repo_id": repository_id, "limit": limit})
    rows = result.fetchall()
    
    # 4. Format results
    results = []
    references = []
    
    for row in rows:
        similarity = 1.0 - float(row.distance)
        results.append(SearchResultItem(
            file_path=row.file_path,
            start_line=row.start_line,
            end_line=row.end_line,
            content=row.content,
            language=row.language,
            similarity_score=similarity
        ))
        references.append(QueryReference(
            file_path=row.file_path,
            start_line=row.start_line,
            end_line=row.end_line,
            relevance_score=similarity
        ))
        
    time_ms = int((time.time() - start_time) * 1000)
    
    # 5. Log query history
    query_history = QueryHistory(
        repository_id=repository_id,
        user_id=current_user.id,
        query_type="SEMANTIC_SEARCH",
        query_text=q,
        time_ms=time_ms,
        references=references
    )
    session.add(query_history)
    await session.commit()
    
    return SearchResponse(
        results=results,
        query_id=query_history.id,
        time_ms=time_ms
    )
