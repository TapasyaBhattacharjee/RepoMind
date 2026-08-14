"""Chat API endpoints for RAG."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Annotated
from uuid import UUID
import time
import structlog

from repomind.database import get_db
from repomind.schemas.chat import ChatRequest, ChatResponse, Citation
from repomind.models.query_history import QueryHistory, QueryReference
from repomind.services.repository_service import RepositoryService
from repomind.services.llm_service import LLMService
from repomind.middleware.auth import CurrentUser

logger = structlog.get_logger()

router = APIRouter(prefix="/repositories/{repository_id}/chat", tags=["Chat"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.post("", response_model=ChatResponse)
async def chat_with_codebase(
    repository_id: UUID,
    request: ChatRequest,
    current_user: CurrentUser,
    session: DbSession
):
    """Answer natural language questions about the codebase."""
    start_time = time.time()
    
    # 1. Ensure access
    repo_service = RepositoryService(session)
    await repo_service.get_repository(current_user.id, repository_id)
    
    # 2. Retrieve relevant context chunks (graceful fallback if search fails)
    context_chunks = []
    try:
        from repomind.api.search import semantic_search
        search_response = await semantic_search(
            repository_id=repository_id,
            q=request.query,
            limit=5,
            current_user=current_user,
            session=session
        )
        context_chunks = search_response.results
    except Exception as e:
        logger.warning("chat_search_fallback", error=str(e))
        # Continue without context — the LLM will answer with general knowledge
    
    # 3. Generate answer
    llm_service = LLMService(session)
    answer, citations = await llm_service.generate_chat_response(
        query=request.query,
        context_chunks=context_chunks,
        history=request.history
    )
    
    time_ms = int((time.time() - start_time) * 1000)
    
    # 4. Log query history
    refs = [
        QueryReference(
            file_path=c.file_path,
            start_line=c.start_line,
            end_line=c.end_line
        ) for c in citations
    ]
    
    query_history = QueryHistory(
        repository_id=repository_id,
        user_id=current_user.id,
        query_type="AI_CHAT",
        query_text=request.query,
        response_summary=answer[:500],
        time_ms=time_ms,
        references=refs
    )
    session.add(query_history)
    await session.commit()
    
    return ChatResponse(
        answer=answer,
        citations=citations,
        query_id=query_history.id,
        time_ms=time_ms
    )

