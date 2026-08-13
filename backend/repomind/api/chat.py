"""Chat API endpoints for RAG."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Annotated
from uuid import UUID
import time

from repomind.database import get_db
from repomind.schemas.chat import ChatRequest, ChatResponse, Citation
from repomind.models.query_history import QueryHistory, QueryReference
from repomind.services.repository_service import RepositoryService
from repomind.services.llm_service import LLMService
from repomind.api.search import semantic_search
from repomind.middleware.auth import CurrentUser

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
    
    # 1. Retrieve relevant context chunks using our existing search API function directly
    search_response = await semantic_search(
        repository_id=repository_id,
        q=request.query,
        limit=5, # Get top 5 most relevant chunks for context
        current_user=current_user,
        session=session
    )
    context_chunks = search_response.results
    
    # 2. Generate answer
    llm_service = LLMService(session)
    answer, citations = await llm_service.generate_chat_response(
        query=request.query,
        context_chunks=context_chunks,
        history=request.history
    )
    
    time_ms = int((time.time() - start_time) * 1000)
    
    # 3. Log query history for the AI response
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
        response_summary=answer[:500], # Store preview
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
